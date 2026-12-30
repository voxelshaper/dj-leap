import { useFrame } from '@react-three/fiber';
import { useLayoutEffect, useRef } from 'react';
import { useSelector } from 'react-redux';

const INK = '#1b1a3a';
const GROOVES = [0.42, 0.54, 0.66, 0.75];

function Record({ color }) {
  return (
    <>
      <mesh castShadow receiveShadow>
        <cylinderGeometry args={[0.8, 0.8, 0.05, 96]} />
        <meshStandardMaterial color={INK} roughness={0.45} />
      </mesh>
      {GROOVES.map((radius) => (
        <mesh key={radius} rotation-x={Math.PI / 2} position-y={0.026}>
          <torusGeometry args={[radius, 0.006, 6, 96]} />
          <meshStandardMaterial color="#4a4880" roughness={0.4} />
        </mesh>
      ))}
      <mesh receiveShadow>
        <cylinderGeometry args={[0.3, 0.3, 0.06, 64]} />
        <meshStandardMaterial color={color} roughness={0.4} />
      </mesh>
      {/* A mark on the label makes the spin visible. */}
      <mesh position-x={0.15}>
        <boxGeometry args={[0.2, 0.065, 0.05]} />
        <meshStandardMaterial color={INK} />
      </mesh>
    </>
  );
}

function Cube({ color }) {
  return (
    <mesh castShadow receiveShadow>
      <boxGeometry args={[0.85, 0.85, 0.85]} />
      <meshStandardMaterial color={color} roughness={0.4} />
    </mesh>
  );
}

function Ring({ color }) {
  return (
    <mesh castShadow receiveShadow>
      <torusGeometry args={[0.45, 0.17, 32, 80]} />
      <meshStandardMaterial color={color} roughness={0.4} />
    </mesh>
  );
}

const SHAPES = {
  record: { Shape: Record, radius: 0.8, position: [-1.35, 1.75, -0.5], rotation: [0.5, 0, 0.12] },
  cube: { Shape: Cube, radius: 0.6, position: [1.3, 1.75, -0.5], rotation: [0.25, 0.6, 0] },
  ring: { Shape: Ring, radius: 0.6, position: [0, 2.7, -1.1], rotation: [0.3, 0.4, 0] },
};

/** The outer group is what the hands move; the inner one spins and scales. */
function Grabbable({ id, objects }) {
  const { Shape, radius, position, rotation } = SHAPES[id];
  const { color, size, spin } = useSelector((store) => store.objects.items[id]);
  const resets = useSelector((store) => store.objects.resets);
  const outer = useRef();
  const inner = useRef();

  useLayoutEffect(() => {
    const object = outer.current;
    objects.set(id, object);
    return () => objects.delete(id);
  }, [id, objects]);

  useLayoutEffect(() => {
    outer.current.userData.radius = radius * size;
  }, [radius, size]);

  // Placed here and not through props, or React would move an object back while it is being held.
  useLayoutEffect(() => {
    outer.current.position.set(...position);
    outer.current.rotation.set(...rotation);
    inner.current.rotation.y = 0;
  }, [resets, position, rotation]);

  useFrame((_, seconds) => {
    inner.current.rotation.y -= spin * Math.PI * 2 * seconds;
  });

  return (
    <group ref={outer} name={id}>
      <group ref={inner} scale={size}>
        <Shape color={color} />
      </group>
    </group>
  );
}

export function Objects({ objects }) {
  return Object.keys(SHAPES).map((id) => <Grabbable key={id} id={id} objects={objects} />);
}
