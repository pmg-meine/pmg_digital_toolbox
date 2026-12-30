import {
  WORLD_COLUMNS,
  WORLD_ROWS,
  type Actor,
  type WorldSnapshot,
} from "./world";

// An incomplete start layout stays in the editor. The runtime always has a rover.
export type Layout =
  WorldSnapshot | (Omit<WorldSnapshot, "rover"> & { rover: null });
export type Cell = { x: number; y: number };
export type PieceId = "rover" | number;
export type Piece = { id: PieceId } & (
  Actor | (WorldSnapshot["rover"] & { kind: "rover" })
);

export const sampleLayout: WorldSnapshot = {
  rover: { x: 3, y: 6, rotation: 0 },
  actors: [
    { kind: "hill", x: 8, y: 6, slope: 45 },
    { kind: "hill", x: 8, y: 5, slope: 45 },
    { kind: "hill", x: 9, y: 5, slope: 45 },
    { kind: "rock", x: 6, y: 6, color: "blau", water: 12 },
    { kind: "rock", x: 12, y: 3, color: "rot", water: 5 },
    { kind: "marker", x: 11, y: 8 },
  ],
  message: "Ich bin bereit",
};

export const palette = {
  rover: "Rover",
  hill: "Hügel",
  rock: "Gestein",
  marker: "Marke",
};
export type Brush = keyof typeof palette;

const layer = { hill: 0, rock: 1, marker: 2, rover: 3 };

// The actor index identifies a placement independently of its position.
// Deletion clears the selection before indices can be reused.
export function piecesInPaintOrder(layout: Layout): Piece[] {
  const pieces: Piece[] = layout.actors.map((actor, id) => ({ ...actor, id }));
  pieces.sort((a, b) => layer[a.kind] - layer[b.kind]);
  if (layout.rover)
    pieces.push({ ...layout.rover, kind: "rover", id: "rover" });
  return pieces;
}

export function sameCell(a: Cell, b: Cell) {
  return a.x === b.x && a.y === b.y;
}

export function editableCell({ x, y }: Cell) {
  return (
    Number.isInteger(x) &&
    Number.isInteger(y) &&
    x >= 0 &&
    x < WORLD_COLUMNS &&
    y >= 1 &&
    y < WORLD_ROWS
  );
}

export function selectionRect(start: Cell, end: Cell) {
  return {
    x: Math.min(start.x, end.x),
    y: Math.min(start.y, end.y),
    width: Math.abs(start.x - end.x) + 1,
    height: Math.abs(start.y - end.y) + 1,
  };
}

export function piecesInRect(pieces: Piece[], start: Cell, end: Cell) {
  const { x, y, width, height } = selectionRect(start, end);
  return pieces.filter(
    (piece) =>
      piece.x >= x &&
      piece.x < x + width &&
      piece.y >= y &&
      piece.y < y + height,
  );
}

export function removePieces(layout: Layout, ids: PieceId[]): Layout {
  const selected = new Set(ids);
  return {
    ...layout,
    ...(selected.has("rover") ? { rover: null, message: "" } : {}),
    actors: layout.actors.filter((_, index) => !selected.has(index)),
  };
}

// Validate the whole translation before committing it. A moving group can
// occupy its own vacated cells, but a copy must also avoid the originals.
export function translatePieces(
  layout: Layout,
  ids: PieceId[],
  from: Cell,
  to: Cell,
  action: "move" | "copy",
): Layout {
  const selected = new Set(ids);
  const copy = action === "copy";
  if (selected.has("rover") && (copy || !layout.rover)) return layout;

  function translate<T extends Cell>(piece: T) {
    return { ...piece, x: piece.x + to.x - from.x, y: piece.y + to.y - from.y };
  }

  let rover = layout.rover;
  if (rover && selected.has("rover")) {
    rover = translate(rover);
    if (!editableCell(rover)) return layout;
  }
  const actors = layout.actors.slice();
  for (const id of selected) {
    if (id === "rover") continue;
    const original = layout.actors[id];
    if (!original) return layout;
    const target = translate(original);
    const blocked = layout.actors.some(
      (other, index) =>
        (copy || !selected.has(index)) &&
        other.kind === target.kind &&
        sameCell(other, target),
    );
    if (!editableCell(target) || blocked) return layout;
    if (copy) actors.push(target);
    else actors[id] = target;
  }
  return { ...layout, rover, actors };
}

export function placePiece(
  layout: Layout,
  kind: Piece["kind"],
  cell: Cell,
): Layout {
  if (!editableCell(cell)) return layout;
  const { x, y } = cell;
  if (kind === "rover") {
    const rover = layout.rover;
    if (!rover)
      return {
        ...layout,
        rover: { x, y, rotation: 0 },
        message: "Ich bin bereit",
      };
    if (!sameCell(rover, cell)) return { ...layout, rover: { ...rover, x, y } };
    return {
      ...layout,
      rover: { ...rover, rotation: (rover.rotation + 90) % 360 },
    };
  }
  if (
    layout.actors.some((actor) => actor.kind === kind && sameCell(actor, cell))
  )
    return layout;
  const actors = layout.actors.slice();
  if (kind === "hill") actors.push({ kind, x, y, slope: 45 });
  if (kind === "rock") actors.push({ kind, x, y, color: "blau", water: 12 });
  if (kind === "marker") actors.push({ kind, x, y });
  return { ...layout, actors };
}
