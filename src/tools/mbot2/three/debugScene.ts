import * as THREE from 'three';
import { robotModel, transform } from '../simulation';
import type { VisualizationProps } from '../viewTypes';
import { rectangleOutline } from './environmentScene';
import { worldHeading, worldPosition } from './coordinates';

function dynamicLines(capacity: number, color: number, segments = false) {
  const geometry = new THREE.BufferGeometry();
  const vertices = new THREE.BufferAttribute(new Float32Array(capacity * 3), 3);
  vertices.setUsage(THREE.DynamicDrawUsage);
  geometry.setAttribute('position', vertices);
  const material = new THREE.LineBasicMaterial({ color });
  const object = segments ? new THREE.LineSegments(geometry, material) : new THREE.Line(geometry, material);
  object.frustumCulled = false;
  return {
    object,
    update(points: readonly [number, number, number][]) {
      points.forEach((point, index) => vertices.setXYZ(index, ...point));
      vertices.needsUpdate = true;
      geometry.setDrawRange(0, points.length);
    },
  };
}

export function createDebugScene(ultrasonicElevation: number) {
  const root = new THREE.Group();
  const trajectory = dynamicLines(3000, 0x3578bb);
  const rays = dynamicLines(18, 0xe09a00, true);
  const footprint = rectangleOutline({
    x: -robotModel.length / 2, y: -robotModel.width / 2,
    width: robotModel.length, height: robotModel.width,
  }, .2, 0xe65c00);
  const probeGeometry = new THREE.SphereGeometry(.55, 12, 8);
  const onLine = new THREE.MeshBasicMaterial({ color: 0xf6c526, depthTest: false });
  const offLine = new THREE.MeshBasicMaterial({ color: 0xee4788, depthTest: false });
  const probes = Array.from({ length: 4 }, () => {
    const probe = new THREE.Mesh(probeGeometry, offLine);
    probe.renderOrder = 2;
    return probe;
  });
  const sensors = new THREE.Group();
  sensors.add(...probes);
  root.add(trajectory.object, rays.object, footprint, sensors);

  return {
    root,
    update({ snapshot, overlays, path }: VisualizationProps) {
      trajectory.object.visible = overlays.trajectory;
      if (overlays.trajectory) trajectory.update(path.map(point => worldPosition(point, .12)));
      rays.object.visible = overlays.rays;
      if (overlays.rays) {
        const origin = transform(snapshot, snapshot.heading, robotModel.ultrasonicForward, 0);
        rays.update(snapshot.rays.flatMap(point => [
          worldPosition(origin, ultrasonicElevation), worldPosition(point, ultrasonicElevation),
        ]));
      }
      footprint.visible = overlays.footprint;
      footprint.position.set(...worldPosition(snapshot));
      footprint.rotation.y = worldHeading(snapshot.heading);
      sensors.visible = overlays.sensors;
      snapshot.sensors.forEach((reading, index) => {
        probes[index].position.set(...worldPosition(reading.position, .25));
        probes[index].material = reading.line ? onLine : offLine;
      });
    },
    dispose() {
      // Both materials must be disposed even if one is not currently assigned.
      onLine.dispose();
      offLine.dispose();
    },
  };
}
