import type { RoverWorld } from "./world";

export const commands = {
  "↶ Links": (world: RoverWorld) => world.drehe("links"),
  Schritt: (world: RoverWorld) => world.fahre(),
  "Rechts ↷": (world: RoverWorld) => world.drehe("rechts"),
  "Marke setzen": (world: RoverWorld) => world.setzeMarke(),
  "Marke entfernen": (world: RoverWorld) => world.entferneMarke(),
  "Gestein analysieren": (world: RoverWorld) => world.analysiereGestein(),
};
export type ManualCommand = keyof typeof commands | "Geradeaus fahren";
