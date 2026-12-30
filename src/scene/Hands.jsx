import { useFrame } from '@react-three/fiber';
import { useMemo } from 'react';
import { useStore } from 'react-redux';
import { currentHands } from '../hands.js';
import { heldChanged } from '../store/objects.js';
import { Grabber } from './grab.js';
import { HandModel } from './hand-model.js';

/** Draws both hands and lets them pick up `objects`, a Map of id → Object3D. */
export function Hands({ objects }) {
  const store = useStore();
  const models = useMemo(() => ({ left: new HandModel('#ff6b2c', 1), right: new HandModel('#3a35e0', 2) }), []);
  const grabber = useMemo(() => new Grabber(objects), [objects]);

  useFrame(() => {
    const hands = currentHands();
    const { settings, objects: shown } = store.getState();

    grabber.update(hands, settings.pinchToGrab);
    models.left.visible = false;
    models.right.visible = false;
    for (const hand of hands) models[hand.side].show(hand, grabber.isHolding(hand.id));

    const held = grabber.heldObjects.map((object) => object.name);
    if (held.join() !== shown.held.join()) store.dispatch(heldChanged(held));
  });

  return (
    <>
      <primitive object={models.left} />
      <primitive object={models.right} />
    </>
  );
}
