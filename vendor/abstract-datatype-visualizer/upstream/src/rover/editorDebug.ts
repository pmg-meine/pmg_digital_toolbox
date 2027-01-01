import * as monaco from "monaco-editor";
import type { Module } from "../compiler/common/module/Module";
import type {
  EditorHost,
  StackFrame,
} from "../../../../../src/tools/mars-rover/java/protocol";
import { listenForDebugKeys } from "../../../../../src/tools/mars-rover/java/shortcuts";
import { breakpointStep } from "./source";

// BreakpointManager binds a live interpreter to IMain. This editor owns
// only tracked Monaco ranges. The worker binds the matching runtime steps.
export function editorDebug(
  editor: monaco.editor.IStandaloneCodeEditor,
  host: EditorHost,
) {
  const model = editor.getModel()!;
  const marks = editor.createDecorationsCollection();
  const pointer = editor.createDecorationsCollection();
  let compiled: Module | undefined;
  let frame: StackFrame | undefined;
  const keys = listenForDebugKeys(window, host.action);
  function reveal() {
    if (frame)
      editor.revealRangeInCenterIfOutsideViewport(
        frame.range,
        monaco.editor.ScrollType.Immediate,
      );
  }
  const layout = editor.onDidLayoutChange(reveal);

  function lines() {
    return new Set(marks.getRanges().map((range) => range.startLineNumber));
  }
  function draw(numbers: Set<number>) {
    marks.set(
      [...numbers].map((line) => {
        const active = !!breakpointStep(compiled, line);
        const column = model.getLineFirstNonWhitespaceColumn(line) || 1;
        return {
          range: new monaco.Range(line, column, line, column),
          options: {
            stickiness:
              monaco.editor.TrackedRangeStickiness.NeverGrowsWhenTypingAtEdges,
            glyphMarginClassName: active
              ? "rover-breakpoint"
              : "rover-unresolved",
            glyphMarginHoverMessage: {
              value: active
                ? "Haltepunkt entfernen"
                : "Kein ausführbarer Befehl in dieser Zeile",
            },
          },
        };
      }),
    );
    host.breakpoints([...numbers]);
  }
  function toggle(line: number) {
    const numbers = lines();
    if (!numbers.delete(line)) numbers.add(line);
    draw(numbers);
  }

  const container = editor.getDomNode()!;
  function gutter(event: PointerEvent) {
    const target = editor.getTargetAtClientPoint(event.clientX, event.clientY);
    const types = monaco.editor.MouseTargetType;
    if (
      target?.type === types.GUTTER_GLYPH_MARGIN ||
      target?.type === types.GUTTER_LINE_NUMBERS
    )
      return target.position?.lineNumber;
  }
  let pressed: number | undefined;
  function down(event: PointerEvent) {
    pressed = event.isPrimary && event.button === 0 ? gutter(event) : undefined;
  }
  function up(event: PointerEvent) {
    if (pressed && event.isPrimary && pressed === gutter(event))
      toggle(pressed);
    pressed = undefined;
  }
  container.addEventListener("pointerdown", down, true);
  container.addEventListener("pointerup", up, true);

  const hover = monaco.languages.registerHoverProvider(model.getLanguageId(), {
    provideHover(document, position) {
      if (!frame || document !== model) return;
      const declaration =
        compiled?.findSymbolAtPosition(position)?.symbol.identifierRange;
      if (!declaration) return;
      const word = model.getWordAtPosition(position);
      if (!word) return;
      const prefix = model
        .getLineContent(position.lineNumber)
        .slice(0, word.startColumn - 1);
      const candidates = prefix.endsWith("this.")
        ? frame.fields
        : prefix.endsWith(".")
          ? []
          : [...frame.locals, ...frame.parameters, ...frame.fields];
      const variable = candidates.find(
        (v) =>
          v.name === word.word &&
          v.declaration?.startLineNumber === declaration.startLineNumber &&
          v.declaration.startColumn === declaration.startColumn,
      );
      if (!variable) return;
      const value =
        "    " + variable.type + " " + variable.name + " = " + variable.value;
      return { contents: [{ value }] };
    },
  });

  return {
    revalidate(module?: Module) {
      compiled = module;
      if (marks.length) draw(lines());
    },
    breakpoint(action: "toggle" | "clear") {
      if (action === "clear") draw(new Set());
      else toggle(editor.getPosition().lineNumber);
    },
    inspect(current?: StackFrame, selected?: StackFrame) {
      frame = selected ?? current;
      if (!current) {
        pointer.clear();
        return;
      }
      const decorations: monaco.editor.IModelDeltaDecoration[] = [
        {
          range: current.range,
          options: {
            className: "rover-next",
            linesDecorationsClassName: "rover-pointer",
          },
        },
      ];
      if (frame !== current)
        decorations.push({
          range: frame.range,
          options: { className: "rover-caller" },
        });
      pointer.set(decorations);
      reveal();
    },
    dispose() {
      container.removeEventListener("pointerdown", down, true);
      container.removeEventListener("pointerup", up, true);
      layout.dispose();
      hover.dispose();
      keys();
      pointer.clear();
      marks.clear();
    },
  };
}
