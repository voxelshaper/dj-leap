import { Canvas, useThree } from '@react-three/fiber';
import { useLayoutEffect, useState } from 'react';
import { Hands } from './Hands.jsx';
import { Objects } from './Objects.jsx';

const STAGE = '#a9b4ee';
const INK = '#1b1a3a';

function Camera() {
  const camera = useThree((three) => three.camera);
  const scene = useThree((three) => three.scene);
  const { width, height } = useThree((three) => three.size);

  useLayoutEffect(() => {
    // Step back in narrow windows so both hands still fit, and keep the haze behind the objects.
    camera.position.set(0, 6.1, 5.9).multiplyScalar(Math.max(1, 1.25 / (width / height)));
    camera.lookAt(0, 1.35, -0.1);
    scene.fog.near = camera.position.length() + 1.5;
    scene.fog.far = scene.fog.near + 12;
  }, [camera, scene, width, height]);
  return null;
}

function Lights() {
  return (
    <>
      <hemisphereLight args={['#ffffff', '#8f9be0', 1.5]} />
      <directionalLight
        castShadow
        color="#fff4e0"
        intensity={2.3}
        position={[1.5, 9, 3]}
        shadow-mapSize={[2048, 2048]}
        shadow-radius={5}
        shadow-bias={-0.0005}
        shadow-normalBias={0.02}
      >
        <orthographicCamera attach="shadow-camera" args={[-5, 5, 5, -5, 1, 16]} />
      </directionalLight>
    </>
  );
}

/** The real sensor, at real size, in the place where it measures from. */
function Sensor() {
  return (
    <group>
      <mesh position-y={0.055} castShadow receiveShadow>
        <boxGeometry args={[0.8, 0.11, 0.3]} />
        <meshStandardMaterial color="#d9def8" roughness={0.4} />
      </mesh>
      <mesh position-y={0.115}>
        <boxGeometry args={[0.74, 0.02, 0.24]} />
        <meshStandardMaterial color={INK} roughness={0.15} />
      </mesh>
    </group>
  );
}

/** Shadows on the floor show how high and how deep the hands are. */
function Floor() {
  return (
    <mesh rotation-x={-Math.PI / 2} receiveShadow>
      <planeGeometry args={[60, 60]} />
      <shadowMaterial color={INK} opacity={0.28} />
    </mesh>
  );
}

export function Scene() {
  const [objects] = useState(() => new Map());
  return (
    <Canvas
      shadows="percentage"
      flat
      dpr={[1, 2]}
      camera={{ fov: 38, near: 0.1, far: 60 }}
      gl={{ stencil: true }}
      aria-label="As tuas mãos e três objetos em 3D"
      fallback="Este browser não conseguiu abrir gráficos 3D. Ativa a aceleração por hardware."
    >
      <color attach="background" args={[STAGE]} />
      <fog attach="fog" args={[STAGE, 10, 22]} />
      <Camera />
      <Lights />
      <Floor />
      <Sensor />
      <Objects objects={objects} />
      <Hands objects={objects} />
    </Canvas>
  );
}
