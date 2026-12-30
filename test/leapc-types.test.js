import assert from 'node:assert/strict';
import { test } from 'node:test';
import koffi from 'koffi';
import * as types from '../bridge/leapc-types.js';

// Expected values were printed by a C program compiled against Ultraleap's LeapC.h,
// from both the Unreal plugin (2024) and the Unity plugin (2026).
test('structs have the memory layout of LeapC', () => {
  const sizes = {
    LEAP_HAND: 1084,
    LEAP_TRACKING_EVENT: 48,
    LEAP_DEVICE_REF: 12,
    LEAP_DEVICE_EVENT: 20,
    LEAP_DEVICE_INFO: 60,
    LEAP_CONNECTION_MESSAGE: 20,
  };
  for (const [name, size] of Object.entries(sizes)) assert.equal(koffi.sizeof(types[name]), size, name);

  const offsets = [
    ['LEAP_HAND', 'visible_time', 16],
    ['LEAP_HAND', 'pinch_strength', 32],
    ['LEAP_HAND', 'palm', 40],
    ['LEAP_HAND', 'digits', 120],
    ['LEAP_HAND', 'arm', 1040],
    ['LEAP_TRACKING_EVENT', 'nHands', 32],
    ['LEAP_TRACKING_EVENT', 'pHands', 36],
    ['LEAP_TRACKING_EVENT', 'framerate', 44],
    ['LEAP_DEVICE_INFO', 'pid', 12],
    ['LEAP_DEVICE_INFO', 'firmware_version', 44],
  ];
  for (const [name, field, offset] of offsets) {
    assert.equal(koffi.offsetof(types[name], field), offset, `${name}.${field}`);
  }
});
