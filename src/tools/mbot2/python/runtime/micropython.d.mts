interface MicroPython {
  _init_python(trace: number): void;
  ccall(name: 'execute', result: 'number', types: ['string', 'string'],
    args: [string, string], options: { async: true }): Promise<number>;
}

export default function init(options: {
  wasmBinary?: Uint8Array;
  nextTick(lines: Int32Array, waiting: boolean): Promise<void>;
  readInput(pin: number): number;
  writeOutput(pin: number, value: number): void;
  sendText(channel: number, bytes: Uint8Array): void;
}): Promise<MicroPython>;
