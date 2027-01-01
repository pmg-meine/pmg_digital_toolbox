import { useCallback, useEffect, useRef, useState } from "react";
import { ActorMenu, type MenuTarget } from "./ActorMenu";
import type { ManualCommand } from "./manual";
import { Artwork } from "./Artwork";
import {
  editableCell,
  palette,
  piecesInPaintOrder,
  piecesInRect,
  placePiece,
  removePieces,
  sameCell,
  selectionRect,
  translatePieces,
  type Brush,
  type Cell,
  type Layout,
  type Piece,
  type PieceId,
} from "./layout";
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

type Placement = { kind: "move" | "copy"; anchor: Cell };

function editHint(brush?: Brush, action?: Placement) {
  if (action?.kind === "copy")
    return "Zielfeld für die Kopie wählen. Esc bricht ab.";
  if (action) return "Zielfeld zum Verschieben wählen. Esc bricht ab.";
  if (brush)
    return (
      palette[brush] +
      " platzieren. Feld antippen oder mit Pfeiltasten und Eingabe wählen."
    );
  return "Objekt aus der Leiste ziehen oder auf einem leeren Feld einen Rahmen aufziehen. Menü mit Rechtsklick, langem Drücken oder Umschalt + F10.";
}

export function WorldEditor({
  control,
  frame,
  inspect,
  edit,
}: {
  control?: (command: ManualCommand) => void;
  frame: Layout;
  inspect: boolean;
  edit?: (layout: Layout) => void;
}) {
  const board = useRef<HTMLDivElement>(null);
  const cursorButton = useRef<HTMLButtonElement>(null);
  const [cursor, setCursor] = useState<Cell>({ x: 3, y: 6 });
  const [pointerFocus, setPointerFocus] = useState(false);
  const [brush, setBrush] = useState<Brush>();
  const [selection, setSelection] = useState<PieceId[]>([]);
  const [action, setAction] = useState<Placement>();
  const keyboardAnchor = useRef<Cell | undefined>(undefined);
  const [menu, setMenu] = useState<MenuTarget>();
  const closeMenu = useCallback(() => setMenu(undefined), []);
  const [notice, setNotice] = useState("");
  const pieces = piecesInPaintOrder(frame);
  const editable = !!edit;
  const selecting = editable && !brush && !action;
  const selected = editable
    ? pieces.filter((piece) => selection.includes(piece.id))
    : [];
  const rover = pieces.find((piece) => piece.kind === "rover");

  useEffect(() => {
    setMenu(undefined);
    if (!editable) select([]);
  }, [editable]);

  function select(ids: PieceId[], cell?: Cell) {
    setSelection(ids);
    if (cell) setCursor({ x: cell.x, y: cell.y });
    setAction(undefined);
    setBrush(undefined);
    setNotice("");
    keyboardAnchor.current = undefined;
  }

  function groupFor(piece: Piece) {
    return selection.includes(piece.id) ? selection : [piece.id];
  }

  function focusCursor() {
    cursorButton.current?.focus({ preventScroll: true });
  }

  function focusFromPointer() {
    // Keep keyboard shortcuts available without painting a second selection
    // around the last keyboard cell during a pointer gesture.
    setPointerFocus(true);
    focusCursor();
  }

  function openMenu(
    piece: Piece,
    point?: { clientX: number; clientY: number },
  ) {
    if (!edit && !(inspect && piece.kind === "rover")) return;
    if (edit) select(groupFor(piece), piece);
    focusCursor();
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
    const stack = atCell(pieces, cell);
    return stack.find((piece) => selection.includes(piece.id)) ?? stack[0];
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
    if (placed) select([placed.id], cell);
  }

  function remove(ids = selection) {
    if (!edit || !ids.length) return;
    edit(removePieces(frame, ids));
    select([]);
    focusCursor();
  }

  function translate(ids: PieceId[], { kind, anchor }: Placement, cell: Cell) {
    if (!edit || !editableCell(cell)) return;
    const next = translatePieces(frame, ids, anchor, cell, kind);
    if (next === frame) {
      setNotice("Die Auswahl passt dort nicht hin. Wähle ein anderes Feld.");
      return;
    }
    edit(next);
    const nextIds =
      kind === "copy" ? ids.map((_, i) => frame.actors.length + i) : ids;
    select(nextIds, cell);
  }

  function apply(cell: Cell) {
    if (!edit || !editableCell(cell)) return;
    if (action) return translate(selection, action, cell);
    if (brush) return place(brush, cell);
    const stack = atCell(pieces, cell);
    if (!stack.length) return select([], cell);
    // Repeated taps cycle through a stack from the front to the back.
    const current = stack.findIndex((piece) => piece.id === selection[0]);
    if (selection.length === 1 && current === 0 && stack.length === 1)
      return select([], cell);
    const next =
      selection.length > 1 ? stack[0] : stack[(current + 1) % stack.length];
    select([next.id], cell);
  }

  const { preview, events, escape, paletteEvents } = useBoardPointer({
    board,
    enabled: editable,
    selecting,
    pick: contextPiece,
    apply,
    move: (piece, cell) =>
      translate(groupFor(piece), { kind: "move", anchor: piece }, cell),
    selectRect(start, end) {
      const group = piecesInRect(pieces, start, end);
      select(
        group.map((piece) => piece.id),
        group[0] ?? end,
      );
    },
    place,
    focus: focusFromPointer,
    context(cell, point) {
      const piece = contextPiece(cell);
      if (piece) openMenu(piece, point);
    },
  });
  let visiblePieces = pieces;
  let highlight = selected;
  let rectangle: ReturnType<typeof selectionRect> | undefined;
  if (preview && editable) {
    const { origin, cell } = preview;
    if ("corner" in origin) {
      rectangle = selectionRect(origin.corner, cell);
      highlight = piecesInRect(pieces, origin.corner, cell);
    } else if ("piece" in origin) {
      const ids = groupFor(origin.piece);
      visiblePieces = piecesInPaintOrder(
        translatePieces(frame, ids, origin.piece, cell, "move"),
      );
      highlight = visiblePieces.filter((piece) => ids.includes(piece.id));
    } else {
      visiblePieces = piecesInPaintOrder(placePiece(frame, origin.kind, cell));
      highlight = visiblePieces.filter(
        (piece) => piece.kind === origin.kind && sameCell(piece, cell),
      );
    }
  }

  function beginPlacement(kind: Placement["kind"], anchor: Piece) {
    setCursor({ x: anchor.x, y: anchor.y });
    setAction({ kind, anchor });
    focusCursor();
  }

  const activeCell = !edit && inspect && rover ? rover : cursor;
  const world = frame.rover ? new RoverWorld(frame) : undefined;
  return (
    <div className="rover-world">
      <span className="visually-hidden" aria-live="polite">
        {highlight.length === 1
          ? pieceLabel(highlight[0])
          : highlight.length > 1
            ? highlight.length + " Objekte ausgewählt"
            : ""}
      </span>
      {menu && (edit || inspect) && (
        <ActorMenu
          target={menu}
          selection={selected}
          world={world}
          close={closeMenu}
          control={control}
          edit={
            edit
              ? {
                  move: () => beginPlacement("move", menu.piece),
                  duplicate: () => beginPlacement("copy", menu.piece),
                  rotate: (direction) => {
                    if (!frame.rover) return;
                    const start = new RoverWorld(frame);
                    start.drehe(direction);
                    edit(start.snapshot());
                    focusCursor();
                  },
                  remove,
                }
              : undefined
          }
        />
      )}
      <fieldset className="rover-palette" disabled={!edit}>
        <legend className="visually-hidden">Objekte platzieren</legend>
        {(Object.keys(palette) as Brush[]).map((kind) => (
          <button
            key={kind}
            title={palette[kind]}
            aria-label={palette[kind]}
            aria-pressed={brush === kind}
            {...paletteEvents(kind, () => {
              select([]);
              if (brush !== kind) setBrush(kind);
              focusCursor();
            })}
          >
            <svg viewBox="0 0 50 50" width="30" height="30" aria-hidden="true">
              <Artwork kind={kind} />
            </svg>
          </button>
        ))}
      </fieldset>
      <div
        ref={board}
        className={`rover-board${edit ? " editable" : ""}${preview && !rectangle ? " dragging" : ""}`}
        {...events}
      >
        <WorldView
          pieces={visiblePieces}
          message={frame.message}
          selected={highlight}
          rectangle={rectangle}
        />
        {(selecting || (!edit && inspect)) &&
          pieces.map((piece) => (
            <span
              key={piece.id}
              aria-hidden="true"
              className="rover-hit"
              style={cellPosition(piece)}
            />
          ))}
        {(edit || inspect) && (
          <button
            ref={cursorButton}
            className="rover-cursor"
            data-pointer-focus={pointerFocus}
            onBlur={() => setPointerFocus(false)}
            aria-label={describeCell(pieces, activeCell)}
            style={cellPosition(activeCell)}
            onClick={(event) => {
              event.stopPropagation();
              if (edit) apply(cursor);
              else if (rover) openMenu(rover);
            }}
            onKeyDown={(event) => {
              setPointerFocus(false);
              if (
                event.key === "ContextMenu" ||
                (event.shiftKey && event.key === "F10")
              ) {
                event.preventDefault();
                const piece = contextPiece(activeCell) ?? selected[0];
                if (piece) openMenu(piece);
                return;
              }
              if (!edit) return;
              if (
                event.key.toLowerCase() === "m" &&
                selected.length &&
                !event.ctrlKey &&
                !event.metaKey
              ) {
                event.preventDefault();
                beginPlacement(
                  "move",
                  selected.find((piece) => sameCell(piece, cursor)) ??
                    selected[0],
                );
                return;
              }
              const next = cursorStep(cursor, event.key);
              if (next) {
                if (event.shiftKey && selecting) {
                  keyboardAnchor.current ??= cursor;
                  const group = piecesInRect(
                    pieces,
                    keyboardAnchor.current,
                    next,
                  );
                  setSelection(group.map((piece) => piece.id));
                  setNotice("");
                } else keyboardAnchor.current = undefined;
                setCursor(next);
              } else if (
                selection.length &&
                (event.key === "Delete" || event.key === "Backspace")
              )
                remove();
              else if (event.key === "Escape") {
                if (!escape()) {
                  if (!selection.length && !brush) return;
                  select([]);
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
            {world?.huegelVorhanden("vorne")
              ? " Hügel voraus"
              : " Kein Hügel voraus"}
            {frame.message && " · " + frame.message}
          </>
        ) : (
          <strong>Platziere einen Rover, um die Simulation zu starten.</strong>
        )}
      </p>
      <p aria-live="polite">
        {editable
          ? notice || editHint(brush, action)
          : control
            ? "Weitere Befehle im Rover-Menü. Mit „Zurücksetzen“ wechselst du zurück zu Java."
            : "Zurücksetzen aktiviert die Startwelt wieder."}
      </p>
      <details open>
        <summary>Objekte und Koordinaten</summary>
        <ul className="rover-objects">
          {pieces.map((piece) => (
            <li key={piece.id}>
              <button
                disabled={!edit}
                aria-pressed={selection.includes(piece.id)}
                onClick={() => {
                  select([piece.id], piece);
                  cursorButton.current?.focus();
                }}
              >
                <svg
                  viewBox="0 0 50 50"
                  width="26"
                  height="26"
                  aria-hidden="true"
                >
                  <Artwork
                    kind={piece.kind}
                    red={piece.kind === "rock" && piece.color === "rot"}
                  />
                </svg>
                {pieceLabel(piece)}
              </button>
              <button
                className="rover-delete"
                disabled={!edit}
                aria-label={pieceLabel(piece) + " löschen"}
                title={pieceLabel(piece) + " löschen"}
                onClick={() => remove([piece.id])}
              >
                <svg
                  viewBox="0 0 24 24"
                  width="18"
                  height="18"
                  stroke="currentColor"
                  strokeWidth="1.8"
                  fill="none"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <path d="M3 6h18M9 6V3h6v3m-10 0 1 15h12l1-15M10 10v7m4-7v7" />
                </svg>
              </button>
            </li>
          ))}
        </ul>
      </details>
    </div>
  );
}
