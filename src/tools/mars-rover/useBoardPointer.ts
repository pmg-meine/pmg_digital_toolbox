import {
  useEffect,
  useRef,
  useState,
  type MouseEvent,
  type PointerEvent,
} from "react";
import {
  editableCell,
  sameCell,
  type Cell,
  type Piece,
  type PieceId,
} from "./layout";
import { WORLD_COLUMNS, WORLD_ROWS } from "./world";

function cellAt(event: MouseEvent<HTMLDivElement>): Cell {
  const rect = event.currentTarget.getBoundingClientRect();
  return {
    x: Math.floor(((event.clientX - rect.left) * WORLD_COLUMNS) / rect.width),
    y: Math.floor(((event.clientY - rect.top) * WORLD_ROWS) / rect.height),
  };
}

type Drag = { pointerId: number; piece: Piece };
type Preview = { id: PieceId; cell: Cell };

export function useBoardPointer({
  enabled,
  pick,
  apply,
  move,
  focus,
}: {
  enabled: boolean;
  pick: (cell: Cell) => Piece | undefined;
  apply: (cell: Cell) => void;
  move: (piece: Piece, cell: Cell) => void;
  focus: () => void;
}) {
  const drag = useRef<Drag | null>(null);
  const [preview, setPreview] = useState<Preview>();
  // A browser can dispatch click after a captured pointerup. A completed
  // drag must not also select or edit the destination.
  const suppressClick = useRef(false);

  function cancel() {
    drag.current = null;
    setPreview(undefined);
  }
  useEffect(() => {
    if (!enabled) cancel();
  }, [enabled]);

  function onPointerDown(event: PointerEvent<HTMLDivElement>) {
    if (!enabled || !event.isPrimary || event.button !== 0) return;
    suppressClick.current = false;
    const piece = pick(cellAt(event));
    if (!piece) return;
    // Keep keyboard focus on the grid and avoid a native text drag.
    if (event.pointerType === "mouse") event.preventDefault();
    focus();
    drag.current = { pointerId: event.pointerId, piece };
    event.currentTarget.setPointerCapture(event.pointerId);
  }

  function onPointerMove(event: PointerEvent<HTMLDivElement>) {
    const gesture = drag.current;
    if (!gesture || gesture.pointerId !== event.pointerId) return;
    const cell = cellAt(event);
    if (!sameCell(gesture.piece, cell)) suppressClick.current = true;
    if (!suppressClick.current) return;
    if (!editableCell(cell)) setPreview(undefined);
    else if (!preview || !sameCell(preview.cell, cell))
      setPreview({ id: gesture.piece.id, cell });
  }

  function onPointerUp(event: PointerEvent<HTMLDivElement>) {
    const gesture = drag.current;
    if (!gesture || gesture.pointerId !== event.pointerId) return;
    const cell = cellAt(event);
    cancel();
    if (!sameCell(gesture.piece, cell)) {
      suppressClick.current = true;
      move(gesture.piece, cell);
      focus();
    }
  }

  function onClick(event: MouseEvent<HTMLDivElement>) {
    if (!enabled || suppressClick.current) return;
    const cell = cellAt(event);
    if (!editableCell(cell)) return;
    apply(cell);
    focus();
  }

  function escape() {
    if (!drag.current) return false;
    suppressClick.current = true;
    cancel();
    return true;
  }

  return {
    preview,
    escape,
    events: {
      onPointerDown,
      onPointerMove,
      onPointerUp,
      onPointerCancel: cancel,
      onLostPointerCapture: cancel,
      onClick,
    },
  };
}
