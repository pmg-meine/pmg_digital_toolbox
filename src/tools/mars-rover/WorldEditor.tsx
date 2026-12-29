import { useCallback, useEffect, useRef, useState } from "react";
import { ActorMenu, type MenuTarget } from "./ActorMenu";
import type { ManualCommand } from "./manual";
import { Artwork } from "./Artwork";
import {
  duplicatePiece,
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

function editHint(
  brush: Brush,
  selected: Piece | undefined,
  action: Placement,
) {
  if (action === "copy") return "Zielfeld für die Kopie wählen. Esc bricht ab.";
  if (action) return "Zielfeld wählen. Mit Esc brichst du ab.";
  if (brush === "rover")
    return "Rover platzieren oder zum Drehen erneut antippen.";
  if (brush === "remove")
    return "Feld wählen, um das oberste Objekt zu entfernen.";
  if (brush !== "select")
    return "Feld antippen oder mit Pfeiltasten und Eingabe wählen.";
  if (selected)
    return "Zum Verschieben ziehen oder ein freies Feld antippen. Erneutes Antippen wechselt zwischen Objekten auf demselben Feld.";
  return "Objekte aus der Leiste auf die Karte ziehen. Aktionen mit Rechtsklick, langem Drücken oder Umschalt + F10 öffnen.";
}

type Placement = "move" | "copy" | undefined;

export function WorldEditor({
  control,
  frame,
  textures,
  edit,
}: {
  control?: (command: ManualCommand) => void;
  frame: Layout;
  textures?: Textures;
  edit?: (layout: Layout) => void;
}) {
  const board = useRef<HTMLDivElement>(null);
  const cursorButton = useRef<HTMLButtonElement>(null);
  const [cursor, setCursor] = useState<Cell>({ x: 3, y: 6 });
  const [brush, setBrush] = useState<Brush>("select");
  const [selection, setSelection] = useState<PieceId>();
  const [action, setAction] = useState<Placement>();
  const [menu, setMenu] = useState<MenuTarget>();
  const closeMenu = useCallback(() => setMenu(undefined), []);
  const [notice, setNotice] = useState("");
  const pieces = piecesInPaintOrder(frame);
  const selected = edit
    ? pieces.find((piece) => piece.id === selection)
    : undefined;
  const selectable = !!edit && brush === "select" && !action;
  const editable = !!edit;

  useEffect(() => {
    setMenu(undefined);
    if (editable) return;
    setSelection(undefined);
    setAction(undefined);
    setNotice("");
  }, [editable]);

  function openMenu(
    piece: Piece,
    point?: { clientX: number; clientY: number },
  ) {
    if (!edit && !(control && piece.kind === "rover")) return;
    if (edit) select(piece);
    const rect = board.current!.getBoundingClientRect();
    setMenu({
      piece,
      clientX:
        point?.clientX ??
        rect.left + (rect.width * (piece.x + 1)) / WORLD_COLUMNS,
      clientY:
        point?.clientY ??
        rect.top + (rect.height * (piece.y + 0.5)) / WORLD_ROWS,
    });
  }

  function contextPiece(cell: Cell) {
    if (selected && sameCell(selected, cell)) return selected;
    return atCell(pieces, cell)[0];
  }

  function place(kind: Piece["kind"], cell: Cell) {
    if (!edit) return;
    const next = placePiece(frame, kind, cell);
    if (next === frame) {
      setNotice("Dort liegt bereits ein Objekt dieser Art.");
      return;
    }
    edit(next);
    const placed = piecesInPaintOrder(next).find(
      (p) => p.kind === kind && sameCell(p, cell),
    );
    if (placed) select(placed);
  }

  function chooseBrush(next: Brush) {
    setBrush(next);
    setSelection(undefined);
    setAction(undefined);
    setNotice("");
  }

  function focusCursor() {
    cursorButton.current?.focus({ preventScroll: true });
  }

  function select(piece: Piece, cell: Cell = piece) {
    setBrush("select");
    setSelection(piece.id);
    setCursor({ x: cell.x, y: cell.y });
    setAction(undefined);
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
    if (selected && action === "copy") {
      const next = duplicatePiece(frame, selected.id, cell);
      if (next === frame) {
        setNotice("Dort liegt bereits ein Objekt dieser Art.");
        return;
      }
      edit(next);
      select({ ...selected, id: frame.actors.length }, cell);
    } else if (brush === "remove") {
      if (stack.length) remove(stack[0]);
    } else if (brush !== "select") {
      edit(placePiece(frame, brush, cell));
    } else if (selected && (action || !stack.length)) {
      move(selected, cell);
    } else if (stack.length) {
      // Repeated taps cycle through a stack from the front to the back.
      const current = stack.findIndex((piece) => piece.id === selection);
      if (current === 0 && stack.length === 1) chooseBrush("select");
      else select(stack[(current + 1) % stack.length]);
    }
  }

  const { preview, events, escape, paletteEvents } = useBoardPointer({
    board,
    enabled: editable,
    pick: (cell) => (selectable ? contextPiece(cell) : undefined),
    apply,
    move,
    place,
    focus: focusCursor,
    context(cell, point) {
      const piece = contextPiece(cell);
      if (piece) openMenu(piece, point);
    },
  });
  let visiblePieces = pieces;
  let highlight = selected;
  if (preview && editable) {
    const { origin, cell } = preview;
    const next =
      "piece" in origin
        ? movePiece(frame, origin.piece.id, cell)
        : placePiece(frame, origin.kind, cell);
    visiblePieces = piecesInPaintOrder(next);
    highlight = visiblePieces.find((piece) =>
      "piece" in origin
        ? piece.id === origin.piece.id
        : piece.kind === origin.kind && sameCell(piece, cell),
    );
  }

  const rover = pieces.find((piece) => piece.kind === "rover");
  return (
    <div className="rover-world">
      <div className="rover-heading">
        <h2>Simulation</h2>
        <button
          className="secondary-button"
          disabled={!rover || !control}
          aria-haspopup="menu"
          onClick={() => rover && openMenu(rover)}
        >
          Rover steuern
        </button>
      </div>
      {menu && (edit || control) && (
        <ActorMenu
          target={menu}
          close={closeMenu}
          control={control}
          edit={
            edit
              ? {
                  move: () => {
                    setAction("move");
                    focusCursor();
                  },
                  duplicate: () => {
                    setAction("copy");
                    focusCursor();
                  },
                  rotate: () => {
                    edit(placePiece(frame, "rover", menu.piece));
                    focusCursor();
                  },
                  remove: () => remove(menu.piece),
                }
              : undefined
          }
        />
      )}
      <fieldset className="rover-palette" disabled={!edit}>
        <legend className="visually-hidden">Startwelt</legend>
        {Object.entries(palette).map(([key, name]) => (
          <button
            key={key}
            title={name}
            aria-label={name}
            aria-pressed={brush === key}
            className={brush === key ? "primary-button" : "secondary-button"}
            data-placement={key !== "remove" && key !== "select"}
            {...paletteEvents(key as Brush, () => chooseBrush(key as Brush))}
          >
            <svg viewBox="0 0 50 50" width="22" height="22" aria-hidden="true">
              <Artwork kind={key as Brush} />
            </svg>
            <span>{name}</span>
          </button>
        ))}
      </fieldset>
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
        {(selectable || (!edit && control)) &&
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
              if (
                event.key === "ContextMenu" ||
                (event.shiftKey && event.key === "F10")
              ) {
                event.preventDefault();
                const piece = contextPiece(cursor);
                if (piece) openMenu(piece);
                return;
              }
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
      <div>
        {selected && (
          <div className="rover-selection">
            <strong aria-live="polite">{pieceLabel(selected)}</strong>
            <button
              className="secondary-button"
              aria-haspopup="menu"
              onClick={() => openMenu(selected)}
            >
              Aktionen
            </button>
            <button
              className={
                action === "move" ? "primary-button" : "secondary-button"
              }
              aria-pressed={action === "move"}
              onClick={() => {
                setAction(action === "move" ? undefined : "move");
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
            ? notice || editHint(brush, selected, action)
            : control
              ? "Mit „Zurücksetzen“ wechselst du von der Handsteuerung zurück zu Java."
              : "Zurücksetzen aktiviert die Startwelt wieder."}
        </p>
      </div>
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
