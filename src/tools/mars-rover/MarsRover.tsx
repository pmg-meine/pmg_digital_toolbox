import { useEffect, useRef, useState } from "react";
import { type Layout, sampleLayout } from "./layout";
import { WorldEditor } from "./WorldEditor";
import { RoverWorld, type WorldSnapshot } from "./world";
import { Player, type Phase, type Mode } from "./java/player";
import { TexturePicker } from "./TexturePicker";
import type { Textures } from "./textures";
import { commands, type ManualCommand } from "./manual";
import { JavaEditor } from "./JavaEditor";
import { Workspace } from "./Workspace";
import "./rover.css";

const starter = `import greenfoot.*;

public class Erweiterung
        extends Rover {
    public void act() {
        fahre();
    }
}`;

const phaseLabel: Record<Phase, string> = {
  idle: "Quelltext bearbeiten",
  compiling: "Kompiliert …",
  ready: "Bereit",
  act: "Act läuft",
  run: "Läuft",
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
  const [textures, setTextures] = useState<Textures>();
  const consoleRef = useRef<HTMLPreElement>(null);
  const [player] = useState(
    () =>
      new Player({
        phase: setPhase,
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
  const active = phase === "act" || phase === "run";
  const busy = active || phase === "paused" || phase === "compiling";
  const canStart = !!layout.rover && !busy;
  const manual = phase === "idle" && (driving || !!live);

  useEffect(() => () => player.dispose(), [player]);
  useEffect(() => {
    const log = consoleRef.current;
    if (log) log.scrollTop = log.scrollHeight;
  }, [output]);

  function reset() {
    player.dispose();
    setDriving(false);
    setLive(undefined);
    setLine(undefined);
    setPhase("idle");
    setOutput("");
  }
  function start(mode: Mode) {
    if (!layout.rover) return;
    if (mode === "compile" || phase !== "ready") reset();
    player.start(mode, source, layout);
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
      () => execute(commands.Schritt),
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
        showingFrame={phase !== "failed" && (!!live || active)}
        controls={
          <>
            <div className="rover-buttons">
              <button
                className="secondary-button"
                disabled={!canStart || manual}
                onClick={() => start("act")}
              >
                Act
              </button>
              <button
                className="primary-button"
                disabled={!canStart || manual}
                onClick={() => start("run")}
              >
                Run
              </button>
              <button
                className="secondary-button"
                disabled={!active && phase !== "paused" && !driving}
                onClick={() => {
                  if (driving) setDriving(false);
                  else if (phase === "paused") player.resume();
                  else player.pause();
                }}
              >
                {phase === "paused" ? "Fortsetzen" : "Pause"}
              </button>
              <button
                className="secondary-button"
                disabled={!live && !driving && phase === "idle"}
                onClick={reset}
              >
                Zurücksetzen
              </button>
            </div>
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
              textures={textures}
              edit={
                live || busy || driving
                  ? undefined
                  : (next) => {
                      reset();
                      setLayout(next);
                    }
              }
            />
            <TexturePicker change={setTextures} />
          </div>
        }
        program={
          <div className="rover-program">
            <JavaEditor
              source={source}
              line={busy ? line : undefined}
              locked={busy || manual}
              canCompile={canStart && !manual}
              compile={() => start("compile")}
              onChange={(value) => {
                reset();
                setSource(value);
              }}
            />
            <div className="rover-heading">
              <h2>Konsole</h2>
              <span aria-live="polite">
                {manual ? "Manuelle Steuerung" : phaseLabel[phase]}
              </span>
            </div>
            <pre
              ref={consoleRef}
              role="log"
              tabIndex={0}
              aria-label="Konsolenausgabe"
            >
              {output || "Ausgabe mit System.out.println(…)"}
            </pre>
            <details>
              <summary>Rover-Befehle</summary>
              <p>
                Act führt <code>act()</code> einmal aus, Run wiederholt die
                Methode. Änderungen am Code starten eine neue Simulation.
              </p>

              <ul>
                <li>
                  <code>fahre()</code>, <code>drehe("links")</code> oder{" "}
                  <code>drehe("rechts")</code>
                </li>
                <li>
                  <code>huegelVorhanden("vorne")</code> prüft auf einen steilen
                  Hügel. Auch „links“ und „rechts“ sind möglich.
                </li>
                <li>
                  <code>markeVorhanden()</code>, <code>setzeMarke()</code>,{" "}
                  <code>entferneMarke()</code>
                </li>
                <li>
                  <code>gesteinVorhanden()</code>,{" "}
                  <code>analysiereGestein()</code>
                </li>
                <li>
                  <code>getX()</code>, <code>getY()</code>,{" "}
                  <code>isAtEdge()</code>, <code>getRotation()</code>,{" "}
                  <code>setRotation(90)</code>
                </li>
                <li>
                  <code>Greenfoot.delay(2)</code> wartet zwei Takte.
                </li>
              </ul>
            </details>
          </div>
        }
      />
    </div>
  );
}
