import { describe, expect, it, vi } from "vitest";
import { renderWorld } from "./renderer";
import type { WorldSnapshot } from "./world";

function context() {
  return {
    save: vi.fn(), restore: vi.fn(), clearRect: vi.fn(), fillRect: vi.fn(),
    beginPath: vi.fn(), moveTo: vi.fn(), lineTo: vi.fn(), stroke: vi.fn(),
    translate: vi.fn(), rotate: vi.fn(), strokeRect: vi.fn(), closePath: vi.fn(),
    fill: vi.fn(), arc: vi.fn(), fillText: vi.fn(),
  };
}

describe("renderWorld", () => {
  it("draws the complete logical world and positions actors and the rotated rover", () => {
    const drawing = context();
    const snapshot: WorldSnapshot = {
      rover: { x: 2, y: 3, rotation: 90 },
      actors: [{ kind: "rock", x: 4, y: 5, water: 10, color: "blau" }, { kind: "marker", x: 4, y: 5 }],
      message: "Bereit",
    };
    renderWorld(drawing as unknown as CanvasRenderingContext2D, snapshot);
    expect(drawing.clearRect).toHaveBeenCalledWith(0, 0, 800, 600);
    expect(drawing.translate).toHaveBeenCalledWith(200, 250);
    expect(drawing.translate).toHaveBeenCalledWith(125, 175);
    expect(drawing.rotate).toHaveBeenCalledWith(Math.PI / 2);
    expect(drawing.strokeRect).toHaveBeenCalled();
    expect(drawing.arc).toHaveBeenCalled();
    expect(drawing.fillText).toHaveBeenCalledWith("Bereit", 10, 25, 780);
    expect(drawing.save).toHaveBeenCalledTimes(drawing.restore.mock.calls.length);
  });
});
