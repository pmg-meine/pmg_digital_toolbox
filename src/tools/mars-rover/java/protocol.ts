import type { WorldSnapshot } from "../world";

export type DebugCommand = "continue" | "into" | "over" | "out";
export type DebugAction = DebugCommand | "toggle" | "clear" | "reset";
export type SourceRange = {
  startLineNumber: number;
  startColumn: number;
  endLineNumber: number;
  endColumn: number;
};

export type Variable = {
  name: string;
  type: string;
  value: string;
  declaration?: SourceRange;
  children?: Variable[];
  truncated?: boolean;
  changed?: boolean;
};

export type StackFrame = {
  id: number;
  method: string;
  range: SourceRange;
  locals: Variable[];
  parameters: Variable[];
  fields: Variable[];
};

export type Suspension = {
  reason: "breakpoint" | "step" | "pause" | "error";
  frames: StackFrame[];
};

export type Step = {
  world: WorldSnapshot;
  output: string;
  delay: number;
  done: boolean;
  line?: number;
  stop?: Suspension;
};

// A plain advance continues an animation or a bounded scheduler slice.
// A command explicitly starts or resumes Java execution.
export type Request =
  | { source: string; layout: WorldSnapshot }
  | { command?: DebugCommand; breakpoints: number[] }
  | "advance"
  | "inspect";
export type Reply =
  | { kind: "compiled" }
  | { kind: "frame"; step: Step }
  | { kind: "inspection"; stop: Suspension }
  | { kind: "error"; message: string; step?: Step };

export interface EditorHost {
  source: string;
  change: (source: string) => void;
  diagnostic: (message: string) => void;
  breakpoints: (lines: number[]) => void;
  action: (action: DebugAction) => void;
}

export interface Editor {
  update: (locked: boolean, line?: number) => void;
  inspect: (current?: StackFrame, selected?: StackFrame) => void;
  breakpoint: (action: "toggle" | "clear") => void;
  format: () => void;
  reveal: () => void;
  dispose: () => void;
}
