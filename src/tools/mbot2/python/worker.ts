import { runMicroPython } from './interpreter';

// One outstanding request at most, including while paused. A fresh worker
// per run discards module globals and lets Stop interrupt even native code.
self.onmessage = ({ data }: MessageEvent<{ source: string; pins: number[]; traceExecution: boolean }>) => {
  self.onmessage = null;
  void runMicroPython(data.source, data.pins, frame => new Promise(resolve => {
    self.onmessage = event => {
      self.onmessage = null;
      resolve(event.data);
    };
    self.postMessage(frame);
  }), undefined, data.traceExecution).then(frame => self.postMessage(frame)).catch(() => {
    self.postMessage(null);
  });
};
