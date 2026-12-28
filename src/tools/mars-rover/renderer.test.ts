import { describe, expect, it, vi } from "vitest";
import { renderWorld } from "./renderer";
import type { WorldSnapshot } from "./world";

function context() {
  return {
    save: vi.fn(),
    restore: vi.fn(),
    clearRect: vi.fn(),
    fillRect: vi.fn(),
    beginPath: vi.fn(),
    moveTo: vi.fn(),
    lineTo: vi.fn(),
    stroke: vi.fn(),
    translate: vi.fn(),
    rotate: vi.fn(),
    strokeRect: vi.fn(),
    closePath: vi.fn(),
    fill: vi.fn(),
    arc: vi.fn(),
    fillText: vi.fn(),
  };
}

describe("renderWorld", () => {
  it("draws the complete logical world and positions actors and the rotated rover", () => {
    const drawing = context();
    const snapshot: WorldSnapshot = {
      rover: { x: 2, y: 3, rotation: 90 },
      actors: [
        { kind: "rock", x: 4, y: 5, water: 10, color: "blau" },
        { kind: "marker", x: 4, y: 5 },
      ],
      message: "Bereit",
    };
    renderWorld(drawing as unknown as CanvasRenderingContext2D, snapshot);
    expect(drawing.clearRect).toHaveBeenCalledWith(0, 0, 800, 600);
    expect(drawing.translate).toHaveBeenCalledWith(200, 250);
    expect(drawing.translate).toHaveBeenCalledWith(125, 175);
    expect(drawing.rotate).toHaveBeenCalledWith(Math.PI / 2);
    expect(drawing.strokeRect).toHaveBeenCalled();
    expect(drawing.arc).toHaveBeenCalled();
    expect(drawing.fillText).toHaveBeenCalledWith("Bereit", 135, 25, 480);
    expect(drawing.save).toHaveBeenCalledTimes(
      drawing.restore.mock.calls.length,
    );
  });
});

it("paints imported original images back to front at native size", () => {
  const drawing = { ...context(), drawImage: vi.fn() };
  const textures = {
    boden: "ground",
    nachricht: "display",
    marke: "marker",
    rover: "rover",
    gesteinRot: "rock",
    huegel: "hill",
  };
  renderWorld(
    drawing as unknown as CanvasRenderingContext2D,
    {
      rover: { x: 1, y: 2, rotation: 0 },
      message: "",
      actors: [
        { kind: "marker", x: 1, y: 2 },
        { kind: "hill", x: 1, y: 2, slope: 45 },
        { kind: "rock", x: 1, y: 2, color: "rot", water: 3 },
      ],
    },
    textures as unknown as import("./textures").Textures,
  );
  expect(drawing.drawImage).toHaveBeenCalledTimes(16 * 12 + 5);
  expect(drawing.drawImage.mock.calls.slice(-5)).toEqual([
    ["hill", 50, 100],
    ["rock", 50, 100],
    ["marker", 50, 100],
    ["rover", -25, -25],
    ["display", 125, 0],
  ]);
});
