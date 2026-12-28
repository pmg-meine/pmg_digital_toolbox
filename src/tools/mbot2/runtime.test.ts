import { expect, it } from 'vitest';
import { Simulation, type RobotAPI } from './simulation';
import { environments } from './environments';
import { SimulationRuntime } from './runtime';

const empty = environments.find(environment => environment.id === 'empty')!;

it('advances identically for different scheduling intervals without a renderer', () => {
  const controller = (api: RobotAPI) => api.setMotorSpeeds(60, 40);
  const a = new SimulationRuntime(new Simulation(empty));
  const b = new SimulationRuntime(new Simulation(empty));
  for (let i = 0; i < 120; i++) a.advance(1 / 120, controller);
  for (let i = 0; i < 30; i++) b.advance(1 / 30, controller);
  expect(a.simulation.snapshot()).toEqual(b.simulation.snapshot());
  expect(a.trajectory).toEqual(b.trajectory);
  expect(a.simulation.getTimeSeconds()).toBeCloseTo(1);
});

it('bounds catch-up after a delayed clock tick', () => {
  const runtime = new SimulationRuntime(new Simulation(empty));
  runtime.advance(10, api => api.setMotorSpeeds(60, 60));
  expect(runtime.simulation.getTimeSeconds()).toBeCloseTo(.2);
});

it('places a stopped robot without turning its wheels, advancing time or drawing a teleport', () => {
  const simulation = new Simulation(empty);
  const runtime = new SimulationRuntime(simulation);
  runtime.advance(.1, api => api.setMotorSpeeds(60, 60));
  const pose = { x: 50, y: 40, heading: Math.PI / 2 };
  expect(runtime.placeRobot(pose)).toBe(false);
  simulation.stop();
  const before = simulation.snapshot();
  expect(runtime.placeRobot({ x: before.x, y: before.y, heading: Math.PI / 4 })).toBe(true);
  expect(runtime.trajectory.length).toBeGreaterThan(0);
  expect(runtime.placeRobot(pose)).toBe(true);
  expect(simulation.snapshot()).toMatchObject({
    ...pose, leftEncoder: before.leftEncoder, rightEncoder: before.rightEncoder,
    time: before.time, gyro: 90, left: 0, right: 0,
  });
  expect(simulation.snapshot().distance).toBeCloseTo(101.25);
  expect(runtime.trajectory).toEqual([]);
  runtime.advance(.1, api => api.setMotorSpeeds(60, 60));
  expect(simulation.snapshot().x).toBeCloseTo(50);
  expect(simulation.snapshot().y).toBeGreaterThan(40);
});

it('rejects invalid placements and allows recovery after a collision without erasing mission history', () => {
  const simulation = new Simulation(environments.find(item => item.id === 'obstacle')!);
  const runtime = new SimulationRuntime(simulation);
  expect(runtime.placeRobot({ x: 122, y: 75, heading: Math.PI / 2 })).toBe(true);
  const valid = simulation.snapshot();
  for (const x of [122, 135, 199, 1000, -50, NaN]) {
    expect(runtime.placeRobot({ x, y: 75, heading: 0 })).toBe(false);
    expect(simulation.snapshot()).toEqual(valid);
  }
  expect(runtime.placeRobot({ x: 120, y: 75, heading: 0 })).toBe(true);
  expect(runtime.advance(.2, api => api.setMotorSpeeds(60, 60))).toBe(false);
  expect(simulation.snapshot().collision).toBe(true);
  simulation.clearCollision();
  expect(runtime.advance(.2, api => api.setMotorSpeeds(-60, -60))).toBe(true);
  expect(simulation.snapshot().x).toBeLessThan(120);
  expect(simulation.snapshot().mission).toBe('Kollision');
});
