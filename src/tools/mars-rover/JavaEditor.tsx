import { useEffect, useLayoutEffect, useRef, useState } from "react";
import {
  autocompletion,
  closeBrackets,
  closeBracketsKeymap,
  startCompletion,
} from "@codemirror/autocomplete";
import { defaultKeymap, history, historyKeymap } from "@codemirror/commands";
import { java } from "@codemirror/lang-java";
import {
  bracketMatching,
  HighlightStyle,
  indentUnit,
  syntaxHighlighting,
} from "@codemirror/language";
import { setDiagnostics } from "@codemirror/lint";
import { Compartment, EditorState } from "@codemirror/state";
import {
  EditorView,
  highlightActiveLine,
  keymap,
  lineNumbers,
} from "@codemirror/view";
import { tags } from "@lezer/highlight";
import type { Problem } from "./java/diagnostics";
import { completeJava } from "./completions";

const colors = HighlightStyle.define([
  {
    tag: [tags.keyword, tags.bool],
    color: "var(--purple)",
    fontWeight: "bold",
  },
  { tag: tags.comment, color: "var(--muted)", fontStyle: "italic" },
  { tag: [tags.number, tags.string], color: "var(--rover-literal)" },
  { tag: [tags.typeName, tags.className], color: "var(--magenta)" },
]);

const editing = new Compartment();
function permission(locked: boolean) {
  return [EditorState.readOnly.of(locked), EditorView.editable.of(!locked)];
}

interface JavaEditorProps {
  source: string;
  locked: boolean;
  onChange: (value: string) => void;
  compile: () => void;
  canCompile: boolean;
}

export function JavaEditor(props: JavaEditorProps) {
  const host = useRef<HTMLDivElement>(null);
  const view = useRef<EditorView | null>(null);
  const latest = useRef(props);
  const [problem, setProblem] = useState<Problem | null>(null);
  const [unavailable, setUnavailable] = useState(false);
  useLayoutEffect(() => {
    latest.current = props;
  });

  useLayoutEffect(() => {
    const editor = new EditorView({
      parent: host.current!,
      doc: latest.current.source,
      extensions: [
        java(),
        lineNumbers(),
        history(),
        highlightActiveLine(),
        bracketMatching(),
        closeBrackets(),
        indentUnit.of("    "),
        syntaxHighlighting(colors),
        editing.of(permission(latest.current.locked)),
        EditorState.phrases.of({
          Completions: "Vorschläge",
          Diagnostics: "Hinweise",
          "No diagnostics": "Keine Hinweise",
        }),
        EditorView.contentAttributes.of({
          "aria-label": "Java",
          autocapitalize: "off",
          autocorrect: "off",
          spellcheck: "false",
        }),
        autocompletion({
          override: [completeJava],
          icons: false,
          defaultKeymap: true,
        }),
        keymap.of([...closeBracketsKeymap, ...defaultKeymap, ...historyKeymap]),
        EditorView.updateListener.of((update) => {
          if (update.docChanged)
            latest.current.onChange(update.state.doc.toString());
        }),
      ],
    });
    view.current = editor;
    return () => {
      view.current = null;
      editor.destroy();
    };
  }, []);

  useLayoutEffect(() => {
    view.current?.dispatch({
      effects: editing.reconfigure(permission(props.locked)),
    });
  }, [props.locked]);

  // A separate short-lived worker keeps checking independent from the paused
  // mission. Only the current document may receive its result.
  useEffect(() => {
    const editor = view.current!;
    const doc = editor.state.doc;
    let worker: Worker | undefined;
    setProblem(null);
    editor.dispatch(setDiagnostics(editor.state, []));
    const timer = window.setTimeout(() => {
      try {
        worker = new Worker(
          new URL("./java/check.worker.ts", import.meta.url),
          { type: "module" },
        );
        worker.onerror = () => {
          setUnavailable(true);
          worker?.terminate();
        };
        worker.onmessage = (event: MessageEvent<Problem | null>) => {
          worker?.terminate();
          if (editor.state.doc !== doc) return;
          const issue = event.data;
          setUnavailable(false);
          setProblem(issue);
          if (!issue) return;
          const line = doc.line(issue.line);
          const from = Math.min(line.to, line.from + issue.column - 1);
          const to = Math.min(line.to, from + issue.length);
          editor.dispatch(
            setDiagnostics(editor.state, [
              { from, to, severity: "error", message: issue.message },
            ]),
          );
        };
        worker.postMessage(props.source);
      } catch {
        setUnavailable(true);
      }
    }, 350);
    return () => {
      window.clearTimeout(timer);
      worker?.terminate();
    };
  }, [props.source]);

  function jumpToProblem() {
    const editor = view.current;
    if (!editor || !problem) return;
    const line = editor.state.doc.line(problem.line);
    const anchor = Math.min(line.from + problem.column - 1, line.to);
    editor.dispatch({ selection: { anchor }, scrollIntoView: true });
    editor.focus();
  }

  return (
    <>
      <div className="rover-heading">
        <h2>Java</h2>
        <button
          className="secondary-button"
          disabled={props.locked}
          title="Vorschläge anzeigen (Strg + Leertaste)"
          onMouseDown={(event) => event.preventDefault()}
          onClick={() => {
            const editor = view.current!;
            editor.focus();
            startCompletion(editor);
          }}
        >
          Vorschläge
        </button>
        <button
          className="secondary-button"
          disabled={!props.canCompile}
          onClick={props.compile}
        >
          Kompilieren
        </button>
      </div>
      <div className="rover-editor" ref={host} />
      <div aria-live="polite" className="rover-check">
        {problem ? (
          <button type="button" onClick={jumpToProblem}>
            {problem.message}
          </button>
        ) : unavailable ? (
          "Live-Prüfung nicht verfügbar. Verwende „Kompilieren“."
        ) : (
          "Vorschläge mit Strg + Leertaste"
        )}
      </div>
    </>
  );
}
