import { expect, it } from 'vitest';
import * as THREE from 'three';
import { environments } from '../environments';
import { validateEnvironment } from '../environment';
import { robotModel, Simulation } from '../simulation';
import { createGround } from './environmentScene';
import { createRobotModel } from './robotModel';
import { obstaclePlacement, worldHeading, worldPosition } from './coordinates';

it('maps centimetres to X/Z and clockwise headings to negative Y rotation', () => {
  expect(worldPosition({ x: 30, y: 75 }, 2)).toEqual([30, 2, 75]);
  const forward = new THREE.Vector3(1, 0, 0).applyAxisAngle(new THREE.Vector3(0, 1, 0), worldHeading(Math.PI / 2));
  expect(forward.x).toBeCloseTo(0);
  expect(forward.z).toBeCloseTo(1);
});

it('centres obstacles and validates optional visual heights', () => {
  const obstacle = { x: 130, y: 45, width: 10, height: 60 };
  expect(obstaclePlacement(obstacle)).toEqual({ position: [135, 7.5, 75], size: [10, 15, 60] });
  expect(obstaclePlacement({ ...obstacle, heightCm: 8 })).toEqual({ position: [135, 4, 75], size: [10, 8, 60] });
  expect(() => validateEnvironment({ ...environments[0], obstacles: [{ ...obstacle, heightCm: -1 }] })).toThrow('heightCm');
});

it('aligns the raster plane with the world and top-to-bottom texture rows', () => {
  const environment = environments[0];
  const ground = createGround(environment);
  ground.updateMatrixWorld();
  const topLeft = new THREE.Vector3(-environment.width / 2, environment.height / 2, 0).applyMatrix4(ground.matrixWorld);
  const bottomRight = new THREE.Vector3(environment.width / 2, -environment.height / 2, 0).applyMatrix4(ground.matrixWorld);
  expect(topLeft.x).toBeCloseTo(0);
  expect(topLeft.z).toBeCloseTo(0);
  expect(bottomRight.x).toBeCloseTo(environment.width);
  expect(bottomRight.z).toBeCloseTo(environment.height);
  expect(ground.material.map?.flipY).toBe(true);
  expect((ground.material.map?.image as { width: number }).width).toBe(environment.texture.width);
  ground.geometry.dispose();
  ground.material.map?.dispose();
  ground.material.dispose();
});

it('visualizes a snapshot without changing the model', () => {
  const simulation = new Simulation(environments[0]);
  simulation.setMotorSpeeds(60, -60);
  simulation.step(.5);
  const snapshot = simulation.snapshot();
  const robot = createRobotModel();
  robot.update(snapshot);
  expect(robot.root.position.toArray()).toEqual([snapshot.x, 0, snapshot.y]);
  expect(robot.root.rotation.y).toBe(-snapshot.heading);
  const wheels = robot.root.children.filter(child => child instanceof THREE.Group);
  expect(wheels[0].position.z).toBe(-robotModel.trackWidth / 2);
  expect(wheels[0].rotation.z).toBeCloseTo(-Math.PI);
  expect(wheels[1].rotation.z).toBeCloseTo(Math.PI);
  expect(simulation.snapshot()).toEqual(snapshot);
});
