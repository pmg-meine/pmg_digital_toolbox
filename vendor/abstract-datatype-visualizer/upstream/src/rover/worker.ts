import { Mission } from "./mission";
import type {
  Request,
  Reply,
} from "../../../../../src/tools/mars-rover/java/protocol";

let mission: Mission;

async function handle(request: Request): Promise<Reply> {
  try {
    if (request === "advance")
      return { kind: "frame", step: mission.advance() };
    mission = new Mission(request.layout);
    await mission.prepare(request.source);
    return { kind: "compiled" };
  } catch (error) {
    const running = request === "advance";
    const reason =
      error instanceof RangeError
        ? "Programm zu stark verschachtelt."
        : error instanceof Error
          ? error.message
          : "Unbekannter Fehler.";
    return {
      kind: "error",
      step: running ? mission.snapshot(0) : undefined,
      message:
        (running ? "Laufzeitfehler" : "Kompilierfehler") + " · " + reason,
    };
  }
}

self.onmessage = async (event: MessageEvent<Request>) => {
  self.postMessage(await handle(event.data));
};
