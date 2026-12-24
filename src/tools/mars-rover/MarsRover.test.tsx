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
