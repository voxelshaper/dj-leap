// Pinch an object to pick it up; it then follows the hand until the pinch opens.
import { Quaternion, Vector3 } from 'three';

/** One scene unit is 100 mm in front of the sensor. */
export const UNITS_PER_MM = 0.01;

const PINCH_CLOSE = 0.8;
const PINCH_OPEN = 0.5; // lower than PINCH_CLOSE, so a trembling pinch does not drop things
const REACH = 0.35;
const LIMITS = { min: new Vector3(-3.2, 0.5, -2.5), max: new Vector3(3.2, 4.2, 2) };

export const toScene = ([x, y, z], target = new Vector3()) =>
  target.set(x, y, z).multiplyScalar(UNITS_PER_MM);

/** Where the thumb and index fingertips meet. */
export function pinchPoint(hand, target = new Vector3()) {
  const thumb = toScene(hand.fingers[0].joints[4]);
  const index = toScene(hand.fingers[1].joints[4]);
  return target.addVectors(thumb, index).multiplyScalar(0.5);
}

export class Grabber {
  #objects;
  #held = new Map(); // hand id → { object, offset, turn }
  #pinching = new Set(); // hand ids

  /** Objects need `position`, `quaternion` and `userData.radius`. */
  constructor(objects) {
    this.#objects = objects;
  }

  isHolding(handId) {
    return this.#held.has(handId);
  }

  /** The free object this point can pick up, if any. */
  nearest(point) {
    const taken = new Set([...this.#held.values()].map(({ object }) => object));
    let best = null;
    let bestGap = REACH;
    for (const object of this.#objects) {
      const gap = object.position.distanceTo(point) - object.userData.radius;
      if (!taken.has(object) && gap < bestGap) [best, bestGap] = [object, gap];
    }
    return best;
  }

  update(hands) {
    const present = new Set(hands.map((hand) => hand.id));
    for (const id of this.#pinching) if (!present.has(id)) this.#pinching.delete(id);
    for (const id of this.#held.keys()) if (!present.has(id)) this.#held.delete(id);

    for (const hand of hands) {
      const point = pinchPoint(hand);
      const rotation = new Quaternion(...hand.palm.orientation);

      if (this.#pinching.has(hand.id)) {
        if (hand.pinch < PINCH_OPEN) {
          this.#pinching.delete(hand.id);
          this.#held.delete(hand.id);
        }
      } else if (hand.pinch > PINCH_CLOSE) {
        // Only the moment of closing can grab: sweeping a closed pinch through an object does not.
        this.#pinching.add(hand.id);
        const object = this.nearest(point);
        if (object) {
          const inverse = rotation.clone().invert();
          this.#held.set(hand.id, {
            object,
            offset: object.position.clone().sub(point).applyQuaternion(inverse),
            turn: inverse.multiply(object.quaternion),
          });
        }
      }

      const grip = this.#held.get(hand.id);
      if (grip) {
        grip.object.quaternion.multiplyQuaternions(rotation, grip.turn);
        grip.object.position
          .copy(grip.offset)
          .applyQuaternion(rotation)
          .add(point)
          .clamp(LIMITS.min, LIMITS.max);
      }
    }
  }

  releaseAll() {
    this.#held.clear();
  }
}
