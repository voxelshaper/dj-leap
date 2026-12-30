// Stands in for the sensor: two animated hands, in the same format and units
// (millimetres above the sensor), so the page can be used without hardware.
import { EventEmitter } from 'node:events';

const FPS = 60;
const TAU = Math.PI * 2;

// Right hand, palm down, fingers pointing away from the person (-z), relative to
// the palm centre. The left hand is its mirror image.
const OPEN = [
  [[-22, -6, 42], [-22, -6, 42], [-48, -10, 14], [-66, -12, -14], [-78, -12, -36]],
  [[-14, 4, 44], [-25, 6, -34], [-30, 4, -74], [-32, 1, -98], [-33, -2, -118]],
  [[-4, 6, 44], [-4, 9, -38], [-4, 8, -84], [-4, 5, -112], [-4, 2, -134]],
  [[6, 4, 44], [16, 6, -34], [21, 5, -76], [23, 2, -102], [24, -1, -122]],
  [[14, 0, 44], [34, 0, -26], [43, -2, -58], [47, -4, -76], [50, -6, -94]],
];

// Thumb and index tips meet at the same point.
const PINCHED = [
  [[-22, -6, 42], [-22, -6, 42], [-44, -22, 8], [-46, -42, -24], [-38, -56, -48]],
  [[-14, 4, 44], [-25, 6, -34], [-36, -8, -70], [-40, -34, -72], [-38, -56, -50]],
  OPEN[2],
  OPEN[3],
  OPEN[4],
];

const lerp = (a, b, t) => a + (b - a) * t;
const clamp01 = (value) => Math.min(1, Math.max(0, value));
const smooth = (value) => {
  const t = clamp01(value);
  return t * t * (3 - 2 * t);
};

/** 0 → 1 → 0 over `period` seconds, with pauses at both ends. */
function pinchCycle(time, period) {
  const phase = (time % period) / period;
  return smooth((phase - 0.15) / 0.06) * (1 - smooth((phase - 0.75) / 0.06));
}

function rotate([x, y, z], yaw, roll) {
  const x1 = x * Math.cos(roll) - y * Math.sin(roll);
  const y1 = x * Math.sin(roll) + y * Math.cos(roll);
  return [x1 * Math.cos(yaw) + z * Math.sin(yaw), y1, -x1 * Math.sin(yaw) + z * Math.cos(yaw)];
}

/** Quaternion [x, y, z, w] of the rotation above: roll about z, then yaw about y. */
function orientation(yaw, roll) {
  const [sy, cy, sr, cr] = [Math.sin(yaw / 2), Math.cos(yaw / 2), Math.sin(roll / 2), Math.cos(roll / 2)];
  return [sy * sr, sy * cr, cy * sr, cy * cr];
}

export function simulatedHand(side, id, { position, pinch, yaw, roll }) {
  const mirror = side === 'left' ? -1 : 1;
  const place = ([x, y, z]) => {
    const turned = rotate([x * mirror, y, z], yaw, roll);
    return turned.map((value, axis) => value + position[axis]);
  };
  return {
    id,
    side,
    pinch,
    grab: 0,
    palm: {
      position,
      normal: rotate([0, -1, 0], yaw, roll),
      direction: rotate([0, 0, -1], yaw, roll),
      orientation: orientation(yaw, roll),
      velocity: [0, 0, 0],
      width: 85,
    },
    arm: { from: place([0, -20, 290]), to: place([0, 0, 58]), width: 58 },
    fingers: OPEN.map((joints, finger) => ({
      extended: finger > 1 || pinch < 0.5,
      width: finger === 0 ? 20 : 17,
      joints: joints.map((joint, i) => place(joint.map((v, axis) => lerp(v, PINCHED[finger][i][axis], pinch)))),
    })),
  };
}

export function simulatedFrame(time) {
  return {
    id: Math.round(time * FPS),
    timestamp: Math.round(time * 1e6),
    fps: FPS,
    hands: [
      simulatedHand('left', 1, {
        position: [-115 + 28 * Math.sin((time * TAU) / 9), 215 + 45 * Math.sin((time * TAU) / 6), 10],
        pinch: pinchCycle(time, 9),
        yaw: 0.25 * Math.sin((time * TAU) / 7),
        roll: 0.45 * Math.sin((time * TAU) / 9),
      }),
      simulatedHand('right', 2, {
        position: [130 + 35 * Math.sin((time * TAU) / 8), 225 + 40 * Math.cos((time * TAU) / 8), 5],
        pinch: pinchCycle(time + 4, 8),
        yaw: -0.3 * Math.sin((time * TAU) / 8),
        roll: 0.5 * Math.sin((time * TAU) / 5),
      }),
    ],
  };
}

export class SimulatedSource extends EventEmitter {
  kind = 'simulator';
  status = { state: 'ready', device: 'Mãos simuladas' };
  #timer;

  start() {
    const began = performance.now();
    this.emit('status', this.status);
    this.#timer = setInterval(
      () => this.emit('frame', simulatedFrame((performance.now() - began) / 1000)),
      1000 / FPS,
    );
  }

  async stop() {
    clearInterval(this.#timer);
  }
}
