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
