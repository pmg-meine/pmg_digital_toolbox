declare module 'js-interpreter' {
  export default class Interpreter {
    constructor(code: string, init: (interpreter: Interpreter, global: object) => void);
    readonly globalObject: object;
    createNativeFunction(fn: (...args: unknown[]) => unknown, constructor?: boolean): object;
    setProperty(object: object, name: string, value: unknown): void;
    step(): boolean;
  }
}
