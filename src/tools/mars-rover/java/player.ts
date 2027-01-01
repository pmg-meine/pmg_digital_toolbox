import { onlineIde } from "../../onlineIde";
import type {
  DebugCommand,
  Reply,
  Request,
  Step,
  Suspension,
} from "./protocol";
import type { WorldSnapshot } from "../world";

export type Mode = "compile" | "act";
export type Phase =
  "idle" | "compiling" | "ready" | "act" | "paused" | "failed";
type Observer = {
  phase: (phase: Phase) => void;
  frame: (step: Step) => void;
  stop: (stop: Suspension) => void;
  report: (message: string) => void;
};

// The worker has no clock. Only one Java slice can be outstanding, and
// an inspection never schedules another slice.
export class Player {
  private worker?: Worker;
  private mode: Mode = "compile";
  private paused = false;
  private timer?: number;
  private remaining = 0;
  private since = 0;
  private waiting = false;
  private speed = 2;
  private pending?: Reply;
  private advancing = false;
  private command?: DebugCommand;
  private breakpoints: number[] = [];
  private dirty = false;

  constructor(private observer: Observer) {}

  setBreakpoints(lines: number[]) {
    this.breakpoints = lines;
    this.dirty = true;
  }

  start(
    mode: Mode,
    source: string,
    layout: WorldSnapshot,
    command?: DebugCommand,
  ) {
    this.mode = mode;
    if (this.worker && mode === "act") {
      this.command = command;
      this.advance();
      this.observer.phase(mode);
      return;
    }
    this.dispose();
    this.command = command;
    this.dirty = this.breakpoints.length > 0;
    this.observer.phase("compiling");
    try {
      const worker = new Worker(onlineIde.roverWorker, { type: "module" });
      this.worker = worker;
      worker.onmessage = (event: MessageEvent<Reply>) => {
        if (this.worker !== worker) return;
        this.receive(event.data);
      };
      worker.onerror = () => {
        if (this.worker === worker)
          this.error("Java-Ausführung konnte nicht geladen werden.");
      };
      worker.postMessage({ source, layout } satisfies Request);
    } catch {
      this.error("Dieser Browser unterstützt die Java-Ausführung nicht.");
    }
  }

  private error(message: string) {
    this.dispose();
    this.observer.report(message);
    this.observer.phase("failed");
  }
  private receive(reply: Reply) {
    if (reply.kind === "error") {
      if (reply.step) this.observer.frame(reply.step);
      if (reply.step?.stop) this.observer.stop(reply.step.stop);
      this.error(reply.message);
      return;
    }
    if (reply.kind === "inspection") {
      if (this.paused) this.observer.stop(reply.stop);
      return;
    }
    if (reply.kind === "compiled") {
      this.observer.report("Erfolgreich kompiliert.");
      if (this.mode === "compile") {
        this.observer.phase("ready");
        return;
      }
      this.observer.phase("act");
      this.advance();
      return;
    }
    this.advancing = false;
    const step = reply.step;
    if (this.paused && step.done) {
      this.pending = reply;
      return;
    }
    this.observer.frame(step);
    if (step.stop) {
      this.paused = true;
      this.observer.phase("paused");
      this.observer.stop(step.stop);
      return;
    }
    if (step.done) {
      this.observer.phase("ready");
      return;
    }
    this.remaining = step.delay;
    this.waiting = true;
    if (this.paused) this.inspect();
    else this.schedule();
  }
  private advance() {
    this.waiting = false;
    this.advancing = true;
    const request: Request =
      this.command || this.dirty
        ? { command: this.command, breakpoints: this.breakpoints }
        : "advance";
    this.command = undefined;
    this.dirty = false;
    this.worker?.postMessage(request);
  }
  private schedule() {
    this.since = performance.now();
    const ms = Math.min(
      60000,
      Math.max(17, (1000 * this.remaining) / this.speed),
    );
    this.timer = window.setTimeout(() => {
      this.stopClock();
      if (this.remaining > 0.001) this.schedule();
      else this.advance();
    }, ms);
  }
  private stopClock() {
    if (this.timer === undefined) return;
    window.clearTimeout(this.timer);
    this.timer = undefined;
    this.remaining = Math.max(
      0,
      this.remaining - ((performance.now() - this.since) * this.speed) / 1000,
    );
  }
  changeSpeed(speed: number) {
    this.stopClock();
    this.speed = speed;
    if (this.waiting && !this.paused) this.schedule();
  }
  private inspect() {
    this.worker?.postMessage("inspect" satisfies Request);
  }
  pause() {
    this.stopClock();
    this.paused = true;
    this.observer.phase("paused");
    if (this.waiting) this.inspect();
  }
  resume(command: DebugCommand = "continue") {
    if (!this.paused) return;
    this.paused = false;
    this.observer.phase("act");
    if (this.advancing) return;
    if (this.pending) {
      const reply = this.pending;
      this.pending = undefined;
      this.receive(reply);
    } else {
      this.command = command;
      if (this.waiting) this.schedule();
      else this.advance();
    }
  }
  dispose() {
    this.stopClock();
    this.worker?.terminate();
    this.worker = undefined;
    this.advancing = false;
    this.waiting = false;
    this.paused = false;
    this.pending = undefined;
    this.command = undefined;
  }
}
