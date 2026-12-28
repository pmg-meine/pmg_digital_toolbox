// @vitest-environment jsdom
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
} from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import MarsRover from "./MarsRover";

beforeEach(() => {
  vi.useFakeTimers();
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(null);
  render(<MarsRover />);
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

function advance(ms: number) {
  act(() => {
    vi.advanceTimersByTime(ms);
  });
}

it("paces movement and cancels pending steps on pause and reset", () => {
  click("Geradeaus fahren");
  advance(500);
  click("Pause");
  advance(1000);
  expect(screen.getByRole("status").textContent).toContain("(4, 6)");
  fireEvent.change(screen.getByRole("slider"), { target: { value: "4" } });
  click("Geradeaus fahren");
  advance(250);
  expect(screen.getByRole("status").textContent).toContain("(5, 6)");
  click("Zurücksetzen");
  advance(1000);
  expect(screen.getByRole("status").textContent).toContain("(3, 6)");
});

it("keeps keyboard edits across reset and stops at a hill with a temporary message", () => {
  click(/Feld 3, 6/);
  click("Hügel");
  fireEvent.keyDown(screen.getByRole("button", { name: /Feld/ }), {
    key: "ArrowDown",
  });
  click(/Feld 3, 7/);
  click("Geradeaus fahren");
  advance(500);
  expect(screen.getByRole("status").textContent).toContain("Zu steil!");
  advance(2500);
  expect(screen.getByRole("status").textContent).not.toContain("Zu steil!");
  click("Zurücksetzen");
  expect(screen.getByRole("status").textContent).toContain(
    "90° · Hügel voraus",
  );
  click("Entfernen");
  click(/Feld 3, 7/);
  click("Schritt");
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
  expect(worker.postMessage).toHaveBeenCalledTimes(2);
  click("Fortsetzen");
  advance(300);
  expect(worker.postMessage).toHaveBeenCalledTimes(3);
  worker.reply(frame(5, true));
  advance(1000);
  expect(worker.postMessage).toHaveBeenCalledTimes(3);
  expect(screen.getByRole("log").textContent).toContain("4\n5\n");
  click("Run");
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
  fireEvent.change(screen.getByLabelText("Java"), {
    target: { value: "class X {}" },
  });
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
  click("Run");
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
