import assert from 'node:assert/strict';
import { EventEmitter, once } from 'node:events';
import http from 'node:http';
import { after, before, test } from 'node:test';
import { WebSocket } from 'ws';
import { isLocalOrigin, startServer } from '../bridge/server.js';

const source = Object.assign(new EventEmitter(), { kind: 'leap', status: { state: 'no-device' } });
let server;
before(async () => (server = await startServer({ source, port: 0 })));
after(() => server.close());

/** fetch() tidies ".." away before sending, so ask with the raw path. */
function get(path) {
  return new Promise((resolve, reject) => {
    http.get({ host: '127.0.0.1', port: server.port, path }, (response) => {
      response.resume();
      resolve({ status: response.statusCode, type: response.headers['content-type'] });
    }).on('error', reject);
  });
}

test('serves the page and its libraries', async () => {
  assert.deepEqual(await get('/'), { status: 200, type: 'text/html; charset=utf-8' });
  assert.equal((await get('/main.js')).status, 200);
  assert.equal((await get('/vendor/three/three.module.js')).status, 200);
  assert.equal((await get('/vendor/font/wdth.css')).status, 200);
});

test('does not serve files outside the public folders', async () => {
  for (const path of ['/../package.json', '/%2e%2e/package.json', '/vendor/three/../../../package.json', '/missing.js']) {
    assert.equal((await get(path)).status, 404, path);
  }
});

test('sends the current status, then each status and frame', async () => {
  const socket = new WebSocket(`ws://127.0.0.1:${server.port}/hands`);
  const messages = [];
  socket.on('message', (data) => messages.push(JSON.parse(data)));
  await once(socket, 'message');
  source.emit('status', { state: 'ready', device: 'X' });
  source.emit('frame', { id: 7, hands: [] });
  while (messages.length < 3) await once(socket, 'message');
  socket.close();
  assert.deepEqual(messages, [
    { type: 'status', source: 'leap', state: 'no-device' },
    { type: 'status', source: 'leap', state: 'ready', device: 'X' },
    { type: 'frame', id: 7, hands: [] },
  ]);
});

test('refuses other websites', async () => {
  const socket = new WebSocket(`ws://127.0.0.1:${server.port}/hands`, { origin: 'https://example.com' });
  const [error] = await once(socket, 'error');
  assert.match(error.message, /401/);
  assert.equal(isLocalOrigin('http://localhost:8080'), true);
  assert.equal(isLocalOrigin('http://localhost.example.com'), false);
  assert.equal(isLocalOrigin('null'), false);
});
