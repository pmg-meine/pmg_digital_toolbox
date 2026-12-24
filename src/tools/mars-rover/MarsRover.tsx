import { useEffect, useRef, useState } from "react";
import { editCell, palette, sampleLayout, type Brush } from "./layout";
import { renderWorld } from "./renderer";
import {
  CELL_SIZE,
  RoverWorld,
  WORLD_COLUMNS,
  WORLD_ROWS,
  type WorldSnapshot,
} from "./world";
import "./rover.css";

const commands = {
  "↶ Links": (world: RoverWorld) => world.drehe("links"),
  Schritt: (world: RoverWorld) => world.fahre(),
  "Rechts ↷": (world: RoverWorld) => world.drehe("rechts"),
  "Marke setzen": (world: RoverWorld) => world.setzeMarke(),
  "Marke entfernen": (world: RoverWorld) => world.entferneMarke(),
  "Gestein analysieren": (world: RoverWorld) => world.analysiereGestein(),
};

function describeCell(frame: WorldSnapshot, x: number, y: number) {
  const contents = frame.actors
    .filter((actor) => actor.x === x && actor.y === y)
    .map((actor) => String(palette[actor.kind]));
  if (frame.rover.x === x && frame.rover.y === y) contents.unshift("Rover");
  return `Feld ${x}, ${y} · ${contents.join(", ") || "leer"}`;
}

function Board({
  frame,
  edit,
}: {
  frame: WorldSnapshot;
  edit?: (x: number, y: number) => void;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [cursor, setCursor] = useState({ x: 3, y: 6 });
  useEffect(() => {
    const context = canvas.current?.getContext("2d");
    if (context) renderWorld(context, frame);
  }, [frame]);

  return (
    <div>
      <div className="rover-board">
        <canvas
          ref={canvas}
          width={WORLD_COLUMNS * CELL_SIZE}
          height={WORLD_ROWS * CELL_SIZE}
          aria-label="Marslandschaft mit 16 Spalten und 12 Zeilen"
          onClick={(event) => {
            const rect = event.currentTarget.getBoundingClientRect();
            const x = Math.floor(
              ((event.clientX - rect.left) * WORLD_COLUMNS) / rect.width,
            );
            const y = Math.floor(
              ((event.clientY - rect.top) * WORLD_ROWS) / rect.height,
            );
            if (
              !edit ||
              y < 1 ||
              y >= WORLD_ROWS ||
              x < 0 ||
              x >= WORLD_COLUMNS
            )
              return;
            setCursor({ x, y });
            edit(x, y);
          }}
        />
        {edit && (
          <button
            className="rover-cursor"
            aria-label={describeCell(frame, cursor.x, cursor.y)}
            style={{
              left: (cursor.x * 100) / WORLD_COLUMNS + "%",
              top: (cursor.y * 100) / WORLD_ROWS + "%",
            }}
            onClick={() => edit(cursor.x, cursor.y)}
            onKeyDown={(event) => {
              let { x, y } = cursor;
              switch (event.key) {
                case "ArrowLeft":
                  x = Math.max(0, x - 1);
                  break;
                case "ArrowRight":
                  x = Math.min(WORLD_COLUMNS - 1, x + 1);
                  break;
                case "ArrowUp":
                  y = Math.max(1, y - 1);
                  break;
                case "ArrowDown":
                  y = Math.min(WORLD_ROWS - 1, y + 1);
                  break;
                default:
                  return;
              }
              event.preventDefault();
              setCursor({ x, y });
            }}
          />
        )}
      </div>
      <p role="status">
        Rover ({frame.rover.x}, {frame.rover.y}) · {frame.rover.rotation}° ·
        {new RoverWorld(frame).huegelVorhanden("vorne")
          ? " Hügel voraus"
          : " Kein Hügel voraus"}{" "}
        {frame.message}
      </p>
      <details>
        <summary>Objekte und Koordinaten</summary>
        <ul>
          {frame.actors.map(({ kind, x, y }, index) => (
            <li key={index}>
              {palette[kind]} ({x}, {y})
            </li>
          ))}
        </ul>
      </details>
    </div>
  );
}

export default function MarsRover() {
  const [layout, setLayout] = useState(sampleLayout);
  const [live, setLive] = useState<WorldSnapshot>();
  const [running, setRunning] = useState(false);
  const [speed, setSpeed] = useState(2);
  const [brush, setBrush] = useState<Brush>("rover");
  const frame = live ?? layout;

  function execute(command: (world: RoverWorld) => void) {
    const world = new RoverWorld({ ...frame, message: "" });
    command(world);
    const next = world.snapshot();
    setLive(next);
    if (next.message) setRunning(false);
  }

  useEffect(() => {
    if (!running) return;
    const timer = window.setTimeout(
      () => execute(commands.Schritt),
      1000 / speed,
    );
    return () => window.clearTimeout(timer);
  }, [running, speed, frame]);

  useEffect(() => {
    if (!live?.message) return;
    const timer = window.setTimeout(
      () => setLive({ ...live, message: "" }),
      2500,
    );
    return () => window.clearTimeout(timer);
  }, [live]);

  return (
    <div className="sim-content rover">
      <div className="sim-topline">
        <strong>Weltvorschau · Manuelle Steuerung</strong>
        <button
          className="secondary-button"
          disabled={!live && !running}
          onClick={() => {
            setRunning(false);
            setLive(undefined);
          }}
        >
          Zurücksetzen
        </button>
      </div>
      <div className="rover-workspace">
        <Board
          frame={frame}
          edit={
            live || running
              ? undefined
              : (x, y) => setLayout(editCell(layout, brush, x, y))
          }
        />
        <div>
          <h2>Startwelt</h2>
          <fieldset disabled={running || !!live}>
            <div className="rover-buttons">
              {Object.entries(palette).map(([key, name]) => (
                <button
                  key={key}
                  aria-pressed={brush === key}
                  className={
                    brush === key ? "primary-button" : "secondary-button"
                  }
                  onClick={() => setBrush(key as Brush)}
                >
                  {name}
                </button>
              ))}
            </div>
            <p>
              Feld antippen oder Pfeiltasten und Eingabe nutzen. „Rover“ auf dem
              Rover dreht ihn. Zurücksetzen aktiviert die Palette wieder.
            </p>
          </fieldset>
          <h2>Rover steuern</h2>
          <div className="rover-buttons">
            {Object.entries(commands).map(([name, command]) => (
              <button
                key={name}
                disabled={running}
                className="secondary-button"
                onClick={() => execute(command)}
              >
                {name}
              </button>
            ))}
          </div>
          <label>
            Tempo · {speed} Schritte/s
            <input
              type="range"
              min="1"
              max="8"
              value={speed}
              onChange={(event) => setSpeed(Number(event.target.value))}
            />
          </label>
          <button
            className="primary-button"
            onClick={() => setRunning(!running)}
          >
            {running ? "Pause" : "Geradeaus fahren"}
          </button>
        </div>
      </div>
    </div>
  );
}
