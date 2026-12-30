import { CylinderGeometry, Group, Mesh, MeshStandardMaterial, SphereGeometry, Vector3 } from 'three';
import { UNITS_PER_MM, pinchPoint, toScene } from './grab.js';

const UP = new Vector3(0, 1, 0);
const FOREARM_LENGTH = 1.3;
const tube = new CylinderGeometry(1, 1, 1, 20, 1, true);
const ball = new SphereGeometry(1, 20, 14);

/** One hand: a tube for each bone and a ball for each joint. */
export class HandModel extends Group {
  #tubes = [];
  #balls = [];
  #cursor;
  #skin;

  constructor(color) {
    super();
    this.#skin = new MeshStandardMaterial({ color, roughness: 0.55 });
    this.#cursor = new Mesh(ball, new MeshStandardMaterial({ color: '#ffffff', emissive: '#ffffff', emissiveIntensity: 0.6 }));
    this.add(this.#cursor);
    this.visible = false;
  }

  show(hand, holding) {
    let tubes = 0;
    let balls = 0;
    const joint = (position, radius) => {
      const mesh = (this.#balls[balls++] ??= this.#part(ball));
      mesh.position.copy(position);
      mesh.scale.setScalar(radius);
    };
    const bone = (from, to, radius) => {
      const along = new Vector3().subVectors(to, from);
      const length = along.length();
      if (length < 1e-4) return; // the thumb has an empty first bone
      const mesh = (this.#tubes[tubes++] ??= this.#part(tube));
      mesh.position.addVectors(from, to).multiplyScalar(0.5);
      mesh.quaternion.setFromUnitVectors(UP, along.divideScalar(length));
      mesh.scale.set(radius, length, radius);
    };

    const fingers = hand.fingers.map(({ joints, width }) => ({
      joints: joints.map((position) => toScene(position)),
      radius: (width / 2) * UNITS_PER_MM,
    }));
    for (const { joints, radius } of fingers) {
      joints.forEach((position, i) => {
        joint(position, radius);
        if (i > 0) bone(joints[i - 1], position, radius);
      });
    }
    // Close the palm: across the knuckles, across the wrist, and out to the thumb.
    for (let i = 1; i < 4; i++) {
      const [a, b] = [fingers[i], fingers[i + 1]];
      bone(a.joints[1], b.joints[1], a.radius);
      bone(a.joints[0], b.joints[0], a.radius);
    }
    bone(fingers[0].joints[2], fingers[1].joints[1], fingers[0].radius * 0.9);

    const wrist = toScene(hand.arm.to);
    const elbow = toScene(hand.arm.from);
    const armRadius = (hand.arm.width / 2) * UNITS_PER_MM * 0.8;
    const end = elbow.sub(wrist).clampLength(0, FOREARM_LENGTH).add(wrist);
    joint(wrist, armRadius);
    joint(end, armRadius);
    bone(wrist, end, armRadius);

    this.#tubes.forEach((mesh, i) => (mesh.visible = i < tubes));
    this.#balls.forEach((mesh, i) => (mesh.visible = i < balls));

    pinchPoint(hand, this.#cursor.position);
    this.#cursor.scale.setScalar(holding ? 0.13 : 0.03 + 0.07 * hand.pinch);
    this.visible = true;
  }

  #part(geometry) {
    const mesh = new Mesh(geometry, this.#skin);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    this.add(mesh);
    return mesh;
  }
}
