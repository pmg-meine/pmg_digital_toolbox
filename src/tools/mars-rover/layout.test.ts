import { describe, expect, it } from "vitest";
import {
  duplicatePiece,
  movePiece,
  piecesInPaintOrder,
  placePiece,
  removePiece,
  sampleLayout,
} from "./layout";

describe("starting layout", () => {
  it("moves each type without changing its properties or the original world", () => {
    for (const piece of piecesInPaintOrder(sampleLayout)) {
      const destination = { x: 15, y: 11 };
      const next = movePiece(sampleLayout, piece.id, destination);
      const moved = piecesInPaintOrder(next).find(
        (item) => item.id === piece.id,
      );
      expect(moved).toEqual({ ...piece, ...destination });
      expect(piecesInPaintOrder(sampleLayout)).toContainEqual(piece);
      expect(
        piecesInPaintOrder(removePiece(next, piece.id)),
      ).not.toContainEqual(moved);
    }
  });

  it("retains a single rover and its heading until deleted", () => {
    const turned = placePiece(sampleLayout, "rover", { x: 3, y: 6 });
    const moved = movePiece(turned, "rover", { x: 6, y: 6 });
    expect(moved.rover).toEqual({ x: 6, y: 6, rotation: 90 });
    const without = removePiece(moved, "rover");
    expect(without.rover).toBeNull();
    expect(without.actors).toEqual(sampleLayout.actors);
    expect(placePiece(without, "rover", { x: 9, y: 2 }).rover).toEqual({
      x: 9,
      y: 2,
      rotation: 0,
    });
  });

  it("allows stacks of different kinds, blocks duplicate placements, and orders them for picking", () => {
    const cell = { x: 3, y: 6 };
    const marked = placePiece(sampleLayout, "marker", cell);
    const withHill = movePiece(marked, 0, cell);
    const withRock = movePiece(withHill, 3, cell);
    expect(
      piecesInPaintOrder(withRock)
        .filter((p) => p.x === 3 && p.y === 6)
        .map((p) => p.kind),
    ).toEqual(["hill", "rock", "marker", "rover"]);
    expect(movePiece(withRock, 1, cell)).toBe(withRock);
    expect(placePiece(withRock, "hill", cell)).toBe(withRock);
  });

  it.each([
    [3, 0],
    [-1, 4],
    [16, 5],
    [2, 12],
    [1.5, 1],
  ])("rejects edits at (%i,%i)", (x, y) => {
    expect(movePiece(sampleLayout, 0, { x, y })).toBe(sampleLayout);
    expect(placePiece(sampleLayout, "rover", { x, y })).toBe(sampleLayout);
  });
});

it("copies the red rock's composition without changing or overlapping the original", () => {
  const next = duplicatePiece(sampleLayout, 4, { x: 11, y: 7 });
  expect(next.actors.at(-1)).toEqual({
    kind: "rock",
    x: 11,
    y: 7,
    color: "rot",
    water: 5,
  });
  expect(next.actors.length).toBe(sampleLayout.actors.length + 1);
  expect(duplicatePiece(next, 4, { x: 11, y: 7 })).toBe(next);
  expect(duplicatePiece(next, "rover", { x: 1, y: 2 })).toBe(next);
});
