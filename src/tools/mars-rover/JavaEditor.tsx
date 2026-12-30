import { useLayoutEffect, useRef, useState } from "react";
import { onlineIde } from "../onlineIde";
import type { Editor, EditorHost } from "./java/protocol";

interface JavaEditorProps {
  source: string;
  locked: boolean;
  line?: number;
  onChange: (value: string) => void;
  compile: () => void;
  canCompile: boolean;
}

type EditorWindow = Window & {
  mountRoverEditor?: (host: EditorHost) => Editor;
};

export function JavaEditor(props: JavaEditorProps) {
  const view = useRef<Editor | null>(null);
  const latest = useRef(props);
  const [problem, setProblem] = useState("");
  const [status, setStatus] = useState<"loading" | "ready" | "failed">(
    "loading",
  );

  useLayoutEffect(() => {
    latest.current = props;
  });
  useLayoutEffect(() => {
    view.current?.update(props.locked, props.line);
  }, [props.locked, props.line]);
  useLayoutEffect(
    () => () => {
      view.current?.dispose();
      view.current = null;
    },
    [],
  );

  function connect(frame: HTMLIFrameElement) {
    // Same-origin, direct calls keep the source in memory and avoid global
    // message listeners. The frame owns the lifetime of Monaco and its providers.
    try {
      view.current?.dispose();
      const mount = (frame.contentWindow as EditorWindow).mountRoverEditor;
      if (!mount) {
        setStatus("failed");
        return;
      }
      view.current = mount({
        source: latest.current.source,
        change: (value) => latest.current.onChange(value),
        diagnostic: setProblem,
      });
      view.current.update(latest.current.locked, latest.current.line);
      setStatus("ready");
    } catch {
      setStatus("failed");
    }
  }

  return (
    <>
      <div className="rover-heading">
        <h2>Java</h2>
        <button
          className="secondary-button"
          disabled={props.locked || status !== "ready"}
          title="Vorschläge anzeigen (Strg + Leertaste)"
          onMouseDown={(event) => event.preventDefault()}
          onClick={() => view.current?.suggest()}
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
      <iframe
        title="Java · Online-IDE"
        className="rover-editor"
        src={onlineIde.roverEditor}
        onLoad={(event) => connect(event.currentTarget)}
      />
      <div aria-live="polite" className="rover-check">
        {status === "loading" ? (
          "Online-IDE wird geladen …"
        ) : status === "failed" ? (
          "Online-IDE konnte nicht geladen werden. Bitte lade die Seite neu."
        ) : problem ? (
          <button type="button" onClick={() => view.current?.reveal()}>
            {problem}
          </button>
        ) : (
          "Vorschläge mit Strg + Leertaste"
        )}
      </div>
    </>
  );
}
