import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import { sensorIsHere } from '../server/wsl.js';

test('recognises the sensor among the USB devices', (t) => {
  const devices = mkdtempSync(path.join(tmpdir(), 'dj-leap-'));
  t.after(() => rmSync(devices, { recursive: true }));
  const plug = (name, vendor, product) => {
    mkdirSync(path.join(devices, name));
    writeFileSync(path.join(devices, name, 'idVendor'), `${vendor}\n`);
    writeFileSync(path.join(devices, name, 'idProduct'), `${product}\n`);
  };

  assert.equal(sensorIsHere(path.join(devices, 'missing')), false);
  mkdirSync(path.join(devices, '1-0:1.0')); // interfaces have no ids of their own
  plug('usb1', '1d6b', '0002');
  assert.equal(sensorIsHere(devices), false);
  plug('1-1', 'f182', '0003');
  assert.equal(sensorIsHere(devices), true);
});
