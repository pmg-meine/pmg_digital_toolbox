import { checkSource } from "./diagnostics";

self.onmessage = (event: MessageEvent<string>) => {
  self.postMessage(checkSource(event.data));
};
