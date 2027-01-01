import { Mission } from "./mission";
import type {
  Request,
  Reply,
} from "../../../../../src/tools/mars-rover/java/protocol";

let mission: Mission;

async function handle(request: Request): Promise<Reply> {
  const compiling = typeof request === "object" && "source" in request;
  try {
    if (compiling) {
      mission = new Mission(request.layout);
      await mission.prepare(request.source);
      return { kind: "compiled" };
    }
    if (request === "inspect")
      return { kind: "inspection", stop: mission.inspect("pause") };
    const options = request === "advance" ? undefined : request;
    return {
      kind: "frame",
      step: mission.advance(options?.command, options?.breakpoints),
    };
  } catch (error) {
    const reason =
      error instanceof RangeError
        ? "Programm zu stark verschachtelt."
        : error instanceof Error
          ? error.message
          : "Unbekannter Fehler.";
    if (!compiling) mission.inspect("error");
    return {
      kind: "error",
      step: compiling ? undefined : mission.snapshot(0),
      message:
        (compiling ? "Kompilierfehler" : "Laufzeitfehler") + " · " + reason,
    };
  }
}

self.onmessage = async (event: MessageEvent<Request>) => {
  self.postMessage(await handle(event.data));
};
