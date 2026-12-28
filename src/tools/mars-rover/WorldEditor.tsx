import { useEffect, useRef, useState } from "react";
import { palette, type Brush } from "./layout";
import { renderWorld } from "./renderer";
import type { Textures } from "./textures";
import {
  CELL_SIZE,
  RoverWorld,
  WORLD_COLUMNS,
  WORLD_ROWS,
  type WorldSnapshot,
} from "./world";

function describeCell(frame: WorldSnapshot, x: number, y: number) {
  const contents = frame.actors
    .filter((actor) => actor.x === x && actor.y === y)
    .map((actor) => String(palette[actor.kind]));
  if (frame.rover.x === x && frame.rover.y === y) contents.unshift("Rover");
  return `Feld ${x}, ${y} · ${contents.join(", ") || "leer"}`;
}

export function WorldEditor({
  active,
  frame,
  textures,
  edit,
}: {
  active: boolean;
  frame: WorldSnapshot;
  textures?: Textures;
  edit?: (brush: Brush, x: number, y: number) => void;
}) {
  const [brush, setBrush] = useState<Brush>("rover");
  const canvas = useRef<HTMLCanvasElement>(null);
  const [cursor, setCursor] = useState({ x: 3, y: 6 });
  useEffect(() => {
    const context = canvas.current?.getContext("2d");
    if (context) renderWorld(context, frame, textures);
  }, [frame, textures]);

  // On portrait tablets Act can be pressed while only the editor is visible.
  useEffect(() => {
    const board = canvas.current;
    if (active && board && board.getBoundingClientRect().top < 0) {
      board.scrollIntoView({ block: "center", behavior: "instant" });
    }
  }, [active]);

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
            edit(brush, x, y);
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
            onClick={() => edit(brush, cursor.x, cursor.y)}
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
          : " Kein Hügel voraus"}
        {frame.message && " · " + frame.message}
      </p>
      <fieldset disabled={!edit}>
        <legend>Startwelt</legend>
        <div className="rover-buttons">
          {Object.entries(palette).map(([key, name]) => (
            <button
              key={key}
              aria-pressed={brush === key}
              className={brush === key ? "primary-button" : "secondary-button"}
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
      {edit && (
        <details className="rover-coordinates">
          <summary>Feld über Koordinaten wählen</summary>
          <div className="rover-buttons">
            <label>
              Spalte
              <select
                value={cursor.x}
                onChange={(event) =>
                  setCursor({ ...cursor, x: Number(event.target.value) })
                }
              >
                {Array.from({ length: WORLD_COLUMNS }, (_, x) => (
                  <option key={x}>{x}</option>
                ))}
              </select>
            </label>
            <label>
              Zeile
              <select
                value={cursor.y}
                onChange={(event) =>
                  setCursor({ ...cursor, y: Number(event.target.value) })
                }
              >
                {Array.from({ length: WORLD_ROWS - 1 }, (_, y) => (
                  <option key={y + 1}>{y + 1}</option>
                ))}
              </select>
            </label>
            <button
              className="secondary-button"
              onClick={() => edit(brush, cursor.x, cursor.y)}
            >
              Anwenden
            </button>
          </div>
        </details>
      )}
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
