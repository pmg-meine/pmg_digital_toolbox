import type { RoverWorld } from "./world";

export const commands = {
  "fahre();": (world: RoverWorld) => {
    world.fahre();
  },
  'drehe("links");': (world: RoverWorld) => world.drehe("links"),
  'drehe("rechts");': (world: RoverWorld) => world.drehe("rechts"),
  "setzeMarke();": (world: RoverWorld) => world.setzeMarke(),
  "entferneMarke();": (world: RoverWorld) => world.entferneMarke(),
  "analysiereGestein();": (world: RoverWorld) => world.analysiereGestein(),
};
export type ManualCommand = keyof typeof commands | "Geradeaus fahren";

// Evaluate inspections on a snapshot so looking up a value never starts
// manual execution or changes a running program's world or messages.
export const queries = {
  "getX();": (world: RoverWorld) => world.position.x,
  "getY();": (world: RoverWorld) => world.position.y,
  "getRotation();": (world: RoverWorld) => world.position.rotation,
  "isAtEdge();": (world: RoverWorld) => world.isAtEdge(),
  "markeVorhanden();": (world: RoverWorld) => world.markeVorhanden(),
  "gesteinVorhanden();": (world: RoverWorld) => world.gesteinVorhanden(),
  'huegelVorhanden("vorne");': (world: RoverWorld) =>
    world.huegelVorhanden("vorne"),
  'huegelVorhanden("links");': (world: RoverWorld) =>
    world.huegelVorhanden("links"),
  'huegelVorhanden("rechts");': (world: RoverWorld) =>
    world.huegelVorhanden("rechts"),
};
