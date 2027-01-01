// @vitest-environment jsdom
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
} from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import type { EditorHost } from "./java/protocol";
import MarsRover from "./MarsRover";

let host: EditorHost;
const editor = {
  update: vi.fn(),
  format: vi.fn(),
  inspect: vi.fn(),
  breakpoint: vi.fn(),
  reveal: vi.fn(),
  dispose: vi.fn(),
};

beforeEach(() => {
  vi.useFakeTimers();
  vi.stubGlobal(
    "ResizeObserver",
    class {
      observe() {}
      unobserve() {}
      disconnect() {}
    },
  );
  vi.spyOn(HTMLElement.prototype, "offsetWidth", "get").mockReturnValue(600);
  vi.spyOn(HTMLElement.prototype, "offsetHeight", "get").mockReturnValue(450);

  render(<MarsRover />);
  const frame = screen.getByTitle("Java · Online-IDE") as HTMLIFrameElement;
  Object.assign(frame.contentWindow!, {
    mountRoverEditor: (options: EditorHost) => {
      host = options;
      return editor;
    },
  });
  fireEvent.load(frame);
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

function click(name: string | RegExp) {
  fireEvent.click(screen.getByRole("button", { name }));
}

function menuItem(name: string) {
  fireEvent.click(screen.getByRole("menuitem", { name }));
}

function keyboardMenu() {
  fireEvent.keyDown(screen.getByRole("button", { name: /Feld/ }), {
    key: "F10",
    shiftKey: true,
  });
}

function manual(name: string, x = 3) {
  board().context(x, 6);
  menuItem(name);
}

function changeSource(source: string) {
  act(() => host.change(source));
}

function advance(ms: number) {
  act(() => {
    vi.advanceTimersByTime(ms);
  });
}

it("paces movement and cancels pending steps on pause and reset", () => {
  manual("Geradeaus fahren");
  advance(500);
  click("Pause");
  advance(1000);
  expect(screen.getByRole("status").textContent).toContain("(4, 6)");
  fireEvent.change(screen.getByRole("slider"), { target: { value: "4" } });
  manual("Geradeaus fahren", 4);
  advance(250);
  expect(screen.getByRole("status").textContent).toContain("(5, 6)");
  click("Zurücksetzen");
  advance(1000);
  expect(screen.getByRole("status").textContent).toContain("(3, 6)");
});

it("keeps keyboard edits across reset and stops at a hill with a temporary message", () => {
  manual("Rechts drehen ↷");
  click("Hügel");
  fireEvent.keyDown(screen.getByRole("button", { name: /Feld/ }), {
    key: "ArrowDown",
  });
  click(/Feld 3, 7/);
  manual("Geradeaus fahren");
  advance(500);
  expect(screen.getByRole("status").textContent).toContain("Zu steil!");
  advance(2500);
  expect(screen.getByRole("status").textContent).not.toContain("Zu steil!");
  click("Zurücksetzen");
  expect(screen.getByRole("status").textContent).toContain(
    "90° · Hügel voraus",
  );
  fireEvent.keyDown(screen.getByRole("button", { name: /Feld 3, 6/ }), {
    key: "ArrowDown",
  });
  click(/Feld 3, 7/);
  fireEvent.keyDown(screen.getByRole("button", { name: /Feld/ }), {
    key: "Delete",
  });
  fireEvent.keyDown(screen.getByRole("button", { name: /Feld/ }), {
    key: "ArrowUp",
  });
  manual("fahre();");
  expect(screen.getByRole("status").textContent).toContain("(3, 7)");
});

class TestWorker {
  static current: TestWorker;
  onmessage?: (event: { data: unknown }) => void;
  postMessage = vi.fn();
  terminate = vi.fn();
  constructor() {
    TestWorker.current = this;
  }
  reply(data: unknown) {
    act(() => this.onmessage?.({ data }));
  }
}

function frame(x: number, done: boolean) {
  return {
    kind: "frame",
    step: {
      done,
      delay: done ? 0 : 1,
      output: x + "\n",
      world: { rover: { x, y: 6, rotation: 0 }, actors: [], message: "" },
    },
  };
}

it("waits for the continuation, pauses mid-Act and discards stale frames on reset", () => {
  vi.stubGlobal("Worker", TestWorker);
  click("Act");
  const worker = TestWorker.current;
  worker.reply({ kind: "compiled" });
  expect(worker.postMessage).toHaveBeenLastCalledWith("advance");
  worker.reply(frame(4, false));
  advance(200);
  click("Pause");
  advance(1000);
  expect(worker.postMessage).toHaveBeenCalledTimes(3);
  expect(worker.postMessage).toHaveBeenLastCalledWith("inspect");
  worker.reply({ kind: "inspection", stop: { reason: "pause", frames: [] } });
  click("Fortsetzen");
  advance(300);
  expect(worker.postMessage).toHaveBeenCalledTimes(4);
  worker.reply(frame(5, true));
  advance(1000);
  expect(worker.postMessage).toHaveBeenCalledTimes(4);
  expect(screen.getByRole("log").textContent).toContain("4\n5\n");
  click("Act");
  worker.reply(frame(6, true));
  advance(500);
  expect(worker.postMessage).toHaveBeenCalledTimes(5);
  click("Zurücksetzen");
  expect(worker.terminate).toHaveBeenCalledOnce();
  worker.reply(frame(7, true));
  expect(screen.getByRole("status").textContent).toContain("(3, 6)");
});

it("resets compiled state after editing and shows compiler errors", () => {
  vi.stubGlobal("Worker", TestWorker);
  click("Kompilieren");
  const worker = TestWorker.current;
  worker.reply({ kind: "compiled" });
  expect(worker.postMessage).toHaveBeenCalledOnce();
  changeSource("class X {}");
  expect(worker.terminate).toHaveBeenCalledOnce();
  click("Act");
  expect(TestWorker.current.postMessage).toHaveBeenCalledWith(
    expect.objectContaining({ source: "class X {}" }),
  );
  TestWorker.current.reply({
    kind: "error",
    message: "Zeile 1, Spalte 9 · extends erwartet",
  });
  expect(screen.getByRole("log").textContent).toContain("extends erwartet");
});

it("buffers an outstanding frame during pause and cancels work on unmount", () => {
  vi.stubGlobal("Worker", TestWorker);
  click("Act");
  const worker = TestWorker.current;
  worker.reply({ kind: "compiled" });
  click("Pause");
  worker.reply(frame(6, true));
  expect(screen.getByRole("status").textContent).toContain("(3, 6)");
  click("Fortsetzen");
  expect(screen.getByRole("status").textContent).toContain("(6, 6)");
  cleanup();
  advance(2000);
  expect(worker.terminate).toHaveBeenCalledOnce();
  expect(worker.postMessage).toHaveBeenCalledTimes(2);
});

function board() {
  const view = screen.getByRole("img", { name: /Marslandschaft/ });
  Object.assign(view.parentElement!, { setPointerCapture: vi.fn() });
  const rect = new DOMRect(10, 20, 400, 300);
  vi.spyOn(view.parentElement!, "getBoundingClientRect").mockReturnValue(rect);
  function point(x: number, y: number) {
    return {
      clientX: rect.left + (x + 0.5) * 25,
      clientY: rect.top + (y + 0.5) * 25,
    };
  }
  function pointer(
    type: string,
    x: number,
    y: number,
    target: Element = view,
    pointerType = "mouse",
  ) {
    const event = new MouseEvent(type, { bubbles: true, ...point(x, y) });
    Object.assign(event, { isPrimary: true, pointerId: 1, pointerType });
    fireEvent(target, event);
  }
  return {
    view,
    pointer,
    tap(x: number, y: number) {
      pointer("pointerdown", x, y);
      pointer("pointerup", x, y);
      fireEvent.click(view, point(x, y));
    },

    context(x: number, y: number) {
      fireEvent.contextMenu(view, point(x, y));
    },
  };
}

it("renders SVG actors and the message at logical coordinates", () => {
  const { view } = board();
  expect(view.getAttribute("viewBox")).toBe("0 0 800 600");
  expect(view.parentElement?.querySelector("canvas")).toBeNull();
  expect(view.querySelector("text")?.textContent).toBe("Ich bin bereit");
  const rover = view.querySelector('[data-actor="rover"]');
  expect(rover?.getAttribute("transform")).toBe("translate(150 300)");
  expect(rover?.querySelector("path")).toBeTruthy();
  click("Rover");
  click(/Feld 3, 6/);
  expect(rover?.querySelector("g")?.getAttribute("transform")).toBe(
    "rotate(90 25 25)",
  );
});

it("selects, moves and deletes a covered actor independently of the rover", () => {
  const { tap, view, context, pointer } = board();
  pointer("pointerdown", 3, 6);
  pointer("pointerup", 6, 6);
  expect(screen.getByRole("status").textContent).toContain("(6, 6)");
  tap(6, 6);
  expect(screen.getByText("Gestein (6, 6)", { selector: "span" })).toBeTruthy();
  context(6, 6);
  menuItem("Verschieben");
  tap(1, 1);
  expect(
    view.querySelector('[data-actor="rock"]')?.getAttribute("transform"),
  ).toBe("translate(50 50)");
  context(1, 1);
  menuItem("Löschen");
  expect(view.querySelectorAll('[data-actor="rock"]')).toHaveLength(1);
  expect(screen.getByRole("status").textContent).toContain("(6, 6)");
});

it("supports keyboard selection and deletion, then requires a new rover before execution", () => {
  vi.stubGlobal("Worker", TestWorker);
  const cursor = screen.getByRole("button", { name: /Feld 3, 6/ });
  fireEvent.click(cursor);
  fireEvent.keyDown(cursor, { key: "m" });
  fireEvent.keyDown(cursor, { key: "ArrowDown" });
  fireEvent.click(cursor);
  expect(screen.getByRole("status").textContent).toContain("(3, 7)");
  fireEvent.keyDown(cursor, { key: "Delete" });
  for (const name of ["Act", "Kompilieren"]) {
    expect(
      (screen.getByRole("button", { name }) as HTMLButtonElement).disabled,
    ).toBe(true);
  }
  expect(screen.getByRole("status").textContent).toContain(
    "Platziere einen Rover",
  );
  click("Rover");
  fireEvent.click(cursor);
  click("Act");
  const worker = TestWorker.current;
  expect(worker.postMessage).toHaveBeenCalledWith(
    expect.objectContaining({
      layout: expect.objectContaining({ rover: { x: 3, y: 7, rotation: 0 } }),
    }),
  );
  worker.reply({ kind: "compiled" });
  worker.reply(frame(5, true));
  expect(screen.getByRole("button", { name: /Feld 5, 6/ })).toBeTruthy();
  click("Zurücksetzen");
  expect(screen.getByRole("status").textContent).toContain("(3, 7)");
});

it("previews snapped drags, cancels cleanly and keeps a committed drag across reset", () => {
  const { pointer, view } = board();
  const marker = () =>
    view.querySelector('[data-actor="marker"]')?.getAttribute("transform");
  pointer("pointerdown", 11, 8);
  pointer("pointermove", 1, 2);
  expect(marker()).toBe("translate(50 100)");
  pointer("pointercancel", 1, 2);
  expect(marker()).toBe("translate(550 400)");
  pointer("pointerdown", 11, 8);
  pointer("pointerup", 2, 0);
  expect(marker()).toBe("translate(550 400)");
  pointer("pointerdown", 11, 8);
  pointer("pointermove", 2, 1);
  pointer("pointerup", 2, 1);
  expect(marker()).toBe("translate(100 50)");
  manual("fahre();");
  click("Zurücksetzen");
  expect(marker()).toBe("translate(100 50)");
});

it("places a palette item only on release inside the playable area", () => {
  const { view, pointer } = board();
  const hill = screen.getByRole("button", { name: "Hügel" });
  Object.assign(hill, { setPointerCapture: vi.fn() });
  const hills = () => view.querySelectorAll('[data-actor="hill"]').length;
  pointer("pointerdown", -1, 3, hill);
  pointer("pointermove", 1, 3, hill);
  expect(hills()).toBe(4);
  pointer("pointercancel", 1, 3, hill);
  expect(hills()).toBe(3);
  pointer("pointerdown", -1, 3, hill);
  pointer("pointerup", 1, 0, hill);
  expect(hills()).toBe(3);
  pointer("pointerdown", -1, 3, hill);
  pointer("pointerup", 1, 3, hill);
  expect(hills()).toBe(4);
  expect(hill.getAttribute("aria-pressed")).toBe("false");
});

it("duplicates a rock via the context menu and deletes only its copy", () => {
  const { context, tap, view } = board();
  context(12, 3);
  expect(screen.getByRole("menu", { name: "Gestein (12, 3)" })).toBeTruthy();
  fireEvent.click(screen.getByRole("menuitem", { name: "Duplizieren" }));
  tap(1, 8);
  expect(view.querySelectorAll('[data-actor="rock"]')).toHaveLength(3);
  context(1, 8);
  fireEvent.click(screen.getByRole("menuitem", { name: "Löschen" }));
  expect(view.querySelectorAll('[data-actor="rock"]')).toHaveLength(2);
});

it("opens the rover commands by long press, then by keyboard", () => {
  const { view, pointer } = board();
  pointer("pointerdown", 3, 6, view, "touch");
  advance(500);
  pointer("pointerup", 3, 6, view, "touch");
  const menu = screen.getByRole("menu");
  expect(screen.queryByRole("menuitem", { name: "Duplizieren" })).toBeNull();
  fireEvent.keyDown(menu, { key: "Escape" });
  expect(screen.queryByRole("menu")).toBeNull();
  fireEvent.keyDown(screen.getByRole("button", { name: /Feld 3, 6/ }), {
    key: "F10",
    shiftKey: true,
  });
  fireEvent.click(screen.getByRole("menuitem", { name: "fahre();" }));
  expect(screen.getByRole("status").textContent).toContain("(4, 6)");
});

it("connects formatting, diagnostics and the current instruction across pane changes", () => {
  vi.stubGlobal("Worker", TestWorker);
  changeSource("class A {}");
  click("Formatieren");
  expect(editor.format).toHaveBeenCalled();
  act(() => host.diagnostic("Zeile 1, Spalte 7 · Fehler"));
  click(/Zeile 1, Spalte 7/);
  expect(editor.reveal).toHaveBeenCalled();
  act(() => host.diagnostic(""));
  click("Ansicht");
  const simulation = screen.getByRole("checkbox", {
    name: "Simulation",
  }) as HTMLInputElement;
  const program = screen.getByRole("checkbox", {
    name: "Programm",
  }) as HTMLInputElement;
  expect(program.checked && simulation.checked).toBe(true);
  fireEvent.click(simulation);
  expect(simulation.checked).toBe(false);
  expect(program.disabled).toBe(true);
  fireEvent.click(simulation);
  fireEvent.click(program);
  expect(simulation.disabled).toBe(true);
  fireEvent.click(program);
  expect(program.checked && simulation.checked).toBe(true);
  fireEvent.keyDown(program, { key: "Escape" });
  expect(screen.queryByRole("checkbox")).toBeNull();
  click("Act");
  expect(TestWorker.current.postMessage).toHaveBeenCalledWith(
    expect.objectContaining({ source: "class A {}" }),
  );
  TestWorker.current.reply({ kind: "compiled" });
  const reply = frame(4, false);
  TestWorker.current.reply({ ...reply, step: { ...reply.step, line: 8 } });
  expect(editor.update).toHaveBeenLastCalledWith(true, 8);
  click("Zurücksetzen");
  expect(editor.update).toHaveBeenLastCalledWith(false, undefined);
  cleanup();
  expect(editor.dispose).toHaveBeenCalled();
});

it("clears selection on empty ground and offers only objects in the palette", () => {
  const { tap, view } = board();
  tap(3, 6);
  expect(screen.getByText("Rover (3, 6)", { selector: "span" })).toBeTruthy();
  for (const name of [
    "Run",
    "Vorschläge",
    "50/50",
    "Auswahl",
    "Entfernen",
    "Aktionen",
    "Verschieben",
    "Löschen",
    "Rover steuern",
  ]) {
    expect(screen.queryByRole("button", { name })).toBeNull();
  }
  tap(1, 2);
  expect(screen.queryByText("Rover (3, 6)", { selector: "span" })).toBeNull();
  fireEvent.keyDown(screen.getByRole("button", { name: /Feld/ }), {
    key: "Delete",
  });
  expect(
    view.querySelector('[data-actor="rover"]')?.getAttribute("transform"),
  ).toBe("translate(150 300)");
});

it.each(["mouse", "touch", "pen"])(
  "selects backwards with %s and moves the group from any member",
  (device) => {
    const { view, pointer, context } = board();
    pointer("pointerdown", 10, 7, view, device);
    advance(600);
    pointer("pointermove", 8, 5, view, device);
    expect(view.querySelector(".rover-marquee")).toBeTruthy();
    expect(screen.getByText("3 Objekte ausgewählt")).toBeTruthy();
    pointer("pointerup", 8, 5, view, device);
    expect(view.querySelector(".rover-marquee")).toBeNull();

    pointer("pointerdown", 9, 5, view, device);
    pointer("pointermove", 2, 1, view, device);
    pointer("pointerup", 2, 1, view, device);
    expect(
      Array.from(view.querySelectorAll('[data-actor="hill"]'), (piece) =>
        piece.getAttribute("transform"),
      ),
    ).toEqual(["translate(50 100)", "translate(50 50)", "translate(100 50)"]);
    if (device === "mouse") context(1, 2);
    else {
      pointer("pointerdown", 1, 2, view, device);
      advance(500);
      pointer("pointerup", 1, 2, view, device);
    }
    expect(screen.getByRole("menu", { name: "3 Objekte" })).toBeTruthy();
    menuItem("Löschen");
    expect(view.querySelectorAll('[data-actor="hill"]')).toHaveLength(0);
    expect(view.querySelectorAll('[data-actor="rock"]')).toHaveLength(2);
  },
);

it("copies and moves a selection from the menu, keeping the originals", () => {
  const { pointer, view, context, tap } = board();
  pointer("pointerdown", 7, 4);
  pointer("pointermove", 9, 5);
  pointer("pointerup", 9, 5);
  context(9, 5);
  menuItem("Duplizieren");
  tap(0, 3);
  expect(screen.getByText(/passt dort nicht/)).toBeTruthy();
  tap(3, 3);
  const hills = () =>
    Array.from(view.querySelectorAll('[data-actor="hill"]'), (piece) =>
      piece.getAttribute("transform"),
    );
  expect(hills().slice(3)).toEqual([
    "translate(100 150)",
    "translate(150 150)",
  ]);
  context(2, 3);
  menuItem("Verschieben");
  tap(0, 1);
  expect(hills().slice(3)).toEqual(["translate(0 50)", "translate(50 50)"]);
  context(8, 6);
  menuItem("Löschen");
  expect(hills()).toHaveLength(4);
});

it("selects stacked objects with the keyboard and cancels a replacement rectangle", () => {
  const { pointer, view, tap } = board();
  click("Marke");
  tap(3, 6);
  const cursor = screen.getByRole("button", { name: /Feld 3, 6/ });
  fireEvent.keyDown(cursor, { key: "ArrowRight", shiftKey: true });
  expect(screen.getByText("2 Objekte ausgewählt")).toBeTruthy();
  pointer("pointerdown", 7, 2);
  pointer("pointermove", 10, 7);
  pointer("pointercancel", 10, 7);
  keyboardMenu();
  expect(screen.getByRole("menu", { name: "2 Objekte" })).toBeTruthy();
  expect(screen.queryByRole("menuitem", { name: "Duplizieren" })).toBeNull();
  menuItem("Löschen");
  expect(view.querySelector('[data-actor="rover"]')).toBeNull();
  expect(view.querySelectorAll('[data-actor="marker"]')).toHaveLength(1);
});

it("shows query results without switching to manual mode and keeps the edited heading", () => {
  vi.stubGlobal("Worker", TestWorker);
  manual("↶ Links drehen");
  const { context } = board();
  context(3, 6);
  expect(screen.queryByRole("menuitem", { name: "Verschieben" })).toBeNull();
  expect(screen.getByText("Funktionen")).toBeTruthy();
  for (const [name, value] of [
    ["getX();", "3"],
    ["getY();", "6"],
    ["getRotation();", "270"],
    ["markeVorhanden();", "false"],
  ]) {
    menuItem(name);
    expect(screen.getByRole("tooltip").textContent).toBe(value);
  }
  fireEvent.keyDown(screen.getByRole("menu"), { key: "Escape" });
  click("Act");
  const worker = TestWorker.current;
  worker.reply({ kind: "compiled" });
  worker.reply(frame(8, true));
  context(8, 6);
  menuItem("getX();");
  expect(screen.getByRole("tooltip").textContent).toBe("8");
  expect(screen.queryByRole("menuitem", { name: "fahre();" })).toBeNull();
  fireEvent.keyDown(screen.getByRole("menu"), { key: "Escape" });
  click("Zurücksetzen");
  expect(screen.getByRole("status").textContent).toContain("270°");
});

it("distinguishes manual Java turns from editing the starting direction", () => {
  manual('drehe("links");');
  expect(screen.getByRole("status").textContent).toContain("270°");
  manual('drehe("rechts");');
  manual('drehe("rechts");');
  expect(screen.getByRole("status").textContent).toContain("90°");
  click("Zurücksetzen");
  expect(screen.getByRole("status").textContent).toContain("· 0°");
});

it("selects objects by icon and removes only the chosen list entry", () => {
  const name = "Hügel (8, 6)";
  const button = screen.getByRole("button", { name });
  expect(button.querySelector("svg")).toBeTruthy();
  fireEvent.click(button);
  expect(button.getAttribute("aria-pressed")).toBe("true");
  click("Gestein (6, 6) löschen");
  expect(screen.queryByRole("button", { name: "Gestein (6, 6)" })).toBeNull();
  expect(screen.getByRole("button", { name })).toBeTruthy();
  click("Rover (3, 6) löschen");
  expect(screen.getByRole("status").textContent).toContain(
    "Platziere einen Rover",
  );
});

it("shows student frames, selects the caller without advancing and retains breakpoints on reset", () => {
  vi.stubGlobal("Worker", TestWorker);
  act(() => host.breakpoints([7, 10]));
  click("Ansicht");
  fireEvent.click(screen.getByRole("checkbox", { name: "Programm" }));
  click("Act");
  const worker = TestWorker.current;
  worker.reply({ kind: "compiled" });
  expect(worker.postMessage).toHaveBeenLastCalledWith({ breakpoints: [7, 10] });
  const current = {
    id: 2,
    method: "fahrt()",
    range: { startLineNumber: 10 },
    locals: [{ type: "int", name: "i", value: "1", changed: true }],
    parameters: [],
    fields: [],
  };
  const caller = {
    ...current,
    id: 1,
    method: "act()",
    range: { startLineNumber: 7 },
    locals: [{ type: "int", name: "n", value: "3" }],
  };
  const stopped = {
    ...frame(4, false).step,
    stop: { reason: "breakpoint", frames: [current, caller] },
  };
  worker.reply({ kind: "frame", step: stopped });
  expect(screen.getByText("1", { selector: ".rover-changed b" })).toBeTruthy();
  expect(screen.getByTitle("Java · Online-IDE").closest("[inert]")).toBeNull();
  click("Aufrufstapel");
  click(/act\(\).*7/);
  expect(editor.inspect).toHaveBeenLastCalledWith(current, caller);
  expect(screen.getByText("3", { selector: ".rover-values b" })).toBeTruthy();
  advance(1000);
  expect(worker.postMessage).toHaveBeenCalledTimes(2);
  click("Debugger ausblenden");
  expect(screen.queryByText("Variablen")).toBeNull();
  fireEvent.keyDown(window, { key: "F10" });
  expect(worker.postMessage).toHaveBeenLastCalledWith({
    command: "over",
    breakpoints: [7, 10],
  });
  worker.reply({ kind: "frame", step: stopped });
  click("Zurücksetzen");
  expect(worker.terminate).toHaveBeenCalledOnce();
  expect(editor.inspect).toHaveBeenLastCalledWith(undefined, undefined);
  worker.reply({ kind: "frame", step: stopped });
  expect(screen.getByRole("status").textContent).toContain("(3, 6)");
  click("Hineinspringen");
  TestWorker.current.reply({ kind: "compiled" });
  expect(TestWorker.current.postMessage).toHaveBeenLastCalledWith({
    breakpoints: [7, 10],
    command: "into",
  });
});

it("routes debugger actions from the pane and keyboard and drops stale inspections after editing", () => {
  vi.stubGlobal("Worker", TestWorker);
  expect(screen.queryByText("Variablen")).toBeNull();
  click("Ansicht");
  fireEvent.click(screen.getByRole("checkbox", { name: "Debugger" }));
  click("Haltepunkt umschalten");
  expect(editor.breakpoint).toHaveBeenCalledWith("toggle");
  act(() => host.breakpoints([7]));
  click("Alle Haltepunkte entfernen");
  expect(editor.breakpoint).toHaveBeenCalledWith("clear");
  act(() => host.breakpoints([]));
  fireEvent.keyDown(window, { key: "F11" });
  const worker = TestWorker.current;
  worker.reply({ kind: "compiled" });
  expect(worker.postMessage).toHaveBeenLastCalledWith({
    command: "into",
    breakpoints: [],
  });
  act(() => host.action("reset"));
  changeSource("class A extends Rover {public void act(){}}");
  worker.reply({ kind: "inspection", stop: { frames: [], reason: "pause" } });
  click("Act");
  expect(TestWorker.current.postMessage).toHaveBeenLastCalledWith(
    expect.objectContaining({
      source: "class A extends Rover {public void act(){}}",
    }),
  );
});
