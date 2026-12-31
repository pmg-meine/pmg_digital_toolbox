import { idleFeedback, type ProgramFeedback } from '../program';
import type { RobotAPI } from '../simulation';
import { applyFrame, emptyPanel, readPins, type Frame, type PanelState } from './bridge';

export class PythonProgram {
  private worker?: Worker;
  private pending?: Frame;
  private feedback: ProgramFeedback = idleFeedback;
  private lastPanel = emptyPanel;
  private held = 0;
  private pressed = 0;

  constructor(private report: (feedback: ProgramFeedback) => void,
    private panel: (state: PanelState) => void) {}

  // Latch short taps until sampled. Releasing a held button stops polling it.
  button = (index: number, down: boolean) => {
    if (down) {
      this.held |= 1 << index;
      if (this.worker) this.pressed |= 1 << index;
    } else this.held &= ~(1 << index);
  };

  private sample(api: RobotAPI) {
    const pins = readPins(api, this.held | this.pressed);
    this.pressed = 0;
    return pins;
  }

  start(source: string, api: RobotAPI, traceExecution = false) {
    this.dispose();
    api.stop();
    this.lastPanel = emptyPanel;
    this.panel(emptyPanel);
    this.feedback = { status: 'running', message: 'Programm läuft.', executionLocations: [] };
    this.report(this.feedback);
    const failed = () => {
      this.pending = { status: 'error', message: 'MicroPython konnte nicht ausgeführt werden. Prüfe den Speicherbedarf und lade die Seite bei Bedarf neu.',
        executionLocations: [], motors: [0, 0], resets: [], panel: emptyPanel, output: [] };
    };
    try {
      const worker = new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' });
      this.worker = worker;
      worker.onerror = () => {
        if (worker === this.worker) failed();
      };
      worker.onmessage = ({ data }: MessageEvent<Frame | null>) => {
        if (worker !== this.worker) return;
        if (data) this.pending = data;
        else failed();
      };
      worker.postMessage({ source, traceExecution, pins: this.sample(api) });
    } catch { failed(); }
  }

  get ready() { return !!this.pending; }

  tick = (api: RobotAPI) => {
    const frame = this.pending;
    if (!frame || this.feedback.status !== 'running') return;
    this.pending = undefined;
    applyFrame(api, frame);
    const { display, leds } = frame.panel;
    if (display !== this.lastPanel.display || leds.some((color, i) => color !== this.lastPanel.leds[i])) {
      this.lastPanel = frame.panel;
      this.panel(frame.panel);
    }
    if (frame.output.length) {
      this.feedback = {
        ...this.feedback,
        output: [...(this.feedback.output ?? []), ...frame.output].slice(-100),
        outputCount: (this.feedback.outputCount ?? 0) + frame.output.length,
      };
    }
    if (frame.status !== 'running') {
      this.dispose();
      this.feedback = { ...this.feedback, errorType: frame.errorType };
    }
    const previous = this.feedback.executionLocations;
    const locations = frame.executionLocations;
    const moved = previous.length !== locations.length || locations.some(({ filename, line }, i) =>
      previous[i].filename !== filename || previous[i].line !== line);
    if (moved) this.feedback = { ...this.feedback, executionLocations: locations };
    if (moved || frame.output.length || frame.status !== 'running') {
      this.publish(frame.status, frame.message || 'Programm läuft.');
    }
  };

  request(api: RobotAPI) {
    if (this.feedback.status === 'running') this.worker?.postMessage(this.sample(api));
  }

  private publish(status: ProgramFeedback['status'], message: string) {
    this.feedback = { ...this.feedback, status, message };
    this.report(this.feedback);
  }

  pause() { if (this.feedback.status === 'running') this.publish('paused', 'Programm pausiert.'); }
  resume() { if (this.feedback.status === 'paused') this.publish('running', 'Programm läuft.'); }

  stop(api: RobotAPI) {
    this.dispose();
    api.stop();
    this.feedback = { ...this.feedback, executionLocations: [] };
    this.publish('stopped', 'Programm gestoppt.');
  }

  dispose() {
    if (this.worker) {
      this.worker.onmessage = null;
      this.worker.onerror = null;
      this.worker.terminate();
    }
    this.worker = undefined;
    this.pending = undefined;
    this.pressed = 0;
  }
}
