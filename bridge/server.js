// Serves the page and streams hands to it over a WebSocket, on this computer only.
import { createReadStream } from 'node:fs';
import { stat } from 'node:fs/promises';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { WebSocketServer } from 'ws';

const root = fileURLToPath(new URL('..', import.meta.url));
const FOLDERS = {
  '/vendor/three/': path.join(root, 'node_modules/three/build'),
  '/vendor/font/': path.join(root, 'node_modules/@fontsource-variable/bricolage-grotesque'),
  '/': path.join(root, 'web'),
};
const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.woff2': 'font/woff2',
  '.svg': 'image/svg+xml',
};
const MAX_PENDING_BYTES = 64 * 1024;

function resolveFile(pathname) {
  const prefix = Object.keys(FOLDERS).find((candidate) => pathname.startsWith(candidate));
  if (!prefix) return null;
  const folder = FOLDERS[prefix];
  const file = path.join(folder, pathname.slice(prefix.length) || 'index.html');
  return file.startsWith(folder + path.sep) ? file : null;
}

async function serveFile(request, response) {
  try {
    const { pathname } = new URL(request.url, 'http://localhost');
    const file = resolveFile(decodeURIComponent(pathname));
    if (!file || !(await stat(file)).isFile()) throw new Error('not found');
    response.writeHead(200, {
      'content-type': TYPES[path.extname(file)] ?? 'application/octet-stream',
      'cache-control': 'no-cache',
    });
    createReadStream(file).pipe(response);
  } catch {
    response.writeHead(404).end('Não encontrado');
  }
}

/** Only pages from this computer may read the hands, not any site open in the browser. */
export function isLocalOrigin(origin) {
  if (!origin) return true; // not a browser
  try {
    return ['localhost', '127.0.0.1', '[::1]'].includes(new URL(origin).hostname);
  } catch {
    return false;
  }
}

/** `source` is a LeapSource or a SimulatedSource. Resolves with { port, close }. */
export async function startServer({ source, port }) {
  const server = http.createServer(serveFile);
  const sockets = new WebSocketServer({
    server,
    path: '/hands',
    verifyClient: ({ origin }) => isLocalOrigin(origin),
  });
  sockets.on('error', () => {}); // reported by the listen promise below

  const statusMessage = (status) => JSON.stringify({ type: 'status', source: source.kind, ...status });

  sockets.on('connection', (socket) => {
    socket.on('error', () => {});
    socket.send(statusMessage(source.status));
  });
  source.on('status', (status) => {
    for (const socket of sockets.clients) socket.send(statusMessage(status));
  });
  source.on('frame', (frame) => {
    if (sockets.clients.size === 0) return;
    const message = JSON.stringify({ type: 'frame', ...frame });
    for (const socket of sockets.clients) {
      // A slow page skips frames instead of falling behind the real hands.
      if (socket.bufferedAmount < MAX_PENDING_BYTES) socket.send(message);
    }
  });

  await new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(port, '127.0.0.1', resolve);
  });

  return {
    port: server.address().port,
    close: () => {
      for (const socket of sockets.clients) socket.terminate();
      server.closeAllConnections();
      return new Promise((resolve) => server.close(resolve));
    },
  };
}
