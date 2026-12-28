import { useEffect, useRef, useState } from "react";
import { Artwork } from "./Artwork";
import {
  editableCell,
  movePiece,
  palette,
  piecesInPaintOrder,
  placePiece,
  removePiece,
  sameCell,
  type Brush,
  type Cell,
  type Layout,
  type Piece,
  type PieceId,
} from "./layout";
import type { Textures } from "./textures";
import { RoverWorld, WORLD_COLUMNS, WORLD_ROWS } from "./world";
import { useBoardPointer } from "./useBoardPointer";
import { WorldView } from "./WorldView";

function cellPosition(cell: Cell) {
  return {
    left: (cell.x * 100) / WORLD_COLUMNS + "%",
    top: (cell.y * 100) / WORLD_ROWS + "%",
    width: 100 / WORLD_COLUMNS + "%",
    height: 100 / WORLD_ROWS + "%",
  };
}

function pieceLabel(piece: Piece) {
  return `${palette[piece.kind]} (${piece.x}, ${piece.y})`;
}

function atCell(pieces: Piece[], cell: Cell) {
  return pieces.filter((piece) => sameCell(piece, cell)).reverse();
}

function describeCell(pieces: Piece[], cursor: Cell) {
  const contents = atCell(pieces, cursor).map((piece) => palette[piece.kind]);
  return `Feld ${cursor.x}, ${cursor.y} · ${contents.join(", ") || "leer"}`;
}

function cursorStep(cursor: Cell, key: string): Cell | undefined {
  const { x, y } = cursor;
  switch (key) {
    case "ArrowLeft":
      return { x: Math.max(0, x - 1), y };
    case "ArrowRight":
      return { x: Math.min(WORLD_COLUMNS - 1, x + 1), y };
    case "ArrowUp":
      return { x, y: Math.max(1, y - 1) };
    case "ArrowDown":
      return { x, y: Math.min(WORLD_ROWS - 1, y + 1) };
  }
}

function editHint(brush: Brush, selected: Piece | undefined, moving: boolean) {
  if (moving) return "Zielfeld wählen. Mit Esc brichst du ab.";
  if (brush === "rover")
    return "Rover platzieren oder zum Drehen erneut antippen.";
  if (brush === "remove")
    return "Feld wählen, um das oberste Objekt zu entfernen.";
  if (brush !== "select")
    return "Feld antippen oder mit Pfeiltasten und Eingabe wählen.";
  if (selected)
    return "Zum Verschieben ziehen oder ein freies Feld antippen. Erneutes Antippen wechselt zwischen Objekten auf demselben Feld.";
  return "Objekt antippen oder ziehen. Mit der Tastatur nutzt du Pfeiltasten, Eingabe und Entf.";
}

export function WorldEditor({
  active,
  frame,
  textures,
  edit,
}: {
  active: boolean;
  frame: Layout;
  textures?: Textures;
  edit?: (layout: Layout) => void;
}) {
  const board = useRef<HTMLDivElement>(null);
  const cursorButton = useRef<HTMLButtonElement>(null);
  const [cursor, setCursor] = useState<Cell>({ x: 3, y: 6 });
  const [brush, setBrush] = useState<Brush>("select");
  const [selection, setSelection] = useState<PieceId>();
  const [moving, setMoving] = useState(false);
  const [notice, setNotice] = useState("");
  const pieces = piecesInPaintOrder(frame);
  const selected = edit
    ? pieces.find((piece) => piece.id === selection)
    : undefined;
  const selectable = !!edit && brush === "select" && !moving;
  const editable = !!edit;

  useEffect(() => {
    if (editable) return;
    setSelection(undefined);
    setMoving(false);
    setNotice("");
  }, [editable]);

  // On portrait tablets Act can be pressed while only the editor is visible.
  useEffect(() => {
    if (
      active &&
      board.current &&
      board.current.getBoundingClientRect().top < 0
    ) {
      board.current.scrollIntoView({ block: "center", behavior: "instant" });
    }
  }, [active]);

  function chooseBrush(next: Brush) {
    setBrush(next);
    setSelection(undefined);
    setMoving(false);
    setNotice("");
  }

  function focusCursor() {
    cursorButton.current?.focus({ preventScroll: true });
  }

  function select(piece: Piece, cell: Cell = piece) {
    setBrush("select");
    setSelection(piece.id);
    setCursor({ x: cell.x, y: cell.y });
    setMoving(false);
    setNotice("");
  }

  function remove(piece: Piece) {
    if (!edit) return;
    edit(removePiece(frame, piece.id));
    chooseBrush(brush);
    setCursor({ x: piece.x, y: piece.y });
    focusCursor();
  }

  function move(piece: Piece, cell: Cell) {
    if (!edit || !editableCell(cell)) return;
    if (sameCell(piece, cell)) {
      select(piece);
      return;
    }
    const next = movePiece(frame, piece.id, cell);
    if (next === frame) {
      setNotice("Dort liegt bereits ein Objekt dieser Art.");
      return;
    }
    edit(next);
    select(piece, cell);
  }

  function apply(cell: Cell) {
    if (!edit || !editableCell(cell)) return;
    setCursor(cell);
    setNotice("");
    const stack = atCell(pieces, cell);
    if (brush === "remove") {
      if (stack.length) remove(stack[0]);
    } else if (brush !== "select") {
      edit(placePiece(frame, brush, cell));
    } else if (selected && (moving || !stack.length)) {
      move(selected, cell);
    } else if (stack.length) {
      // Repeated taps cycle through a stack from the front to the back.
      const current = stack.findIndex((piece) => piece.id === selection);
      if (current === 0 && stack.length === 1) chooseBrush("select");
      else select(stack[(current + 1) % stack.length]);
    }
  }

  const { preview, events, escape } = useBoardPointer({
    enabled: editable,
    pick(cell) {
      if (!selectable) return;
      if (selected && sameCell(selected, cell)) return selected;
      return atCell(pieces, cell)[0];
    },
    apply,
    move,
    focus: focusCursor,
  });
  const visiblePieces =
    preview && editable
      ? piecesInPaintOrder(movePiece(frame, preview.id, preview.cell))
      : pieces;
  const highlight =
    preview && editable
      ? visiblePieces.find((piece) => piece.id === preview.id)
      : selected;

  return (
    <div>
      <div
        ref={board}
        className={`rover-board${edit ? " editable" : ""}${preview ? " dragging" : ""}`}
        {...events}
      >
        <WorldView
          pieces={visiblePieces}
          textures={textures}
          message={frame.message}
          selected={highlight}
        />
        {/* Touch-action on SVG shapes alone does not reliably prevent scrolling.
            Limit drag handles to occupied tiles so empty terrain still scrolls. */}
        {selectable &&
          pieces.map((piece) => (
            <span
              key={piece.id}
              aria-hidden="true"
              className="rover-hit"
              style={cellPosition(piece)}
            />
          ))}
        {edit && (
          <button
            ref={cursorButton}
            className="rover-cursor"
            aria-label={describeCell(pieces, cursor)}
            style={cellPosition(cursor)}
            onClick={(event) => {
              event.stopPropagation();
              apply(cursor);
            }}
            onKeyDown={(event) => {
              const next = cursorStep(cursor, event.key);
              if (next) setCursor(next);
              else if (
                selected &&
                (event.key === "Delete" || event.key === "Backspace")
              )
                remove(selected);
              else if (event.key === "Escape") {
                if (!escape()) {
                  if (!selected && brush === "select") return;
                  chooseBrush("select");
                }
              } else return;
              event.preventDefault();
              event.stopPropagation();
            }}
          />
        )}
      </div>
      <p role="status">
        {frame.rover ? (
          <>
            Rover ({frame.rover.x}, {frame.rover.y}) · {frame.rover.rotation}° ·
            {new RoverWorld(frame).huegelVorhanden("vorne")
              ? " Hügel voraus"
              : " Kein Hügel voraus"}
            {frame.message && " · " + frame.message}
          </>
        ) : (
          <strong>Platziere einen Rover, um die Simulation zu starten.</strong>
        )}
      </p>
      <fieldset disabled={!edit}>
        <legend>Startwelt</legend>
        <div className="rover-buttons rover-palette">
          {Object.entries(palette).map(([key, name]) => (
            <button
              key={key}
              aria-pressed={brush === key}
              className={brush === key ? "primary-button" : "secondary-button"}
              onClick={() => chooseBrush(key as Brush)}
            >
              <svg
                viewBox="0 0 50 50"
                width="22"
                height="22"
                aria-hidden="true"
              >
                <Artwork kind={key as Brush} />
              </svg>
              {name}
            </button>
          ))}
        </div>
        {selected && (
          <div className="rover-selection">
            <strong aria-live="polite">{pieceLabel(selected)}</strong>
            <button
              className={moving ? "primary-button" : "secondary-button"}
              aria-pressed={moving}
              onClick={() => {
                setMoving(!moving);
                setNotice("");
                focusCursor();
              }}
            >
              Verschieben
            </button>
            {selected.kind === "rover" && (
              <button
                className="secondary-button"
                onClick={() => edit?.(placePiece(frame, "rover", selected))}
              >
                Drehen ↷
              </button>
            )}
            <button
              className="secondary-button"
              onClick={() => remove(selected)}
            >
              Löschen
            </button>
          </div>
        )}
        <p aria-live="polite">
          {editable
            ? notice || editHint(brush, selected, moving)
            : "Zurücksetzen aktiviert die Startwelt wieder."}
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
            <button className="secondary-button" onClick={() => apply(cursor)}>
              Anwenden
            </button>
          </div>
        </details>
      )}
      <details>
        <summary>Objekte und Koordinaten</summary>
        <ul className="rover-objects">
          {pieces.map((piece) => (
            <li key={piece.id}>
              {edit ? (
                <button
                  className="secondary-button"
                  aria-pressed={selection === piece.id}
                  onClick={() => {
                    select(piece);
                    cursorButton.current?.focus();
                  }}
                >
                  {pieceLabel(piece)}
                </button>
              ) : (
                pieceLabel(piece)
              )}
            </li>
          ))}
        </ul>
      </details>
    </div>
  );
}
