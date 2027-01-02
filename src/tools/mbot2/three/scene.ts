import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import type { VisualizationProps } from '../viewTypes';
import { createEnvironmentScene } from './environmentScene';
import { createRobotModel } from './robotModel';
import { createDebugScene } from './debugScene';
import { defaultObstacleHeight, worldPosition } from './coordinates';

export type CameraPreset = 'overview' | 'top' | 'follow';

export function createSimulationScene(container: HTMLElement, initial: VisualizationProps) {
  const renderer = new THREE.WebGLRenderer({ antialias: true });
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0xced5dd);
  const { width, height } = initial.environment;
  const span = Math.hypot(width, height);
  const camera = new THREE.PerspectiveCamera(42, 1, .1, span * 20);
  const controls = new OrbitControls(camera, renderer.domElement);
  controls.minDistance = 12;
  controls.maxDistance = span * 5;
  controls.maxPolarAngle = Math.PI / 2 - .04;
  controls.enableDamping = true;
  controls.listenToKeyEvents(renderer.domElement);
  renderer.domElement.tabIndex = 0;
  renderer.domElement.setAttribute('aria-label', 'Interaktive 3D-Ansicht des Roboters');
  renderer.domElement.setAttribute('role', 'img');
  container.append(renderer.domElement);

  const environment = createEnvironmentScene(initial.environment);
  const robot = createRobotModel();
  const debug = createDebugScene(robot.ultrasonicElevation);
  const light = new THREE.DirectionalLight(0xffffff, 2.2);
  light.position.set(-width, span, height);
  scene.add(environment.root, robot.root, debug.root, light, new THREE.HemisphereLight(0xffffff, 0x8c94a3, 1.6));
  let preset: CameraPreset = 'overview';
  let previous: VisualizationProps | undefined;
  let needsRender = true;
  function cameraChanged() { needsRender = true; }
  controls.addEventListener('change', cameraChanged);
  const lastRobotPosition = new THREE.Vector3(...worldPosition(initial.snapshot));
  const position = new THREE.Vector3();
  const movement = new THREE.Vector3();
  const highestObstacle = Math.max(0, ...initial.environment.obstacles.map(obstacle => obstacle.heightCm ?? defaultObstacleHeight));

  // Fit every corner of the arena's bounding box into the perspective frustum.
  // Using camera-local coordinates accounts for the closer corners of an angled view.
  function fitArena(direction: THREE.Vector3) {
    direction.normalize();
    camera.position.copy(controls.target).add(direction);
    camera.lookAt(controls.target);
    const inverseOrientation = camera.quaternion.clone().invert();
    const tangent = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
    const padding = .88;
    let distance = 0;
    for (const x of [0, width]) {
      for (const y of [0, highestObstacle]) {
        for (const z of [0, height]) {
          const corner = new THREE.Vector3(x, y, z).sub(controls.target).applyQuaternion(inverseOrientation);
          distance = Math.max(distance,
            corner.z + Math.abs(corner.x) / (tangent * camera.aspect * padding),
            corner.z + Math.abs(corner.y) / (tangent * padding));
        }
      }
    }
    camera.position.copy(controls.target).addScaledVector(direction, distance);
  }

  function setCamera(next: CameraPreset, snapshot: VisualizationProps['snapshot']) {
    customized = false;
    preset = next;
    controls.target.set(width / 2, 0, height / 2);
    if (next === 'top') {
      fitArena(new THREE.Vector3(0, 1, .0001));
    } else if (next === 'follow') {
      lastRobotPosition.set(...worldPosition(snapshot));
      controls.target.copy(lastRobotPosition);
      camera.position.copy(controls.target).add(new THREE.Vector3(-28, 38, 40));
    } else {
      fitArena(new THREE.Vector3(.48, .85, .55));
    }
    controls.update();
    needsRender = true;
  }

  // Refit untouched presets on aspect changes, preserving user orbit, zoom and pan.
  let customized = false;
  function markCustomized() { customized = true; }
  controls.addEventListener('start', markCustomized);
  renderer.domElement.addEventListener('keydown', markCustomized);

  function resize() {
    const { clientWidth, clientHeight } = container;
    if (!clientWidth || !clientHeight) return;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(clientWidth, clientHeight, false);
    camera.aspect = clientWidth / clientHeight;
    camera.updateProjectionMatrix();
    if (!customized && preset !== 'follow') setCamera(preset, initial.snapshot);
    needsRender = true;
  }
  resize();
  const observer = new ResizeObserver(resize);
  observer.observe(container);

  return {
    setCamera,
    zoom(factor: number) {
      // Scale the distance to the current orbit target, including in follow mode.
      customized = true;
      camera.position.sub(controls.target).multiplyScalar(factor).add(controls.target);
      controls.update();
      needsRender = true;
    },
    render(props: VisualizationProps) {
      if (document.hidden) return;
      if (previous?.snapshot !== props.snapshot || previous.overlays !== props.overlays || previous.path !== props.path) {
        robot.update(props.snapshot);
        environment.grid.visible = props.overlays.grid;
        environment.zones.visible = props.overlays.zones;
        debug.update(props);
        if (preset === 'follow') {
          position.set(...worldPosition(props.snapshot));
          movement.copy(position).sub(lastRobotPosition);
          controls.target.add(movement);
          camera.position.add(movement);
          lastRobotPosition.copy(position);
        }
        previous = props;
        needsRender = true;
      }
      controls.update();
      if (needsRender) {
        renderer.render(scene, camera);
        needsRender = false;
      }
    },
    dispose() {
      observer.disconnect();
      controls.removeEventListener('change', cameraChanged);
      controls.removeEventListener('start', markCustomized);
      renderer.domElement.removeEventListener('keydown', markCustomized);
      controls.dispose();
      const geometries = new Set<THREE.BufferGeometry>();
      const materials = new Set<THREE.Material>();
      const textures = new Set<THREE.Texture>();
      scene.traverse(object => {
        if (object instanceof THREE.Mesh || object instanceof THREE.Line) {
          geometries.add(object.geometry);
          for (const material of Array.isArray(object.material) ? object.material : [object.material]) {
            materials.add(material);
            if (material.map) textures.add(material.map);
          }
        }
      });
      geometries.forEach(geometry => geometry.dispose());
      materials.forEach(material => material.dispose());
      textures.forEach(texture => texture.dispose());
      debug.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
      renderer.domElement.remove();
    },
  };
}
