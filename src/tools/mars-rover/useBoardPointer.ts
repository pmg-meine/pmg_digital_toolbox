import {
  useEffect,
  useRef,
  useState,
  type MouseEvent,
  type PointerEvent,
  type RefObject,
} from "react";
import {
  editableCell,
  sameCell,
  type Brush,
  type Cell,
  type Piece,
} from "./layout";
import { WORLD_COLUMNS, WORLD_ROWS } from "./world";

type Point = { clientX: number; clientY: number };
type Origin = { piece: Piece } | { kind: Brush } | { corner: Cell };
type Drag = { pointerId: number; start: Point; origin?: Origin };
type Preview = { origin: Origin; cell: Cell };

export function useBoardPointer({
  board,
  enabled,
  pick,
  selecting,
  selectRect,
  apply,
  move,
  place,
  focus,
  context,
}: {
  board: RefObject<HTMLDivElement | null>;
  enabled: boolean;
  pick: (cell: Cell) => Piece | undefined;
  selecting: boolean;
  selectRect: (start: Cell, end: Cell) => void;
  apply: (cell: Cell) => void;
  move: (piece: Piece, cell: Cell) => void;
  place: (kind: Piece["kind"], cell: Cell) => void;
  focus: () => void;
  context: (cell: Cell, point: Point) => void;
}) {
  const drag = useRef<Drag | null>(null);
  const [preview, setPreview] = useState<Preview>();
  const suppressClick = useRef(false);
  const hold = useRef<number | undefined>(undefined);

  function cellAt({ clientX, clientY }: Point): Cell {
    const rect = board.current!.getBoundingClientRect();
    return {
      x: Math.floor(((clientX - rect.left) * WORLD_COLUMNS) / rect.width),
      y: Math.floor(((clientY - rect.top) * WORLD_ROWS) / rect.height),
    };
  }

  function cancel() {
    window.clearTimeout(hold.current);
    hold.current = undefined;
    drag.current = null;
    setPreview(undefined);
  }
  function escape() {
    if (!drag.current) return false;
    suppressClick.current = true;
    cancel();
    return true;
  }
  useEffect(() => {
    if (!enabled) cancel();
    return () => window.clearTimeout(hold.current);
  }, [enabled]);

  function begin(event: PointerEvent<HTMLElement>, origin?: Origin) {
    if (!event.isPrimary || event.button !== 0) return;
    suppressClick.current = false;
    const start = { clientX: event.clientX, clientY: event.clientY };
    const pointerId = event.pointerId;
    if (!origin) {
      const cell = cellAt(start);
      if (!editableCell(cell)) return;
      const piece = pick(cell);
      if (
        piece &&
        (event.pointerType === "touch" || event.pointerType === "pen")
      ) {
        hold.current = window.setTimeout(() => {
          escape();
          context(cell, start);
        }, 500);
      }
      if (selecting) {
        origin = piece ? { piece } : { corner: cell };
        if (event.pointerType === "mouse") event.preventDefault();
        focus();
      } else if (hold.current === undefined) return;
    }
    drag.current = { pointerId, start, origin };
    event.currentTarget.setPointerCapture(pointerId);
  }

  function isDrag(start: Point, point: Point) {
    return (
      Math.hypot(
        point.clientX - start.clientX,
        point.clientY - start.clientY,
      ) >= 6
    );
  }

  function onPointerMove(event: PointerEvent<HTMLElement>) {
    const gesture = drag.current;
    if (!gesture || gesture.pointerId !== event.pointerId) return;
    const { origin, start } = gesture;
    if (!suppressClick.current && !isDrag(start, event)) return;
    window.clearTimeout(hold.current);
    if (!origin) return;
    suppressClick.current = true;
    const cell = cellAt(event);
    if (!editableCell(cell)) setPreview(undefined);
    else if (!preview || !sameCell(preview.cell, cell))
      setPreview({ origin, cell });
  }

  function onPointerUp(event: PointerEvent<HTMLElement>) {
    const gesture = drag.current;
    if (!gesture || gesture.pointerId !== event.pointerId) return;
    const { origin, start } = gesture;
    cancel();
    if (!enabled || !origin) return;
    if (!suppressClick.current && !isDrag(start, event)) return;
    suppressClick.current = true;
    const cell = cellAt(event);
    if (!editableCell(cell)) return;
    if ("corner" in origin) {
      selectRect(origin.corner, cell);
    } else if ("piece" in origin) {
      if (sameCell(origin.piece, cell)) return;
      move(origin.piece, cell);
    } else {
      place(origin.kind, cell);
    }
    focus();
  }

  const handlers = {
    onPointerUp,
    onPointerMove,
    onPointerCancel: cancel,
    onLostPointerCapture: cancel,
  };

  function paletteEvents(brush: Brush, choose: () => void) {
    return {
      ...handlers,
      onPointerDown: (event: PointerEvent<HTMLButtonElement>) =>
        begin(event, { kind: brush }),
      onKeyDown: (event: React.KeyboardEvent) => {
        if (event.key === "Escape" && escape()) event.stopPropagation();
      },
      onClick: (event: MouseEvent) => {
        if (!suppressClick.current || event.detail === 0) choose();
      },
    };
  }
  return {
    preview,
    escape,
    paletteEvents,
    events: {
      ...handlers,
      onPointerDown: (event: PointerEvent<HTMLDivElement>) => begin(event),
      // A long touch may synthesize a mouse press after the menu has
      // received focus. Keep that press from dismissing it on release.
      onMouseDown: (event: MouseEvent<HTMLDivElement>) => {
        if (suppressClick.current) event.preventDefault();
      },
      onContextMenu: (event: MouseEvent<HTMLDivElement>) => {
        event.preventDefault();
        const cell = cellAt(event);
        if (!pick(cell)) return;
        escape();
        context(cell, event);
      },
      onClick: (event: MouseEvent<HTMLDivElement>) => {
        if (suppressClick.current) return;
        const cell = cellAt(event);
        if (!editableCell(cell)) return;
        if (enabled) {
          apply(cell);
          focus();
        } else context(cell, event);
      },
    },
  };
}
