import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Object3D, Quaternion, Vector3 } from 'three';
import { simulatedHand } from '../server/simulator.js';
import { Grabber, pinchPoint } from '../src/scene/grab.js';

const hand = (options = {}) =>
  simulatedHand('right', options.id ?? 1, { position: [100, 200, 0], pinch: 0, yaw: 0, roll: 0, ...options });

function objectAt(position, radius = 0.4) {
  const object = new Object3D();
  object.position.copy(position);
  object.userData.radius = radius;
  return object;
}

const near = (actual, expected) => assert.ok(actual.distanceTo(expected) < 1e-4, `${actual.toArray()} ≠ ${expected.toArray()}`);

test('a pinched object follows the hand and stays where it is released', () => {
  const object = objectAt(pinchPoint(hand({ pinch: 1 })));
  const start = object.position.clone();
  const grabber = new Grabber([object]);

  grabber.update([hand()]);
  assert.equal(grabber.isHolding(1), false);
  grabber.update([hand({ pinch: 1 })]);
  assert.equal(grabber.isHolding(1), true);
  near(object.position, start);

  grabber.update([hand({ pinch: 1, position: [150, 220, -30] })]);
  const moved = start.clone().add(new Vector3(0.5, 0.2, -0.3));
  near(object.position, moved);

  grabber.update([hand({ pinch: 0, position: [150, 220, -30] })]);
  assert.equal(grabber.isHolding(1), false);
  grabber.update([hand({ position: [0, 200, 0] })]);
  near(object.position, moved);
});

test('turning the hand turns the object around the pinch', () => {
  const closed = hand({ pinch: 1 });
  const object = objectAt(pinchPoint(closed).add(new Vector3(0.3, 0, 0)));
  const grabber = new Grabber([object]);
  grabber.update([closed]);

  const turned = hand({ pinch: 1, yaw: Math.PI / 2 });
  grabber.update([turned]);
  const quarter = new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), Math.PI / 2);
  assert.ok(object.quaternion.angleTo(quarter) < 1e-4);
  near(object.position, pinchPoint(turned).add(new Vector3(0, 0, -0.3)));
});

test('a slightly loose pinch keeps hold, and a closed pinch does not collect objects', () => {
  const held = objectAt(pinchPoint(hand({ pinch: 1 })));
  const grabber = new Grabber([held]);
  grabber.update([hand({ pinch: 1 })]);
  grabber.update([hand({ pinch: 0.6 })]);
  assert.equal(grabber.isHolding(1), true);

  const far = { position: [-250, 200, 0], pinch: 1, id: 2 };
  grabber.update([hand({ id: 2, ...far })]); // hand 1 disappeared, hand 2 closed on nothing
  assert.equal(grabber.isHolding(1), false);
  grabber.update([hand({ id: 2, pinch: 1 })]);
  assert.equal(grabber.isHolding(2), false);
});

test('two hands cannot hold the same object', () => {
  const object = objectAt(pinchPoint(hand({ pinch: 1 })));
  const grabber = new Grabber([object]);
  grabber.update([hand({ pinch: 1 }), hand({ pinch: 1, id: 2 })]);
  assert.deepEqual([grabber.isHolding(1), grabber.isHolding(2)], [true, false]);
});
