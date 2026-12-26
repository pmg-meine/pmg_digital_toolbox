import { Simulation, type Controller } from './simulation';
import type { Point } from './environment';

export const simulationStep = 1 / 60;
const maxCatchUpSteps = 12;

/** Advances simulation in fixed steps, independently of any rendering clock. */
export class SimulationRuntime {
  private accumulator = 0;
  readonly trajectory: Point[] = [];

  constructor(readonly simulation: Simulation) {}

  advance(elapsedSeconds: number, controller: Controller, shouldContinue = () => true): boolean {
    this.accumulator += Math.min(Math.max(0, elapsedSeconds), maxCatchUpSteps * simulationStep);
    while (this.accumulator + 1e-10 >= simulationStep) {
      controller(this.simulation);
      if (!shouldContinue()) {
        this.accumulator = 0;
        return false;
      }
      this.simulation.step(simulationStep);
      this.accumulator -= simulationStep;
      const snapshot = this.simulation.snapshot();
      this.trajectory.push({ x: snapshot.x, y: snapshot.y });
      if (this.trajectory.length > 3000) this.trajectory.shift();
      if (snapshot.collision) {
        this.accumulator = 0;
        return false;
      }
    }
    return true;
  }
}
