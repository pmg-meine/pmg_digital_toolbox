import { describe, expect, it } from "vitest";
import {
  translatePieces,
  piecesInPaintOrder,
  placePiece,
  removePieces,
  sampleLayout,
} from "./layout";

describe("starting layout", () => {
  it("moves each type without changing its properties or the original world", () => {
    for (const piece of piecesInPaintOrder(sampleLayout)) {
      const destination = { x: 15, y: 11 };
      const next = translatePieces(
        sampleLayout,
        [piece.id],
        piece,
        destination,
        "move",
      );
      const moved = piecesInPaintOrder(next).find(
        (item) => item.id === piece.id,
      );
      expect(moved).toEqual({ ...piece, ...destination });
      expect(piecesInPaintOrder(sampleLayout)).toContainEqual(piece);
      expect(
        piecesInPaintOrder(removePieces(next, [piece.id])),
      ).not.toContainEqual(moved);
    }
  });

  it("retains a single rover and its heading until deleted", () => {
    const turned = placePiece(sampleLayout, "rover", { x: 3, y: 6 });
    const moved = translatePieces(
      turned,
      ["rover"],
      sampleLayout.rover,
      { x: 6, y: 6 },
      "move",
    );
    expect(moved.rover).toEqual({ x: 6, y: 6, rotation: 90 });
    const without = removePieces(moved, ["rover"]);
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
    const withHill = translatePieces(
      marked,
      [0],
      sampleLayout.actors[0],
      cell,
      "move",
    );
    const withRock = translatePieces(
      withHill,
      [3],
      sampleLayout.actors[3],
      cell,
      "move",
    );
    expect(
      piecesInPaintOrder(withRock)
        .filter((p) => p.x === 3 && p.y === 6)
        .map((p) => p.kind),
    ).toEqual(["hill", "rock", "marker", "rover"]);
    expect(
      translatePieces(withRock, [1], sampleLayout.actors[1], cell, "move"),
    ).toBe(withRock);
    expect(placePiece(withRock, "hill", cell)).toBe(withRock);
  });

  it.each([
    [3, 0],
    [-1, 4],
    [16, 5],
    [2, 12],
    [1.5, 1],
  ])("rejects edits at (%i,%i)", (x, y) => {
    expect(
      translatePieces(
        sampleLayout,
        [0],
        sampleLayout.actors[0],
        { x, y },
        "move",
      ),
    ).toBe(sampleLayout);
    expect(placePiece(sampleLayout, "rover", { x, y })).toBe(sampleLayout);
  });
});

it("copies the red rock's composition without changing or overlapping the original", () => {
  const next = translatePieces(
    sampleLayout,
    [4],
    sampleLayout.actors[4],
    { x: 11, y: 7 },
    "copy",
  );
  expect(next.actors.at(-1)).toEqual({
    kind: "rock",
    x: 11,
    y: 7,
    color: "rot",
    water: 5,
  });
  expect(next.actors.length).toBe(sampleLayout.actors.length + 1);
  expect(
    translatePieces(next, [4], next.actors[4], { x: 11, y: 7 }, "copy"),
  ).toBe(next);
  expect(
    translatePieces(
      next,
      ["rover"],
      sampleLayout.rover,
      { x: 1, y: 2 },
      "copy",
    ),
  ).toBe(next);
});

it("moves through vacated cells while preserving stacks and orientation", () => {
  const start = sampleLayout.actors[1];
  const stacked = placePiece(sampleLayout, "rover", start);
  const target = { x: 9, y: 5 };
  const ids = [1, 2, "rover"] as const;
  const next = translatePieces(stacked, [...ids], start, target, "move");
  expect(next.actors[1]).toEqual({ ...start, ...target });
  expect(next.actors[2].x).toBe(10);
  expect(next.rover).toEqual({ ...target, rotation: 0 });
  expect(removePieces(next, [...ids]).actors).toEqual(
    sampleLayout.actors.filter((_, id) => id !== 1 && id !== 2),
  );
  expect(translatePieces(stacked, [...ids], start, target, "copy")).toBe(
    stacked,
  );
});

it("rejects the entire move or copy if any destination is invalid", () => {
  const start = sampleLayout.actors[1];
  const layout = placePiece(sampleLayout, "hill", { x: 2, y: 3 });
  for (const action of ["move", "copy"] as const) {
    for (const target of [
      { x: 1, y: 3 },
      { x: 15, y: 11 },
    ]) {
      expect(translatePieces(layout, [1, 2], start, target, action)).toBe(
        layout,
      );
    }
  }
});
