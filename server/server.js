// Express serves the app, and a WebSocket streams the hands to it, on this computer only.
import http from 'node:http';
import { fileURLToPath } from 'node:url';
import express from 'express';
import { WebSocketServer } from 'ws';

const root = fileURLToPath(new URL('..', import.meta.url));
const HANDS_PATH = '/hands';
const MAX_PENDING_BYTES = 64 * 1024;

/** Only pages from this computer may read the hands, not any site open in the browser. */
export function isLocalOrigin(origin) {
  if (!origin) return true; // not a browser
  try {
    return ['localhost', '127.0.0.1', '[::1]'].includes(new URL(origin).hostname);
  } catch {
    return false;
  }
}

function streamHands(server, source) {
  // Vite uses the same HTTP server for its own WebSocket, so only answer on HANDS_PATH.
  const sockets = new WebSocketServer({ noServer: true });
  server.on('upgrade', (request, socket, head) => {
    if (new URL(request.url, 'http://localhost').pathname !== HANDS_PATH) return;
    if (!isLocalOrigin(request.headers.origin)) {
      socket.end('HTTP/1.1 403 Forbidden\r\nConnection: close\r\n\r\n');
      return;
    }
    sockets.handleUpgrade(request, socket, head, (client) => sockets.emit('connection', client));
  });

  const statusMessage = (status) => JSON.stringify({ type: 'status', source: source.kind, ...status });
  sockets.on('connection', (client) => {
    client.on('error', () => {});
    client.send(statusMessage(source.status));
  });
  source.on('status', (status) => {
    for (const client of sockets.clients) client.send(statusMessage(status));
  });
  source.on('frame', (frame) => {
    if (sockets.clients.size === 0) return;
    const message = JSON.stringify({ type: 'frame', ...frame });
    for (const client of sockets.clients) {
      // A slow page skips frames instead of falling behind the real hands.
      if (client.bufferedAmount < MAX_PENDING_BYTES) client.send(message);
    }
  });
  return sockets;
}

/**
 * `source` is a LeapSource or a SimulatedSource. With `dev`, Vite serves the front-end
 * from src/ and updates the page as you edit; otherwise the built files in dist/ are used.
 */
export async function startServer({ source, port, dev = false }) {
  const app = express();
  const server = http.createServer(app);
  const sockets = streamHands(server, source);

  app.get('/api/status', (_request, response) => response.json({ source: source.kind, ...source.status }));

  let vite;
  if (dev) {
    const { createServer } = await import('vite');
    vite = await createServer({ root, server: { middlewareMode: true, ws: { server } } });
    app.use(vite.middlewares);
  } else {
    app.use(express.static(`${root}dist`));
  }

  const close = async () => {
    for (const client of sockets.clients) client.terminate();
    await vite?.close();
    server.closeAllConnections();
    if (server.listening) await new Promise((resolve) => server.close(resolve));
  };

  try {
    await new Promise((resolve, reject) => {
      server.once('error', reject);
      server.listen(port, '127.0.0.1', resolve);
    });
  } catch (error) {
    await close();
    throw error;
  }
  return { port: server.address().port, close };
}
