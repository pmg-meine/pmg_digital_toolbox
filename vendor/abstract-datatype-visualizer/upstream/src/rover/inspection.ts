import { DebuggerCallstackEntry } from "../compiler/common/debugger/DebuggerCallstackEntry";
import type { ProgramState } from "../compiler/common/interpreter/ProgramState";
import type { Thread } from "../compiler/common/interpreter/Thread";
import type { CompilerFile } from "../compiler/common/module/CompilerFile";
import { ObjectClass } from "../compiler/java/runtime/system/javalang/ObjectClassStringClass";
import type {
  StackFrame,
  Variable,
  Suspension,
} from "../../../../../src/tools/mars-rover/java/protocol";
import { sourceRange } from "./source";

// Only these plain snapshots leave the worker. Never call Java toString,
// iterators or student code to display a value.
class Values {
  private remaining = 120;
  private path = new Set<object>();

  fields(value: unknown, depth = 0): Variable[] {
    if (!(value instanceof ObjectClass)) return [];
    const result: Variable[] = [];
    for (const field of value.getType().getOwnAndInheritedFields()) {
      if (!this.remaining || result.length >= 40) break;
      if (field.hiddenWhenDebugging || field.isStatic()) continue;
      const child = Reflect.get(value, field.getFieldIndentifier());
      const variable = this.read(
        field.identifier,
        field.getType().toString(),
        child,
        depth,
      );
      variable.declaration = field.identifierRange;
      result.push(variable);
    }
    return result;
  }

  read(name: string, type: string, raw: unknown, depth = 0): Variable {
    const node: Variable = { name, type, value: "…" };
    if (!this.remaining) return node;
    this.remaining--;
    const runtime =
      raw instanceof ObjectClass ? raw.getType().identifier : undefined;
    if (
      runtime &&
      [
        "String",
        "Integer",
        "Boolean",
        "Character",
        "Double",
        "Float",
        "Long",
        "Short",
      ].includes(runtime)
    ) {
      raw = Reflect.get(raw as object, "value");
    }
    if (raw == null) node.value = "null";
    else if (typeof raw === "string")
      node.value =
        JSON.stringify(raw.slice(0, 200)) + (raw.length > 200 ? "…" : "");
    else if (typeof raw === "number" || typeof raw === "boolean")
      node.value = String(raw);
    else if (typeof raw === "object") {
      const collection =
        raw instanceof ObjectClass && Reflect.get(raw, "elements");
      const items = Array.isArray(raw)
        ? raw
        : Array.isArray(collection)
          ? collection
          : undefined;
      node.value = items
        ? (runtime ?? "") + "[" + items.length + "]"
        : (runtime ?? type);
      if (this.path.has(raw)) node.value += " ↩";
      else if (depth >= 4) node.truncated = true;
      else {
        this.path.add(raw);
        if (items) {
          const element = type.endsWith("[]") ? type.slice(0, -2) : "";
          node.children = [];
          for (
            let i = 0;
            i < Math.min(items.length, 40) && this.remaining;
            i++
          ) {
            node.children.push(
              this.read("[" + i + "]", element, items[i], depth + 1),
            );
          }
          if (node.children.length < items.length) node.truncated = true;
        } else {
          node.children = this.fields(raw, depth + 1);
          if (!this.remaining || node.children.length === 40)
            node.truncated = true;
        }
        this.path.delete(raw);
      }
    }
    return node;
  }
}

function compare(values: Variable[], old: Variable[] = []) {
  for (const variable of values) {
    const previous = old.find((item) => item.name === variable.name);
    if (!previous) continue;
    if (variable.children) compare(variable.children, previous.children);
    variable.changed =
      previous.value !== variable.value ||
      variable.children?.some((child) => child.changed);
  }
}

export class Inspection {
  private ids = new WeakMap<object, number>();
  private nextId = 0;
  private previous: StackFrame[] = [];
  private fields = new WeakMap<object, Variable[]>();
  // The runtime unwinds programStack on exceptions and advances a caller's
  // index on entry. Remember the last source position per depth, not a copy
  // of the stack or its values on every scheduler instruction.
  private calls: { state: ProgramState; index: number }[] = [];

  constructor(private file: CompilerFile) {}

  record(thread: Thread) {
    const state = thread.currentProgramState;
    const depth = thread.programStack.length;
    this.calls.length = depth;
    if (
      state.program.module.file !== this.file ||
      !sourceRange(thread.scheduler.getNextStep())
    )
      return;
    const call = this.calls[depth - 1];
    if (call?.state === state) call.index = state.stepIndex;
    else this.calls[depth - 1] = { state, index: state.stepIndex };
  }

  snapshot(
    thread: Thread,
    reason: Suspension["reason"],
    animating: boolean,
  ): Suspension {
    const frames: StackFrame[] = [];
    const fields = new Map<object, Variable[]>();
    const stack = thread.programStack;
    const depth = stack.length || this.calls.length;
    for (let i = depth - 1; i >= 0 && frames.length < 64; i--) {
      const call = this.calls[i];
      const state = stack.length ? stack[i] : call?.state;
      if (state?.program.module.file !== this.file) continue;
      const current =
        i === depth - 1 &&
        !animating &&
        reason !== "error" &&
        sourceRange(state.currentStepList[state.stepIndex]);
      const index =
        !current && call?.state === state ? call.index : state.stepIndex;
      const entry = new DebuggerCallstackEntry({ ...state, stepIndex: index });
      const range = sourceRange(entry.nextStep);
      if (!range) continue;
      if (!this.ids.has(state)) this.ids.set(state, ++this.nextId);
      const program = state.program;
      const receiver = program.numberOfThisObjects
        ? thread.s[state.stackBase]
        : undefined;
      const values = new Values();
      const frame: StackFrame = {
        id: this.ids.get(state),
        method:
          program.methodIdentifierWithClass
            .split(".")
            .pop()
            .replaceAll("$", "") + "()",
        range,
        locals: [],
        parameters: [],
        fields: [],
      };
      for (let table = entry.symbolTable; table; table = table.parent) {
        if (table.hiddenWhenDebugging) continue;
        for (const symbol of table.getSymbolsOnStackframeForDebugger()) {
          if (
            symbol.hiddenWhenDebugging ||
            symbol.identifier === "this" ||
            symbol.stackframePosition == null
          )
            continue;
          const declaration = symbol.identifierRange;
          if (
            declaration.endLineNumber > range.startLineNumber ||
            (declaration.endLineNumber === range.startLineNumber &&
              declaration.endColumn >= range.startColumn)
          )
            continue;
          const group =
            symbol.stackframePosition <
            program.numberOfThisObjects + program.numberOfParameters
              ? frame.parameters
              : frame.locals;
          if (group.length < 64) {
            const variable = values.read(
              symbol.identifier,
              symbol.getType().toString(),
              symbol.getValue(thread.s, state.stackBase),
            );
            variable.declaration = declaration;
            group.push(variable);
          }
        }
      }
      const old = this.previous.find((item) => item.id === frame.id);
      compare(frame.locals, old?.locals);
      compare(frame.parameters, old?.parameters);
      if (receiver instanceof ObjectClass) {
        if (!fields.has(receiver)) {
          const members = new Values().fields(receiver);
          compare(members, this.fields.get(receiver));
          fields.set(receiver, members);
          this.fields.set(receiver, members);
        }
        frame.fields = fields.get(receiver);
      }
      frames.push(frame);
    }
    this.previous = frames;
    return { reason, frames };
  }
}
