// Reads hands from the Leap Motion sensor. It loads the LeapC library that the
// Ultraleap software installs, so there is nothing to compile.
import { EventEmitter } from 'node:events';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import koffi from 'koffi';
import {
  DEVICE_INFO_SIZES,
  EVENT,
  LEAP_CONNECTION_MESSAGE,
  LEAP_DEVICE_EVENT,
  LEAP_DEVICE_INFO,
  LEAP_DEVICE_REF,
  LEAP_HAND,
  LEAP_TRACKING_EVENT,
  RESULT,
  modelName,
} from './leapc-types.js';

const POLL_MS = 100;
const SERVICE_WAIT_MS = 3000;
const BACKGROUND_FRAMES = 1n; // keep receiving hands while the browser has the focus
const DESKTOP_MODE = 0; // sensor lying on the desk, looking up

export function libraryCandidates(platform = process.platform, env = process.env) {
  if (env.LEAPC_PATH) return [env.LEAPC_PATH];
  if (platform === 'win32') {
    const programs = env.ProgramFiles ?? 'C:\\Program Files';
    return [path.win32.join(programs, 'Ultraleap', 'LeapSDK', 'lib', 'x64', 'LeapC.dll')];
  }
  if (platform === 'darwin') {
    const sdks = [
      '/Applications/Ultraleap Hand Tracking.app/Contents/LeapSDK',
      '/Library/Application Support/Ultraleap/LeapSDK',
    ];
    const names = ['libLeapC.dylib', 'libLeapC.6.dylib', 'libLeapC.5.dylib'];
    return sdks.flatMap((sdk) => names.map((name) => `${sdk}/lib/${name}`));
  }
  return ['/usr/lib/ultraleap-hand-tracking-service/libLeapC.so'];
}

export class LibraryNotFoundError extends Error {
  constructor(candidates) {
    super(`LeapC não encontrada. Procurei em:\n  ${candidates.join('\n  ')}`);
  }
}

function loadLeapC(file) {
  const lib = koffi.load(file);
  return {
    createConnection: lib.func('LeapCreateConnection', 'uint32_t', ['void *', koffi.out('void **')]),
    openConnection: lib.func('LeapOpenConnection', 'uint32_t', ['void *']),
    pollConnection: lib.func('LeapPollConnection', 'uint32_t', ['void *', 'uint32_t', 'void *']),
    setPolicyFlags: lib.func('LeapSetPolicyFlags', 'uint32_t', ['void *', 'uint64_t', 'uint64_t']),
    setTrackingMode: lib.func('LeapSetTrackingMode', 'uint32_t', ['void *', 'uint32_t']),
    openDevice: lib.func('LeapOpenDevice', 'uint32_t', [LEAP_DEVICE_REF, koffi.out('void **')]),
    getDeviceInfo: lib.func('LeapGetDeviceInfo', 'uint32_t', [
      'void *',
      koffi.inout(koffi.pointer(LEAP_DEVICE_INFO)),
    ]),
    closeDevice: lib.func('LeapCloseDevice', 'void', ['void *']),
    closeConnection: lib.func('LeapCloseConnection', 'void', ['void *']),
    destroyConnection: lib.func('LeapDestroyConnection', 'void', ['void *']),
  };
}

function check(result, call) {
  if (result !== RESULT.Success) throw new Error(`${call} falhou (0x${result.toString(16)})`);
}

function toHand(hand) {
  return {
    id: hand.id,
    side: hand.type === 0 ? 'left' : 'right',
    pinch: hand.pinch_strength,
    grab: hand.grab_strength,
    palm: {
      position: hand.palm.position,
      normal: hand.palm.normal,
      direction: hand.palm.direction,
      orientation: hand.palm.orientation,
      velocity: hand.palm.velocity,
      width: hand.palm.width,
    },
    arm: { from: hand.arm.prev_joint, to: hand.arm.next_joint, width: hand.arm.width },
    // Each finger is five joints, from the wrist end to the tip.
    fingers: Array.from(hand.digits, (digit) => ({
      extended: digit.is_extended !== 0,
      width: digit.bones[1].width,
      joints: [digit.bones[0].prev_joint, ...Array.from(digit.bones, (bone) => bone.next_joint)],
    })),
  };
}

/**
 * Emits:
 *   'status' { state: 'connecting' | 'no-service' | 'no-device' | 'ready', device? }
 *   'frame'  { id, timestamp, fps, hands }
 */
export class LeapSource extends EventEmitter {
  kind = 'leap';
  status = { state: 'connecting' };
  #leap;
  #connection = null;
  #devices = new Map();
  #running = false;
  #loop;

  constructor(candidates = libraryCandidates()) {
    super();
    const file = candidates.find((candidate) => existsSync(candidate));
    if (!file) throw new LibraryNotFoundError(candidates);
    this.#leap = loadLeapC(file);
  }

  start() {
    const out = [null];
    check(this.#leap.createConnection(null, out), 'LeapCreateConnection');
    this.#connection = out[0];
    check(this.#leap.openConnection(this.#connection), 'LeapOpenConnection');
    this.#running = true;
    this.#loop = this.#run();
    setTimeout(() => {
      if (this.status.state === 'connecting') this.#setStatus({ state: 'no-service' });
    }, SERVICE_WAIT_MS).unref();
  }

  async stop() {
    if (!this.#running) return;
    this.#running = false;
    await this.#loop; // LeapC must not be closed while a poll is in flight
    this.#closeDevices();
    this.#leap.closeConnection(this.#connection);
    this.#leap.destroyConnection(this.#connection);
  }

  #poll(message) {
    // Runs on a worker thread, so waiting for the sensor never blocks Node.
    return new Promise((resolve, reject) => {
      this.#leap.pollConnection.async(this.#connection, POLL_MS, message, (error, result) =>
        error ? reject(error) : resolve(result),
      );
    });
  }

  async #run() {
    const message = koffi.alloc(LEAP_CONNECTION_MESSAGE, 1);
    try {
      while (this.#running) {
        const result = await this.#poll(message);
        if (result === RESULT.Success) this.#handle(koffi.decode(message, LEAP_CONNECTION_MESSAGE));
        else if (result !== RESULT.Timeout) await sleep(POLL_MS); // e.g. the service is not running
      }
    } finally {
      koffi.free(message);
    }
  }

  #handle({ type, event }) {
    switch (type) {
      case EVENT.Connection:
        this.#leap.setPolicyFlags(this.#connection, BACKGROUND_FRAMES, 0n);
        this.#leap.setTrackingMode(this.#connection, DESKTOP_MODE);
        this.#updateStatus();
        break;
      case EVENT.ConnectionLost:
        this.#closeDevices();
        this.#setStatus({ state: 'no-service' });
        break;
      case EVENT.Device:
        this.#openDevice(koffi.decode(event, LEAP_DEVICE_EVENT).device);
        break;
      case EVENT.DeviceLost:
        this.#closeDevice(koffi.decode(event, LEAP_DEVICE_EVENT).device.id);
        this.#updateStatus();
        break;
      case EVENT.DeviceFailure:
        console.error('O serviço da Ultraleap comunicou uma falha no sensor.');
        break;
      case EVENT.Tracking:
        this.#emitFrame(koffi.decode(event, LEAP_TRACKING_EVENT));
        break;
    }
  }

  #emitFrame(frame) {
    const hands = frame.nHands > 0 ? koffi.decode(frame.pHands, koffi.array(LEAP_HAND, frame.nHands)) : [];
    this.emit('frame', {
      id: Number(frame.tracking_frame_id),
      timestamp: Number(frame.timestamp),
      fps: frame.framerate,
      hands: Array.from(hands, toHand),
    });
  }

  #openDevice(ref) {
    this.#closeDevice(ref.id);
    const out = [null];
    if (this.#leap.openDevice(ref, out) !== RESULT.Success) return;
    this.#devices.set(ref.id, { handle: out[0], model: this.#readModel(out[0]) });
    this.#updateStatus();
  }

  #readModel(handle) {
    // Newer versions of LeapC added a field at the end, and check the size.
    for (const size of DEVICE_INFO_SIZES) {
      const info = { size, serial: null };
      if (this.#leap.getDeviceInfo(handle, info) === RESULT.Success) return modelName(info.pid);
    }
    return 'Sensor de modelo desconhecido';
  }

  #closeDevice(id) {
    const device = this.#devices.get(id);
    if (!device) return;
    this.#leap.closeDevice(device.handle);
    this.#devices.delete(id);
  }

  #closeDevices() {
    for (const id of [...this.#devices.keys()]) this.#closeDevice(id);
  }

  #updateStatus() {
    const [device] = this.#devices.values();
    this.#setStatus(device ? { state: 'ready', device: device.model } : { state: 'no-device' });
  }

  #setStatus(status) {
    this.status = status;
    this.emit('status', status);
  }
}
