import * as THREE from 'three';
import { decode } from 'fast-png';
import type { RenderableEnvironment } from '../environments';
import type { Rect } from '../environment';
import { obstaclePlacement, rectanglePlacement, worldPosition } from './coordinates';

export function rectangleOutline(rect: Rect, elevation: number, color: number) {
  const points = [
    { x: rect.x, y: rect.y },
    { x: rect.x + rect.width, y: rect.y },
    { x: rect.x + rect.width, y: rect.y + rect.height },
    { x: rect.x, y: rect.y + rect.height },
  ];
  return new THREE.LineLoop(
    new THREE.BufferGeometry().setFromPoints(points.map(point => new THREE.Vector3(...worldPosition(point, elevation)))),
    new THREE.LineBasicMaterial({ color }),
  );
}

export function createGround(environment: RenderableEnvironment) {
  const png = Uint8Array.from(atob(environment.rasterUrl.split(',')[1]), character => character.charCodeAt(0));
  const decoded = decode(png);
  const pixels = new Uint8Array(decoded.data);
  // Composite onto white with the same rule as the ground sensor sampler.
  for (let index = 0; index < pixels.length; index += 4) {
    const alpha = pixels[index + 3] / 255;
    for (let channel = 0; channel < 3; channel++) {
      pixels[index + channel] = Math.round(pixels[index + channel] * alpha + 255 * (1 - alpha));
    }
    pixels[index + 3] = 255;
  }
  const texture = new THREE.DataTexture(pixels, decoded.width, decoded.height);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.flipY = true;
  texture.magFilter = THREE.LinearFilter;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.generateMipmaps = true;
  texture.needsUpdate = true;

  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(environment.width, environment.height),
    new THREE.MeshBasicMaterial({ map: texture }),
  );
  ground.rotation.x = -Math.PI / 2;
  ground.position.set(...rectanglePlacement({ x: 0, y: 0, width: environment.width, height: environment.height }));
  return ground;
}

export function createEnvironmentScene(environment: RenderableEnvironment) {
  const root = new THREE.Group();
  const { width, height } = environment;
  root.add(createGround(environment));
  for (const obstacle of environment.obstacles) {
    const { position, size } = obstaclePlacement(obstacle);
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(...size),
      new THREE.MeshStandardMaterial({ color: 0x676875, roughness: .85 }));
    mesh.position.set(...position);
    root.add(mesh);
  }
  // The perimeter is physically solid in the simulation. Mark it at floor level.
  root.add(rectangleOutline({ x: 0, y: 0, width, height }, .1, 0x44444a));
  const zones = new THREE.Group();
  for (const zone of Object.values(environment.zones ?? {})) {
    zones.add(rectangleOutline(zone, .15, 0x176b38));
  }
  root.add(zones);
  const gridPoints: THREE.Vector3[] = [];
  for (let x = 10; x < width; x += 10) {
    gridPoints.push(new THREE.Vector3(x, .05, 0), new THREE.Vector3(x, .05, height));
  }
  for (let y = 10; y < height; y += 10) {
    gridPoints.push(new THREE.Vector3(0, .05, y), new THREE.Vector3(width, .05, y));
  }
  const grid = new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(gridPoints),
    new THREE.LineBasicMaterial({ color: 0xb5b5b5, transparent: true, opacity: .55 }));
  root.add(grid);
  return { root, grid, zones };
}
