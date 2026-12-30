import { spawn, execFileSync } from 'node:child_process';
import { release } from 'node:os';
import { fileURLToPath } from 'node:url';
import { LeapSource, LibraryNotFoundError } from './leap.js';
import { startServer } from './server.js';
import { SimulatedSource } from './simulator.js';

const simulate = process.argv.includes('--simulate');
const port = Number(process.env.PORT ?? 8080);
const insideWsl = process.platform === 'linux' && /microsoft/i.test(release());

if (insideWsl && !simulate) runOnWindows();
else await run();

/** The sensor and its software live on Windows, so WSL hands over to Windows' own Node. */
function runOnWindows() {
  const script = execFileSync('wslpath', ['-w', fileURLToPath(import.meta.url)], { encoding: 'utf8' }).trim();
  // WSLENV is what lets a Windows program see a variable set in WSL.
  const env = { ...process.env, WSLENV: `${process.env.WSLENV ?? ''}:PORT:LEAPC_PATH` };
  const child = spawn('node.exe', [script, ...process.argv.slice(2)], { stdio: 'inherit', env });
  child.on('error', () => {
    console.error(
      'Estás na WSL, mas o sensor está ligado ao Windows. Instala o Node.js no Windows\n' +
        '(https://nodejs.org), abre um terminal novo da WSL e repete o comando.',
    );
    process.exitCode = 1;
  });
  child.on('exit', (code) => {
    process.exitCode = code ?? 1;
  });
  process.on('SIGINT', () => {}); // Ctrl+C reaches the Windows process, which closes the sensor
}

async function run() {
  let source;
  try {
    source = simulate ? new SimulatedSource() : new LeapSource();
  } catch (error) {
    if (!(error instanceof LibraryNotFoundError)) throw error;
    console.error(
      `${error.message}\n\n` +
        'Instala o software da Ultraleap (https://www.ultraleap.com/downloads/leap-controller/) e repete o comando.\n' +
        'Se o instalaste noutra pasta, indica o ficheiro na variável LEAPC_PATH.\n' +
        'Para ver a página sem sensor: npm run demo',
    );
    process.exitCode = 1;
    return;
  }

  const server = await startServer({ source, port }).catch((error) => {
    if (error.code !== 'EADDRINUSE') throw error;
    console.error(`A porta ${port} já está ocupada. Define outra na variável PORT.`);
    process.exit(1);
  });

  source.on('status', ({ state, device }) => {
    console.log(
      {
        'no-service': 'O serviço da Ultraleap não responde. Abre o Ultraleap Control Panel.',
        'no-device': 'Serviço ligado, mas não há nenhum sensor. Verifica o cabo USB.',
        ready: `Pronto: ${device}`,
      }[state],
    );
  });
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
