import type { Rotation, WorldSnapshot } from "./world";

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
  message: "",
};

export const palette = {
  rover: "Rover",
  hill: "Hügel",
  rock: "Gestein",
  marker: "Marke",
  remove: "Entfernen",
};
export type Brush = keyof typeof palette;

export function editCell(
  layout: WorldSnapshot,
  brush: Brush,
  x: number,
  y: number,
): WorldSnapshot {
  if (y === 0) return layout;
  if (brush === "rover") {
    const rover = layout.rover;
    const rotate = rover.x === x && rover.y === y;
    const rotation = rotate
      ? (((rover.rotation + 90) % 360) as Rotation)
      : rover.rotation;
    return { ...layout, rover: { x, y, rotation } };
  }

  const actors = [...layout.actors];
  const index = actors
    .map((actor) => actor.x === x && actor.y === y)
    .lastIndexOf(true);
  if (brush === "remove") {
    if (index >= 0) actors.splice(index, 1);
  } else if (
    !actors.some(
      (actor) => actor.kind === brush && actor.x === x && actor.y === y,
    )
  ) {
    if (brush === "hill") actors.push({ kind: brush, x, y, slope: 45 });
    if (brush === "rock")
      actors.push({ kind: brush, x, y, color: "blau", water: 12 });
    if (brush === "marker") actors.push({ kind: brush, x, y });
  }
  return { ...layout, actors };
}
