import Interpreter from 'js-interpreter';
import type { RobotAPI } from '../simulation';
import { bindRobotOperations, finiteNumber } from './robotAdapter';

export type ProgramStatus = 'idle' | 'running' | 'paused' | 'finished' | 'stopped' | 'error';
export type ProgramFeedback = {
  status: ProgramStatus;
  message: string;
  block: string | null;
  output?: readonly string[];
  // Keep repeated prints distinguishable even after the bounded log rolls over.
  outputCount?: number;
};
export const instructionBudget = 500;
const outputLimit = 100;
const lineLimit = 512;

/** A cooperative interpreter, advanced exclusively by simulation ticks. */
export class RobotProgram {
  private interpreter: Interpreter | null = null;
  private api: RobotAPI | null = null;
  private deadline = 0;
  private output: readonly string[] = [];
  private outputCount = 0;
  private block: string | null = null;
  status: ProgramStatus = 'idle';

  constructor(private readonly report: (feedback: ProgramFeedback) => void) {}

  start(code: string) {
    this.deadline = 0;
    this.block = null;
    this.output = [];
    this.outputCount = 0;
    try {
      this.interpreter = new Interpreter(code, (interpreter, global) => {
        const expose = (name: string, operation: (...args: unknown[]) => unknown) =>
          interpreter.setProperty(global, name, interpreter.createNativeFunction(operation, false));
        const api = () => {
          if (!this.api) throw new Error('Keine aktive Simulation.');
          return this.api;
        };
        bindRobotOperations(expose, api);
        expose('printValue', value => {
          if (value != null && !['string', 'number', 'boolean'].includes(typeof value)) {
            throw new Error('Die Ausgabe erwartet Text, eine Zahl oder einen Wahrheitswert.');
          }
          const text = String(value);
          const line = text.length > lineLimit ? text.slice(0, lineLimit - 1) + '…' : text;
          this.outputCount++;
          this.output = [...this.output.slice(1 - outputLimit), line];
        });
        expose('waitSeconds', seconds => {
          const duration = finiteNumber(seconds);
          if (duration < 0) throw new Error('Die Wartezeit darf nicht negativ sein.');
          this.deadline = api().getTimeSeconds() + duration;
        });
        expose('highlightBlock', id => { if (typeof id === 'string') this.block = id; });
      });
      // Disable unrelated interpreter globals after its standard polyfills
      // have initialized. The sandbox's window alias is its own global object.
      for (const name of ['Date', 'setTimeout', 'setInterval', 'clearTimeout', 'clearInterval', 'eval', 'Function']) {
        this.interpreter.setProperty(this.interpreter.globalObject, name, undefined);
      }
      this.publish('running', 'Programm läuft.');
    } catch (error) {
      this.finish('error', String(error));
    }
  }

  tick = (api: RobotAPI) => {
    if (this.status !== 'running' || !this.interpreter) return;
    this.api = api;
    try {
      for (let step = 0; step < instructionBudget && api.getTimeSeconds() + 1e-9 >= this.deadline; step++) {
        if (!this.interpreter.step()) {
          this.finish('finished', 'Programm beendet.');
          return;
        }
      }
      this.publish('running', 'Programm läuft.');
    } catch (error) {
      this.finish('error', String(error));
    } finally {
      this.api = null;
    }
  };

  pause() { if (this.status === 'running') this.publish('paused', 'Programm pausiert.'); }
  resume() { if (this.status === 'paused') this.publish('running', 'Programm läuft.'); }
  stop(api: RobotAPI) { api.stop(); this.finish('stopped', 'Programm gestoppt.'); }

  private finish(status: ProgramStatus, message: string) {
    this.api?.stop();
    this.interpreter = null;
    this.deadline = 0;
    this.block = null;
    this.publish(status, message);
  }

  private publish(status: ProgramStatus, message: string) {
    this.status = status;
    this.report({ status, message, block: this.block, output: this.output, outputCount: this.outputCount });
  }
}
