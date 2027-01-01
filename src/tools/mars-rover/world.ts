/** A route-independent model of the tiled Planetenszenario world. */
export const WORLD_COLUMNS = 16;
export const WORLD_ROWS = 12;
export const CELL_SIZE = 50;

export type Direction = "vorne" | "links" | "rechts";
export type Actor =
  | { kind: "hill"; x: number; y: number; slope: number }
  | { kind: "rock"; x: number; y: number; water: number; color: "rot" | "blau" }
  | { kind: "marker"; x: number; y: number };

export interface WorldSnapshot {
  rover: { x: number; y: number; rotation: number };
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
  if (
    !Number.isInteger(x) ||
    !Number.isInteger(y) ||
    x < 0 ||
    x >= WORLD_COLUMNS ||
    y < 0 ||
    y >= WORLD_ROWS
  ) {
    throw new RangeError("Position außerhalb der Welt");
  }
}

function normalizeRotation(rotation: number): number {
  if (!Number.isInteger(rotation)) {
    throw new RangeError("Drehwinkel müssen ganzzahlig sein");
  }
  return ((rotation % 360) + 360) % 360;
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

  get position() {
    return { ...this.state.rover };
  }

  get message() {
    return this.state.message;
  }

  showMessage(text: string) {
    this.state.message = text;
  }

  setRotation(rotation: number): void {
    this.state.rover.rotation = normalizeRotation(rotation);
  }

  drehe(direction: string): void {
    if (direction === "rechts")
      this.setRotation(this.state.rover.rotation + 90);
    else if (direction === "links")
      this.setRotation(this.state.rover.rotation - 90);
    else this.state.message = "Befehl nicht korrekt!";
  }

  private offset(direction: Direction): [number, number] {
    const relative =
      direction === "rechts" ? 90 : direction === "links" ? -90 : 0;
    switch (normalizeRotation(this.state.rover.rotation + relative)) {
      case 0:
        return [1, 0];
      case 90:
        return [0, 1];
      case 180:
        return [-1, 0];
      case 270:
        return [0, -1];
      default: {
        const angle = (this.state.rover.rotation * Math.PI) / 180;
        return [Math.round(Math.cos(angle)), Math.round(Math.sin(angle))];
      }
    }
  }

  huegelVorhanden(direction: string): boolean {
    if (
      direction !== "vorne" &&
      direction !== "links" &&
      direction !== "rechts"
    ) {
      this.state.message = "Befehl nicht korrekt!";
      return false;
    }
    if (this.state.rover.rotation % 90 !== 0) return false;
    const [dx, dy] = this.offset(direction);
    const { x, y } = this.state.rover;
    // Greenfoot's getOneObjectAtOffset returns one actor, not all overlapping actors.
    const hill = this.state.actors.find(
      (actor) =>
        actor.kind === "hill" && actor.x === x + dx && actor.y === y + dy,
    );
    return hill?.kind === "hill" && hill.slope > 30;
  }

  isAtEdge(): boolean {
    const { x, y } = this.state.rover;
    return (
      x === 0 || x === WORLD_COLUMNS - 1 || y === 0 || y === WORLD_ROWS - 1
    );
  }

  // The caller schedules delays differently for each of the template's
  // three branches. A move can also be clamped by Greenfoot at the edge.
  fahre(): "hill" | "top" | "move" {
    if (this.huegelVorhanden("vorne")) {
      this.state.message = "Zu steil!";
      return "hill";
    }
    const { x, y, rotation } = this.state.rover;
    if (rotation === 270 && y === 1) {
      this.state.message = "Ich kann mich nicht bewegen";
      return "top";
    }
    const [dx, dy] = this.offset("vorne");
    this.state.rover.x = Math.min(WORLD_COLUMNS - 1, Math.max(0, x + dx));
    this.state.rover.y = Math.min(WORLD_ROWS - 1, Math.max(0, y + dy));
    if (x === this.state.rover.x && y === this.state.rover.y) {
      this.state.message = "Ich kann mich nicht bewegen";
    }
    return "move";
  }

  private actorIndex(kind: Actor["kind"]): number {
    const { x, y } = this.state.rover;
    return this.state.actors.findIndex(
      (actor) => actor.kind === kind && actor.x === x && actor.y === y,
    );
  }

  markeVorhanden(): boolean {
    return this.actorIndex("marker") !== -1;
  }

  setzeMarke(): void {
    const { x, y } = this.state.rover;
    if (this.state.actors.length >= 2048)
      throw new Error("Zu viele Objekte in der Welt.");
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
    this.describeRock();
    this.removeRock();
  }

  describeRock(): void {
    const index = this.actorIndex("rock");
    if (index === -1) {
      this.state.message = "Hier ist kein Gestein";
      return;
    }
    const rock = this.state.actors[index];
    if (rock.kind !== "rock") return;
    this.state.message = `Gestein untersucht! Wassergehalt ist ${rock.water}%.`;
  }

  removeRock(): void {
    const index = this.actorIndex("rock");
    if (index >= 0) this.state.actors.splice(index, 1);
  }
}
