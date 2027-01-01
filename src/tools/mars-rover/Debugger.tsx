import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { Group, Panel, Separator, useGroupRef } from "react-resizable-panels";
import type { Phase } from "./java/player";
import type {
  DebugAction,
  StackFrame,
  Suspension,
  Variable,
} from "./java/protocol";

const tools = [
  [
    "over",
    "Einzelschritt",
    "F10",
    "M3 13a8 8 0 0 1 16 0M15 10l4 4 3-5M10 19h2",
  ],
  ["into", "Hineinspringen", "F11", "M12 3v11m-5-5 5 5 5-5M10 20h4"],
  ["out", "Herausspringen", "Umschalt+F11", "M12 15V4M7 9l5-5 5 5M10 20h4"],
  [
    "toggle",
    "Haltepunkt umschalten",
    "F9",
    "M12 5a7 7 0 1 1 0 14 7 7 0 1 1 0-14",
  ],
  [
    "clear",
    "Alle Haltepunkte entfernen",
    "",
    "M10 5a7 7 0 1 0 2 14M13 8l9 9m0-9-9 9",
  ],
] as const;

type Props = {
  children: ReactNode;
  open: boolean;
  close: () => void;
  action: (name: DebugAction) => void;
  canStep: boolean;
  phase: Phase;
  count: number;
  stop?: Suspension;
  select: (frame: StackFrame) => void;
  selected?: StackFrame;
  status: string;
  output: string;
};

function Row({ variable: v }: { variable: Variable }) {
  const summary = (
    <code className={v.changed ? "rover-changed" : undefined}>
      {v.type && <span>{v.type} </span>}
      {v.name} = <b>{v.value}</b>
    </code>
  );
  if (!v.children?.length && !v.truncated) return <div>{summary}</div>;
  return (
    <details>
      <summary>{summary}</summary>
      {v.children?.map((child, index) => (
        <Row key={index} variable={child} />
      ))}
      {v.truncated && <small>Weitere Werte ausgeblendet</small>}
    </details>
  );
}

function Variables({ frame }: { frame: StackFrame }) {
  const groups = [
    ["Parameter", frame.parameters],
    ["Lokale Variablen", frame.locals],
    ["Instanzvariablen", frame.fields],
  ] as const;
  if (groups.every(([, items]) => items.length === 0))
    return <p>Keine sichtbaren Variablen.</p>;
  return (
    <div className="rover-values">
      {groups.map(
        ([name, items]) =>
          items.length > 0 && (
            <section key={name}>
              <strong>{name}</strong>
              {items.map((variable, index) => (
                <Row key={variable.name + index} variable={variable} />
              ))}
            </section>
          ),
      )}
    </div>
  );
}

const tabs = ["Variablen", "Aufrufstapel", "Konsole"] as const;

export function DebuggerPanel({
  children,
  open,
  close,
  action,
  canStep,
  phase,
  count,
  stop,
  select,
  selected,
  status,
  output,
}: Props) {
  const paused = phase === "paused";
  const [tab, setTab] = useState<(typeof tabs)[number]>("Variablen");
  const log = useRef<HTMLPreElement>(null);
  const group = useGroupRef();
  const proportion = useRef(56);
  useLayoutEffect(() => {
    const code = open ? proportion.current : 73;
    group.current?.setLayout({ code, info: 100 - code });
  }, [open]);
  useEffect(() => {
    if (stop) setTab(stop.reason === "error" ? "Konsole" : "Variablen");
    else if (phase === "failed" || phase === "ready") setTab("Konsole");
  }, [stop, phase]);
  useEffect(() => {
    if (log.current) log.current.scrollTop = log.current.scrollHeight;
  }, [output, tab, open]);

  const consoleView = (
    <pre ref={log} role="log" tabIndex={0} aria-label="Konsolenausgabe">
      {output || "Ausgabe mit System.out.println(…)"}
    </pre>
  );
  return (
    <div className="rover-program" data-debug={open}>
      <Group
        groupRef={group}
        orientation="vertical"
        disabled={!open}
        onLayoutChanged={(layout, meta) => {
          if (open && meta.isUserInteraction) proportion.current = layout.code;
        }}
      >
        <Panel id="code" minSize={130}>
          <div className="rover-code">{children}</div>
        </Panel>
        <Separator
          aria-label="Größe des Debuggers"
          className="rover-divider"
          disabled={!open}
          hidden={!open}
          style={{ flexBasis: 14 }}
        />
        <Panel id="info" minSize={open ? 156 : 108}>
          {!open ? (
            <div className="rover-output">
              <div className="rover-heading">
                <h2>Konsole</h2>
                <span aria-live="polite">{status}</span>
              </div>
              {consoleView}
            </div>
          ) : (
            <div className="rover-debug">
              <div
                className="rover-debug-tools"
                role="group"
                aria-label="Debug-Steuerung"
              >
                {tools.map(([name, label, key, d]) => (
                  <button
                    key={name}
                    data-action={name}
                    title={key ? label + " (" + key + ")" : label}
                    aria-label={label}
                    disabled={
                      name === "clear"
                        ? !count
                        : name === "toggle"
                          ? false
                          : name === "out"
                            ? !paused
                            : !canStep
                    }
                    onClick={() => action(name)}
                  >
                    <svg
                      width="22"
                      height="22"
                      viewBox="0 0 24 24"
                      fill={name === "toggle" ? "currentColor" : "none"}
                      stroke="currentColor"
                      strokeWidth="2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      aria-hidden="true"
                    >
                      <path d={d} />
                    </svg>
                  </button>
                ))}
                <span aria-live="polite">{status}</span>
                <button
                  onClick={close}
                  title="Debugger ausblenden"
                  aria-label="Debugger ausblenden"
                >
                  <svg
                    width="20"
                    height="20"
                    viewBox="0 0 20 20"
                    aria-hidden="true"
                  >
                    <path
                      d="m4 7 6 6 6-6"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                    />
                  </svg>
                </button>
              </div>
              <div
                className="rover-debug-tabs"
                role="group"
                aria-label="Debugger"
              >
                {tabs.map((name) => (
                  <button
                    key={name}
                    aria-pressed={tab === name}
                    onClick={() => setTab(name)}
                  >
                    {name}
                  </button>
                ))}
              </div>
              {tab === "Konsole" ? (
                consoleView
              ) : (
                <div className="rover-inspector" tabIndex={0}>
                  {!selected ? (
                    <p>
                      {paused
                        ? "Keine Quellposition verfügbar."
                        : phase === "act"
                          ? "Act läuft …"
                          : "Mit Einzelschritt (F10) starten oder am Zeilenrand einen Haltepunkt setzen."}
                    </p>
                  ) : tab === "Variablen" ? (
                    <Variables frame={selected} />
                  ) : (
                    stop?.frames.map((frame, index) => (
                      <button
                        key={frame.id}
                        aria-current={index === 0 ? "step" : undefined}
                        aria-pressed={frame === selected}
                        onClick={() => {
                          select(frame);
                          setTab("Variablen");
                        }}
                      >
                        <code>
                          {index === 0 ? "→ " : ""}
                          {frame.method}
                        </code>{" "}
                        Zeile {frame.range.startLineNumber}
                      </button>
                    ))
                  )}
                </div>
              )}
            </div>
          )}
        </Panel>
      </Group>
    </div>
  );
}
