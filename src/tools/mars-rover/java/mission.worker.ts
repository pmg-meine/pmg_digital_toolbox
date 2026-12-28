import { Mission, type Step } from "./runtime";
import type { WorldSnapshot } from "../world";

export type Request = { source: string; layout: WorldSnapshot } | "advance";
export type Reply =
  | { kind: "compiled" }
  | { kind: "frame"; step: Step }
  | { kind: "error"; message: string; step?: Step };

let mission: Mission;
function handle(request: Request): Reply {
  if (request === "advance") return { kind: "frame", step: mission.advance() };
  mission = new Mission(request.source, request.layout);
  return { kind: "compiled" };
}

self.onmessage = (event: MessageEvent<Request>) => {
  try {
    self.postMessage(handle(event.data));
  } catch (error) {
    const prefix =
      event.data === "advance" ? "Laufzeitfehler" : "Kompilierfehler";
    const reason =
      error instanceof Error && !(error instanceof RangeError)
        ? error.message
        : "Programm zu stark verschachtelt.";
    self.postMessage({
      kind: "error",
      step: event.data === "advance" ? mission.snapshot(0) : undefined,
      message: prefix + " · " + reason,
    } satisfies Reply);
  }
};
