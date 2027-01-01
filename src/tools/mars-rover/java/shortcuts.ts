import type { DebugAction } from "./protocol";

const keys: Record<string, DebugAction> = {
  F5: "continue",
  "Shift+F5": "reset",
  F9: "toggle",
  F10: "over",
  F11: "into",
  "Shift+F11": "out",
};

// The workspace and the same-origin editor have separate keyboard events.
export function listenForDebugKeys(
  target: Window,
  action: (name: DebugAction) => void,
) {
  function handle(event: KeyboardEvent) {
    if (
      event.altKey ||
      event.ctrlKey ||
      event.metaKey ||
      event.defaultPrevented
    )
      return;
    const name = keys[(event.shiftKey ? "Shift+" : "") + event.key];
    if (!name) return;
    event.preventDefault();
    event.stopPropagation();
    if (!event.repeat) action(name);
  }
  target.addEventListener("keydown", handle, true);
  return () => target.removeEventListener("keydown", handle, true);
}
