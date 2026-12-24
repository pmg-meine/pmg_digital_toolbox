/** A route-independent model of the tiled Planetenszenario world. */
export const WORLD_COLUMNS = 16;
export const WORLD_ROWS = 12;
export const CELL_SIZE = 50;

export type Direction = "vorne" | "links" | "rechts";
export type Rotation = 0 | 90 | 180 | 270;
export type Actor =
  | { kind: "hill"; x: number; y: number; slope: number }
  | { kind: "rock"; x: number; y: number; water: number; color: "rot" | "blau" }
  | { kind: "marker"; x: number; y: number };

export interface WorldSnapshot {
  rover: { x: number; y: number; rotation: Rotation };
  actors: Actor[];
  message: string;
}

function copySnapshot(snapshot: WorldSnapshot): WorldSnapshot {
  return {
    rover: { ...snapshot.rover },
    actors: snapshot.actors.map((actor) => ({ ...actor })),
    message: snapshot.message,
  };
}

function checkCell(x: number, y: number): void {
  if (!Number.isInteger(x) || !Number.isInteger(y) || x < 0 || x >= WORLD_COLUMNS || y < 0 || y >= WORLD_ROWS) {
    throw new RangeError("Position außerhalb der Welt");
  }
}

function normalizeRotation(rotation: number): Rotation {
  if (!Number.isInteger(rotation) || rotation % 90 !== 0) {
    throw new RangeError("Nur Drehungen in 90-Grad-Schritten werden unterstützt");
  }
  return (((rotation % 360) + 360) % 360) as Rotation;
}

export class RoverWorld {
  private initial: WorldSnapshot;
  private state: WorldSnapshot;

  constructor(initial: WorldSnapshot) {
    checkCell(initial.rover.x, initial.rover.y);
    initial.actors.forEach((actor) => checkCell(actor.x, actor.y));
    this.initial = copySnapshot(initial);
    this.initial.rover.y = Math.max(1, this.initial.rover.y);
    this.initial.rover.rotation = normalizeRotation(initial.rover.rotation);
    this.state = copySnapshot(this.initial);
  }

  snapshot(): WorldSnapshot {
    return copySnapshot(this.state);
  }

  /** Save a configuration independently from the live simulation. */
  setInitialLayout(layout: WorldSnapshot): void {
    const world = new RoverWorld(layout);
    this.initial = world.snapshot();
    this.reset();
  }

  reset(): void {
    this.state = copySnapshot(this.initial);
  }

  setRotation(rotation: number): void {
    this.state.rover.rotation = normalizeRotation(rotation);
  }

  drehe(direction: string): void {
    if (direction === "rechts") this.setRotation(this.state.rover.rotation + 90);
    else if (direction === "links") this.setRotation(this.state.rover.rotation - 90);
    else this.state.message = "Befehl nicht korrekt!";
  }

  private offset(direction: Direction): [number, number] {
    const relative = direction === "rechts" ? 90 : direction === "links" ? -90 : 0;
    switch (normalizeRotation(this.state.rover.rotation + relative)) {
      case 0: return [1, 0];
      case 90: return [0, 1];
      case 180: return [-1, 0];
      case 270: return [0, -1];
    }
  }

  huegelVorhanden(direction: string): boolean {
    if (direction !== "vorne" && direction !== "links" && direction !== "rechts") {
      this.state.message = "Befehl nicht korrekt!";
      return false;
    }
    const [dx, dy] = this.offset(direction);
    const { x, y } = this.state.rover;
    // Greenfoot's getOneObjectAtOffset returns one actor, not all overlapping actors.
    const hill = this.state.actors.find((actor) => actor.kind === "hill" && actor.x === x + dx && actor.y === y + dy);
    return hill?.kind === "hill" && hill.slope > 30;
  }

  isAtEdge(): boolean {
    const { x, y } = this.state.rover;
    return x === 0 || x === WORLD_COLUMNS - 1 || y === 0 || y === WORLD_ROWS - 1;
  }

  fahre(): void {
    if (this.huegelVorhanden("vorne")) {
      this.state.message = "Zu steil!";
      return;
    }
    const { x, y } = this.state.rover;
    const [dx, dy] = this.offset("vorne");
    const nextX = x + dx;
    const nextY = y + dy;
    if (nextX < 0 || nextX >= WORLD_COLUMNS || nextY < 1 || nextY >= WORLD_ROWS) {
      this.state.message = "Ich kann mich nicht bewegen";
      return;
    }
    this.state.rover.x = nextX;
    this.state.rover.y = nextY;
  }

  private actorIndex(kind: Actor["kind"]): number {
    const { x, y } = this.state.rover;
    return this.state.actors.findIndex((actor) => actor.kind === kind && actor.x === x && actor.y === y);
  }

  markeVorhanden(): boolean {
    return this.actorIndex("marker") !== -1;
  }

  setzeMarke(): void {
    const { x, y } = this.state.rover;
    this.state.actors.push({ kind: "marker", x, y });
  }

  entferneMarke(): void {
    const index = this.actorIndex("marker");
    if (index !== -1) this.state.actors.splice(index, 1);
  }

  gesteinVorhanden(): boolean {
    const found = this.actorIndex("rock") !== -1;
    if (found) this.state.message = "Gestein gefunden!";
    return found;
  }

  analysiereGestein(): void {
    const index = this.actorIndex("rock");
    if (index === -1) {
      this.state.message = "Hier ist kein Gestein";
      return;
    }
    const rock = this.state.actors[index];
    if (rock.kind !== "rock") return;
    this.state.message = `Gestein untersucht! Wassergehalt ist ${rock.water}%.`;
    this.state.actors.splice(index, 1);
  }
}
