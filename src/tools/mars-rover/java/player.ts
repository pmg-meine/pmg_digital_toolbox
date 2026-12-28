import type { Reply, Request } from "./mission.worker";
import type { Step } from "./runtime";
import type { WorldSnapshot } from "../world";

export type Mode = "compile" | "act" | "run";
export type Phase =
  "idle" | "compiling" | "ready" | "act" | "run" | "paused" | "failed";
type Observer = {
  phase: (phase: Phase) => void;
  frame: (step: Step) => void;
  report: (message: string) => void;
};

// The worker has no clock. It advances only on request, so even a very
// slow client can have at most one outstanding slice or animation frame.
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

  constructor(private observer: Observer) {}

  start(mode: Mode, source: string, layout: WorldSnapshot) {
    this.mode = mode;
    if (this.worker && mode !== "compile") {
      this.advance();
      this.observer.phase(mode);
      return;
    }
    this.dispose();
    this.observer.phase("compiling");
    try {
      const worker = new Worker(
        new URL("./mission.worker.ts", import.meta.url),
        { type: "module" },
      );
      this.worker = worker;
      worker.onmessage = (event: MessageEvent<Reply>) => {
        if (this.worker !== worker) return;
        if (this.paused) this.pending = event.data;
        else this.receive(event.data);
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
      this.error(reply.message);
      return;
    }
    if (reply.kind === "compiled") {
      this.observer.report("Erfolgreich kompiliert.");
      if (this.mode === "compile") {
        this.observer.phase("ready");
        return;
      }
      this.observer.phase(this.mode);
      this.advance();
      return;
    }
    const step = reply.step;
    this.observer.frame(step);
    if (step.done && this.mode === "act") {
      this.observer.phase("ready");
      return;
    }
    this.remaining = step.done ? 1 : step.delay;
    this.waiting = true;
    this.schedule();
  }
  private advance() {
    this.waiting = false;
    this.worker?.postMessage("advance" satisfies Request);
  }
  private schedule() {
    this.since = performance.now();
    // Split long delays so the browser's signed 32-bit timer cannot overflow.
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
  pause() {
    this.stopClock();
    this.paused = true;
    this.observer.phase("paused");
  }
  resume() {
    this.paused = false;
    this.observer.phase(this.mode === "act" ? "act" : "run");
    if (this.pending) {
      const reply = this.pending;
      this.pending = undefined;
      this.receive(reply);
    } else if (this.waiting) this.schedule();
  }
  dispose() {
    this.stopClock();
    this.worker?.terminate();
    this.worker = undefined;
    this.waiting = false;
    this.paused = false;
    this.pending = undefined;
  }
}
