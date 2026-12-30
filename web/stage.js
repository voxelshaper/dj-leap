import {
  BoxGeometry,
  Color,
  CylinderGeometry,
  DirectionalLight,
  Fog,
  Group,
  HemisphereLight,
  Mesh,
  MeshStandardMaterial,
  PerspectiveCamera,
  PCFShadowMap,
  PlaneGeometry,
  Scene,
  ShadowMaterial,
  TorusGeometry,
  WebGLRenderer,
} from 'three';

const STAGE = '#a9b4ee';
const INK = '#1b1a3a';

function solid(geometry, color, options = {}) {
  const mesh = new Mesh(geometry, new MeshStandardMaterial({ color, roughness: 0.4, ...options }));
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

function createRecord() {
  const record = new Group();
  record.add(solid(new CylinderGeometry(0.8, 0.8, 0.05, 96), INK, { roughness: 0.25 }));
  for (const radius of [0.42, 0.54, 0.66, 0.75]) {
    const groove = solid(new TorusGeometry(radius, 0.006, 6, 96), '#4a4880');
    groove.rotation.x = Math.PI / 2;
    groove.position.y = 0.026;
    record.add(groove);
  }
  record.add(solid(new CylinderGeometry(0.3, 0.3, 0.06, 64), '#ffc53d'));
  const mark = solid(new BoxGeometry(0.2, 0.065, 0.05), INK); // makes the spin visible
  mark.position.x = 0.15;
  record.add(mark);
  return record;
}

function place(object, radius, position, rotation) {
  object.userData.radius = radius;
  object.userData.home = () => {
    object.position.set(...position);
    object.rotation.set(...rotation);
  };
  object.userData.home();
  return object;
}

export function createStage(canvas) {
  const renderer = new WebGLRenderer({ canvas, antialias: true });
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = PCFShadowMap;

  const scene = new Scene();
  scene.background = new Color(STAGE);
  scene.fog = new Fog(STAGE, 10, 22);

  const camera = new PerspectiveCamera(38, 1, 0.1, 60);

  scene.add(new HemisphereLight('#ffffff', '#8f9be0', 1.5));
  const key = new DirectionalLight('#fff4e0', 2.3);
  key.position.set(1.5, 9, 3);
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  key.shadow.radius = 5;
  key.shadow.bias = -0.0005;
  key.shadow.normalBias = 0.02;
  Object.assign(key.shadow.camera, { left: -5, right: 5, top: 5, bottom: -5, near: 1, far: 16 });
  scene.add(key);

  // Shadows on the floor show how high and how deep the hands are.
  const floor = new Mesh(new PlaneGeometry(60, 60), new ShadowMaterial({ color: INK, opacity: 0.28 }));
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  scene.add(floor);

  // The real sensor sits here, at real size.
  const sensor = solid(new BoxGeometry(0.8, 0.11, 0.3), '#d9def8');
  sensor.position.y = 0.055;
  const glass = solid(new BoxGeometry(0.74, 0.02, 0.24), INK, { roughness: 0.15 });
  glass.position.y = 0.06;
  sensor.add(glass);
  scene.add(sensor);

  const objects = [
    place(createRecord(), 0.8, [-1.35, 1.75, -0.5], [0.5, 0, 0.12]),
    place(solid(new BoxGeometry(0.85, 0.85, 0.85), '#f2f4ff'), 0.6, [1.3, 1.75, -0.5], [0.25, 0.6, 0]),
    place(solid(new TorusGeometry(0.45, 0.17, 32, 80), '#0f9d76'), 0.6, [0, 2.7, -1.1], [0.3, 0.4, 0]),
  ];
  scene.add(...objects);

  const resize = () => {
    const { clientWidth: width, clientHeight: height } = canvas;
    renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    // Step back on narrow windows so both hands still fit.
    camera.position.set(0, 6.1, 5.9).multiplyScalar(Math.max(1, 1.25 / camera.aspect));
    // Keep the haze behind the objects, however far back the camera is.
    scene.fog.near = camera.position.length() + 1.5;
    scene.fog.far = scene.fog.near + 12;
    camera.lookAt(0, 1.35, -0.1);
    camera.updateProjectionMatrix();
  };
  addEventListener('resize', resize);
  resize();

  return { scene, objects, render: () => renderer.render(scene, camera), renderer };
}
