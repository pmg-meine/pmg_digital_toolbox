import type { WorldSnapshot } from "../world";

export type Step = {
  world: WorldSnapshot;
  output: string;
  delay: number;
  done: boolean;
  line?: number;
};

export type Request = { source: string; layout: WorldSnapshot } | "advance";
export type Reply =
  | { kind: "compiled" }
  | { kind: "frame"; step: Step }
  | { kind: "error"; message: string; step?: Step };

export interface EditorHost {
  source: string;
  change: (source: string) => void;
  diagnostic: (message: string) => void;
}

export interface Editor {
  update: (locked: boolean, line?: number) => void;
  suggest: () => void;
  reveal: () => void;
  dispose: () => void;
}
