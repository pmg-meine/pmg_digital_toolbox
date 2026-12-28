import { useEffect, useRef, useState } from "react";
import { type Layout, sampleLayout } from "./layout";
import { WorldEditor } from "./WorldEditor";
import { RoverWorld, type WorldSnapshot } from "./world";
import { Player, type Phase, type Mode } from "./java/player";
import { TexturePicker } from "./TexturePicker";
import type { Textures } from "./textures";
import "./rover.css";

const commands = {
  "↶ Links": (world: RoverWorld) => world.drehe("links"),
  Schritt: (world: RoverWorld) => world.fahre(),
  "Rechts ↷": (world: RoverWorld) => world.drehe("rechts"),
  "Marke setzen": (world: RoverWorld) => world.setzeMarke(),
  "Marke entfernen": (world: RoverWorld) => world.entferneMarke(),
  "Gestein analysieren": (world: RoverWorld) => world.analysiereGestein(),
};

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
    <div className="sim-content rover">
      <div className="sim-topline">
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
              speed === 1 ? "1 Takt pro Sekunde" : speed + " Takte pro Sekunde"
            }
            value={speed}
            onChange={(event) => {
              const next = Number(event.target.value);
              setSpeed(next);
              player.changeSpeed(next);
            }}
          />
        </label>
      </div>
      <div className="rover-workspace">
        <div>
          <WorldEditor
            active={active}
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
        <div className="rover-program">
          <div className="rover-heading">
            <label htmlFor="rover-source">Java</label>
            <button
              className="secondary-button"
              disabled={!canStart || manual}
              onClick={() => start("compile")}
            >
              Kompilieren
            </button>
          </div>
          <textarea
            id="rover-source"
            value={source}
            rows={13}
            wrap="soft"
            autoCapitalize="off"
            autoCorrect="off"
            spellCheck={false}
            readOnly={busy || manual}
            onChange={(event) => {
              reset();
              setSource(event.target.value);
            }}
          />
          <p>
            Act führt <code>act()</code> einmal aus, Run wiederholt die Methode.
            Änderungen am Code starten eine neue Simulation.
          </p>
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
          <details>
            <summary>Von Hand steuern</summary>
            <p>
              Mit „Zurücksetzen“ wechselst du zwischen Handsteuerung und Java.
            </p>
            <div className="rover-buttons">
              {Object.entries(commands).map(([name, command]) => (
                <button
                  key={name}
                  disabled={!layout.rover || driving || phase !== "idle"}
                  className="secondary-button"
                  onClick={() => execute(command)}
                >
                  {name}
                </button>
              ))}
              <button
                className="primary-button"
                disabled={!layout.rover || driving || phase !== "idle"}
                onClick={() => setDriving(true)}
              >
                Geradeaus fahren
              </button>
            </div>
          </details>
        </div>
      </div>
    </div>
  );
}
