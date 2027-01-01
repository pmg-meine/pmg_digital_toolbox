import { expect, it, vi } from "vitest";
import { piecesInPaintOrder, type Layout } from "./layout";
import { paintTextures } from "./renderer";
import type { Textures } from "./textures";

it("paints imported images behind the vector overlay at native size", () => {
  const drawing = {
    clearRect: vi.fn(),
    drawImage: vi.fn(),
    save: vi.fn(),
    restore: vi.fn(),
    rotate: vi.fn(),
    translate: vi.fn(),
  };
  const textures = {
    boden: "ground",
    nachricht: "display",
    marke: "marker",
    rover: "rover",
    gesteinRot: "rock",
    huegel: "hill",
  } as unknown as Textures;
  const layout: Layout = {
    rover: { x: 1, y: 2, rotation: 90 },
    message: "",
    actors: [
      { kind: "marker", x: 1, y: 2 },
      { kind: "hill", x: 1, y: 2, slope: 45 },
      { kind: "rock", x: 1, y: 2, color: "rot", water: 3 },
    ],
  };
  const paint = (frame: Layout) =>
    paintTextures(
      drawing as unknown as CanvasRenderingContext2D,
      piecesInPaintOrder(frame),
      textures,
    );
  paint(layout);
  expect(drawing.clearRect).toHaveBeenCalledWith(0, 0, 800, 600);
  expect(drawing.rotate).toHaveBeenCalledWith(Math.PI / 2);
  expect(drawing.translate).toHaveBeenCalledWith(75, 125);
  expect(drawing.drawImage).toHaveBeenCalledTimes(16 * 12 + 5);
  expect(drawing.drawImage.mock.calls.slice(-5)).toEqual([
    ["hill", 50, 100],
    ["rock", 50, 100],
    ["marker", 50, 100],
    ["rover", -25, -25],
    ["display", 125, 0],
  ]);
  drawing.drawImage.mockClear();
  paint({ ...layout, rover: null });
  expect(drawing.drawImage).toHaveBeenCalledTimes(16 * 12 + 4);
});
