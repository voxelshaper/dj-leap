import { existsSync } from 'node:fs';
import { LeapSource, LibraryNotFoundError } from './leap.js';
import { startServer } from './server.js';
import { SimulatedSource } from './simulator.js';
import { attachSensor, insideWsl } from './wsl.js';

const simulate = process.argv.includes('--simulate');
const dev = process.argv.includes('--dev');
const port = Number(process.env.PORT ?? 8080);

const ADVICE = {
  'no-service':
    process.platform === 'linux'
      ? 'O serviço da Ultraleap não está a correr. Experimenta: sudo systemctl restart ultraleap-hand-tracking-service'
      : 'O serviço da Ultraleap não está a correr. Abre o Ultraleap Control Panel.',
  'no-device': insideWsl
    ? 'O serviço está a correr, mas não vê o sensor. Confirma com lsusb se ele chegou à WSL.'
    : 'O serviço está a correr, mas não vê o sensor. Verifica o cabo USB.',
};

await run();

async function run() {
  if (!dev && !existsSync(new URL('../dist/index.html', import.meta.url))) {
    console.error('Falta construir o front-end. Corre npm run build, ou usa npm run dev.');
    process.exitCode = 1;
    return;
  }

  let source;
  try {
    source = simulate ? new SimulatedSource() : new LeapSource();
  } catch (error) {
    if (!(error instanceof LibraryNotFoundError)) throw error;
    console.error(
      `${error.message}\n\n` +
        (insideWsl
          ? 'Instala o software da Ultraleap na WSL com: npm run setup:wsl\n'
          : 'Instala o software da Ultraleap (https://www.ultraleap.com/downloads/leap-controller/) e repete o comando.\n') +
        'Se o instalaste noutra pasta, indica o ficheiro na variável LEAPC_PATH.\n' +
        'Para ver a página sem sensor: npm run demo',
    );
    process.exitCode = 1;
    return;
  }

  const server = await startServer({ source, port, dev }).catch((error) => {
    if (error.code !== 'EADDRINUSE') throw error;
    console.error(`A porta ${port} já está ocupada. Define outra na variável PORT.`);
    process.exit(1);
  });

  source.on('status', ({ state, device }) => {
    console.log(state === 'ready' ? `Pronto: ${device}` : ADVICE[state]);
  });
  if (insideWsl && !simulate) await attachSensor();
  source.start();
  console.log(`Abre http://localhost:${server.port} no browser. Ctrl+C para parar.`);

  let stopping = false;
  const stop = async () => {
    if (stopping) return;
    stopping = true;
    await source.stop();
    await server.close();
    process.exit(0);
  };
  process.on('SIGINT', stop);
  process.on('SIGTERM', stop);
}
