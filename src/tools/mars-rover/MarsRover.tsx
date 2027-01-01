import { useEffect, useState } from "react";
import { type Layout, sampleLayout } from "./layout";
import { WorldEditor } from "./WorldEditor";
import { RoverWorld, type WorldSnapshot } from "./world";
import { Player, type Phase, type Mode } from "./java/player";
import { DebuggerPanel } from "./Debugger";
import { listenForDebugKeys } from "./java/shortcuts";
import type {
  DebugAction,
  DebugCommand,
  Editor,
  StackFrame,
  Suspension,
} from "./java/protocol";
import { commands, type ManualCommand } from "./manual";
import { JavaEditor } from "./JavaEditor";
import { Workspace } from "./Workspace";
import "./rover.css";

const starter = `import greenfoot.*;

public class Erweiterung extends Rover
{
    public void act()
    {
        fahre();
    }
}`;

const phaseLabel: Record<Phase, string> = {
  idle: "",
  compiling: "Kompiliert …",
  ready: "Bereit",
  act: "Act läuft",
  paused: "Pausiert",
  failed: "Fehler",
};

export default function MarsRover() {
  const [layout, setLayout] = useState<Layout>(sampleLayout);
  const [live, setLive] = useState<WorldSnapshot>();
  const [driving, setDriving] = useState(false);
  const [speed, setSpeed] = useState(2);
  const [source, setSource] = useState(starter);
  const [line, setLine] = useState<number>();
  const [phase, setPhase] = useState<Phase>("idle");
  const [output, setOutput] = useState("");
  const [editor, setEditor] = useState<Editor>();
  const [debug, setDebug] = useState(false);
  const [stop, setStop] = useState<Suspension>();
  const [selected, select] = useState<StackFrame>();
  const [count, setCount] = useState(0);
  const [player] = useState(
    () =>
      new Player({
        phase: setPhase,
        stop: (snapshot) => {
          setStop(snapshot);
          select(snapshot.frames[0]);
          setDebug(true);
        },
        frame: (step) => {
          setLive(step.world);
          setLine(step.line);
          if (step.output)
            setOutput((previous) => (previous + step.output).slice(-8192));
        },
        report: (message) => setOutput((previous) => previous + message + "\n"),
      }),
  );
  const frame = live ?? layout;
  const active = phase === "act";
  const busy = active || phase === "paused" || phase === "compiling";
  const canStart = !!layout.rover && !busy;
  const manual = phase === "idle" && (driving || !!live);

  useEffect(() => () => player.dispose(), [player]);
  useEffect(() => listenForDebugKeys(window, action));

  function action(name: DebugAction) {
    if (name === "reset") return reset();
    if (name === "toggle" || name === "clear") return editor?.breakpoint(name);
    if (phase === "paused") {
      setStop(undefined);
      select(undefined);
      player.resume(name);
    } else if ((name === "over" || name === "into") && canStart && !manual) {
      start("act", name);
    }
  }
  function reset() {
    player.dispose();
    setStop(undefined);
    select(undefined);
    setDriving(false);
    setLive(undefined);
    setLine(undefined);
    setPhase("idle");
    setOutput("");
  }
  function start(mode: Mode, command?: DebugCommand) {
    if (!layout.rover) return;
    if (mode === "compile" || phase !== "ready") reset();
    player.start(mode, source, layout, command);
  }
  function execute(command: (world: RoverWorld) => void) {
    if (!frame.rover) return;
    const world = new RoverWorld({ ...frame, message: "" });
    command(world);
    const next = world.snapshot();
    setLive(next);
    if (next.message) setDriving(false);
  }

  function control(command: ManualCommand) {
    if (!frame.rover || busy || driving || (live && !manual)) return;
    if (phase !== "idle") reset();
    if (command === "Geradeaus fahren") setDriving(true);
    else execute(commands[command]);
  }

  useEffect(() => {
    if (!driving) return;
    const timer = window.setTimeout(
      () => execute(commands["fahre();"]),
      1000 / speed,
    );
    return () => window.clearTimeout(timer);
  }, [driving, speed, frame]);

  useEffect(() => {
    if (!manual || !live?.message) return;
    const timer = window.setTimeout(
      () => setLive({ ...live, message: "" }),
      2500,
    );
    return () => window.clearTimeout(timer);
  }, [live, manual]);

  return (
    <div className="rover">
      <Workspace
        debug={debug}
        setDebug={setDebug}
        stopped={stop}
        showingFrame={phase !== "failed" && (!!live || active)}
        controls={
          <>
            <div className="rover-buttons">
              <button
                className="secondary-button"
                aria-label="Kompilieren"
                title="Kompilieren"
                disabled={!canStart || manual}
                onClick={() => start("compile")}
              >
                <svg
                  width="20"
                  height="20"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <path d="m13 12-9 9a1.4 1.4 0 0 1-2-2l9-9M8 7l4-4 5 1 5 5-4 4-2-2-2 2-6-6Z" />
                </svg>
              </button>
              <button
                className="primary-button"
                disabled={!canStart || manual}
                onClick={() => start("act")}
              >
                Act
              </button>
              <button
                className="secondary-button"
                title={phase === "paused" ? "Fortsetzen (F5)" : "Pause"}
                disabled={!active && phase !== "paused" && !driving}
                onClick={() => {
                  if (driving) setDriving(false);
                  else if (phase === "paused") action("continue");
                  else player.pause();
                }}
              >
                {phase === "paused" ? "Fortsetzen" : "Pause"}
              </button>
              <button
                className="secondary-button rover-reset"
                aria-label="Zurücksetzen"
                title="Zurücksetzen (Umschalt+F5)"
                disabled={!live && !driving && phase === "idle"}
                onClick={reset}
              >
                <span>Zurücksetzen</span>
                <svg
                  width="20"
                  height="20"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <path d="M4 4v6h6M4 10a8 8 0 1 1 1 7" />
                </svg>
              </button>
            </div>
            <button
              className="secondary-button rover-format"
              aria-label="Formatieren"
              title="Java-Code formatieren (Allman)"
              disabled={!editor || busy || manual}
              onClick={() => editor?.format()}
            >
              <svg
                width="19"
                height="19"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                aria-hidden="true"
              >
                <path d="M3 4h18M10 9h11M10 15h11M3 20h18M3 9l3 3-3 3" />
              </svg>
              <span>Formatieren</span>
            </button>
            <label className="rover-speed">
              Tempo · {speed} {speed === 1 ? "Takt" : "Takte"}/s
              <input
                type="range"
                min="1"
                max="8"
                aria-valuetext={
                  speed === 1
                    ? "1 Takt pro Sekunde"
                    : speed + " Takte pro Sekunde"
                }
                value={speed}
                onChange={(event) => {
                  const next = Number(event.target.value);
                  setSpeed(next);
                  player.changeSpeed(next);
                }}
              />
            </label>
          </>
        }
        simulation={
          <div className="rover-simulation">
            <WorldEditor
              control={
                !busy && !driving && (!live || manual) ? control : undefined
              }
              frame={frame}
              inspect={!busy && !driving}
              edit={
                live || busy || driving
                  ? undefined
                  : (next) => {
                      reset();
                      setLayout(next);
                    }
              }
            />
          </div>
        }
        program={
          <DebuggerPanel
            open={debug}
            close={() => setDebug(false)}
            action={action}
            count={count}
            canStep={(canStart && !manual) || phase === "paused"}
            phase={phase}
            stop={stop}
            selected={selected}
            select={select}
            status={
              manual
                ? "Manuelle Steuerung"
                : stop?.reason === "breakpoint"
                  ? "Haltepunkt"
                  : phaseLabel[phase]
            }
            output={output}
          >
            <JavaEditor
              source={source}
              line={busy && !stop ? line : undefined}
              onAction={action}
              current={stop?.frames[0]}
              selected={selected}
              onBreakpoints={(lines) => {
                setCount(lines.length);
                player.setBreakpoints(lines);
              }}
              locked={busy || manual}
              onReady={setEditor}
              onChange={(value) => {
                reset();
                setSource(value);
              }}
            />
          </DebuggerPanel>
        }
      />
    </div>
  );
}
