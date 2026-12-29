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
  select: "Auswahl",
  rover: "Rover",
  hill: "Hügel",
  rock: "Gestein",
  marker: "Marke",
  remove: "Entfernen",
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

export function removePiece(layout: Layout, id: PieceId): Layout {
  if (id === "rover") return { ...layout, rover: null, message: "" };
  return {
    ...layout,
    actors: layout.actors.filter((_, index) => index !== id),
  };
}

export function movePiece(layout: Layout, id: PieceId, cell: Cell): Layout {
  if (!editableCell(cell)) return layout;
  if (id === "rover") {
    if (!layout.rover) return layout;
    return { ...layout, rover: { ...layout.rover, x: cell.x, y: cell.y } };
  }
  const actor = layout.actors[id];
  if (
    !actor ||
    layout.actors.some(
      (other) => other.kind === actor.kind && sameCell(other, cell),
    )
  )
    return layout;
  const actors = layout.actors.slice();
  actors[id] = { ...actor, x: cell.x, y: cell.y };
  return { ...layout, actors };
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
    if (!sameCell(rover, cell)) return movePiece(layout, "rover", cell);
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

// Copy the original properties (including rock composition) without copying its editor id.
export function duplicatePiece(
  layout: Layout,
  id: PieceId,
  cell: Cell,
): Layout {
  if (id === "rover" || !editableCell(cell)) return layout;
  const actor = layout.actors[id];
  if (
    !actor ||
    layout.actors.some(
      (other) => other.kind === actor.kind && sameCell(other, cell),
    )
  )
    return layout;
  return {
    ...layout,
    actors: [...layout.actors, { ...actor, x: cell.x, y: cell.y }],
  };
}
