// Memory layout of the parts of LeapC (Ultraleap's native tracking API) that
// the bridge reads. LeapC packs its structs to one byte, hence koffi.pack.
import koffi from 'koffi';

const vector = koffi.array('float', 3, 'Array'); // x, y, z in millimetres
const quaternion = koffi.array('float', 4, 'Array'); // x, y, z, w

const LEAP_BONE = koffi.pack('LEAP_BONE', {
  prev_joint: vector,
  next_joint: vector,
  width: 'float',
  rotation: quaternion,
});

const LEAP_DIGIT = koffi.pack('LEAP_DIGIT', {
  finger_id: 'int32_t',
  bones: koffi.array(LEAP_BONE, 4), // metacarpal, proximal, intermediate, distal
  is_extended: 'uint32_t',
});

const LEAP_PALM = koffi.pack('LEAP_PALM', {
  position: vector,
  stabilized_position: vector,
  velocity: vector,
  normal: vector,
  width: 'float',
  direction: vector,
  orientation: quaternion,
});

export const LEAP_HAND = koffi.pack('LEAP_HAND', {
  id: 'uint32_t',
  flags: 'uint32_t',
  type: 'uint32_t', // 0 = left, 1 = right
  confidence: 'float',
  visible_time: 'uint64_t',
  pinch_distance: 'float',
  grab_angle: 'float',
  pinch_strength: 'float',
  grab_strength: 'float',
  palm: LEAP_PALM,
  digits: koffi.array(LEAP_DIGIT, 5), // thumb to pinky
  arm: LEAP_BONE,
});

export const LEAP_TRACKING_EVENT = koffi.pack('LEAP_TRACKING_EVENT', {
  reserved: 'void *',
  frame_id: 'int64_t',
  timestamp: 'int64_t', // microseconds
  tracking_frame_id: 'int64_t',
  nHands: 'uint32_t',
  pHands: 'void *',
  framerate: 'float',
});

export const LEAP_DEVICE_REF = koffi.pack('LEAP_DEVICE_REF', {
  handle: 'void *',
  id: 'uint32_t',
});

export const LEAP_DEVICE_EVENT = koffi.pack('LEAP_DEVICE_EVENT', {
  flags: 'uint32_t',
  device: LEAP_DEVICE_REF,
  status: 'uint32_t',
});

export const LEAP_DEVICE_INFO = koffi.pack('LEAP_DEVICE_INFO', {
  size: 'uint32_t',
  status: 'uint32_t',
  caps: 'uint32_t',
  pid: 'uint32_t',
  baseline: 'uint32_t',
  serial_length: 'uint32_t',
  serial: 'void *',
  h_fov: 'float',
  v_fov: 'float',
  range: 'uint32_t',
  firmware_version: koffi.array('char', 16), // only in newer versions
});
export const DEVICE_INFO_SIZES = [60, 44]; // with and without firmware_version

export const LEAP_CONNECTION_MESSAGE = koffi.pack('LEAP_CONNECTION_MESSAGE', {
  size: 'uint32_t',
  type: 'uint32_t',
  event: 'void *',
  device_id: 'uint32_t',
});

export const EVENT = {
  Connection: 0x001,
  ConnectionLost: 0x002,
  Device: 0x003,
  DeviceFailure: 0x004,
  Tracking: 0x100,
  DeviceLost: 0x104,
};

export const RESULT = {
  Success: 0,
  Timeout: 0xe2010004,
};

const MODELS = {
  0x0003: 'Leap Motion Controller (original)',
  0x1202: 'Ultraleap Rigel',
  0x1203: 'Stereo IR 170',
  0x1204: 'Ultraleap 3Di',
  0x1206: 'Leap Motion Controller 2',
};

export function modelName(pid) {
  return MODELS[pid] ?? `Sensor de modelo desconhecido (0x${pid.toString(16).padStart(4, '0')})`;
}
