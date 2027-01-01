import type { Module } from "../compiler/common/module/Module";
import type { Step } from "../compiler/common/interpreter/Step";

// Zero-width steps are implicit returns and compiler-generated jumps. Never
// silently move a breakpoint on a blank/comment line to another statement.
export function sourceRange(step?: Step) {
  const r = step?.getValidRangeOrUndefined();
  if (
    r?.startLineNumber > 0 &&
    r.startColumn > 0 &&
    (r.endLineNumber > r.startLineNumber || r.endColumn > r.startColumn)
  )
    return r;
}

export function breakpointStep(module: Module, line: number) {
  const step = module?.findStep(line);
  if (sourceRange(step)?.startLineNumber === line) return step;
}
