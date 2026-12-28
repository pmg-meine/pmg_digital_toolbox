import { describe, expect, it } from "vitest";
import { RoverWorld, type WorldSnapshot } from "./world";

function layout(): WorldSnapshot {
  return {
    rover: { x: 2, y: 1, rotation: 0 },
    actors: [],
    message: "Ich bin bereit",
  };
}

describe("RoverWorld", () => {
  it("moves in cardinal directions and protects the top row and boundaries", () => {
    const world = new RoverWorld(layout());
    world.drehe("links");
    world.fahre();
    expect(world.snapshot().rover).toEqual({ x: 2, y: 1, rotation: 270 });
    expect(world.snapshot().message).toBe("Ich kann mich nicht bewegen");
    world.drehe("links");
    world.fahre();
    world.fahre();
    expect(world.isAtEdge()).toBe(true);
    world.fahre();
    expect(world.snapshot().rover.x).toBe(0);
  });

  it("checks relative directions and only steep hills block movement", () => {
    const initial = layout();
    initial.actors.push(
      { kind: "hill", x: 3, y: 1, slope: 30 },
      { kind: "hill", x: 2, y: 2, slope: 31 },
    );
    const world = new RoverWorld(initial);
    expect(world.huegelVorhanden("vorne")).toBe(false);
    expect(world.huegelVorhanden("rechts")).toBe(true);
    world.drehe("rechts");
    world.fahre();
    expect(world.snapshot().rover.y).toBe(1);
    expect(world.snapshot().message).toBe("Zu steil!");
  });

  it("handles overlapping objects one at a time and resets an independent layout", () => {
    const initial = layout();
    initial.actors.push({ kind: "rock", x: 2, y: 1, water: 12, color: "blau" });
    const world = new RoverWorld(initial);
    initial.actors.length = 0;
    world.setzeMarke();
    world.setzeMarke();
    world.entferneMarke();
    expect(world.markeVorhanden()).toBe(true);
    world.analysiereGestein();
    expect(world.snapshot().message).toBe(
      "Gestein untersucht! Wassergehalt ist 12%.",
    );
    expect(world.gesteinVorhanden()).toBe(false);
    const snapshot = world.snapshot();
    snapshot.actors.length = 0;
    expect(world.markeVorhanden()).toBe(true);
    world.reset();
    expect(world.snapshot().actors).toHaveLength(1);
    expect(world.gesteinVorhanden()).toBe(true);
  });

  it("normalizes initial placement and rejects invalid positions and rotations", () => {
    const initial = layout();
    initial.rover.y = 0;
    const world = new RoverWorld(initial);
    expect(world.snapshot().rover.y).toBe(1);
    world.setRotation(-315);
    world.fahre();
    expect(world.position).toEqual({ x: 3, y: 2, rotation: 45 });
    expect(() => world.setRotation(0.5)).toThrow();
    initial.rover.x = 16;
    expect(() => new RoverWorld(initial)).toThrow();
  });
});
