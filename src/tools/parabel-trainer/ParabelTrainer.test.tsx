// @vitest-environment jsdom
import { afterEach, describe, expect, it } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import ParabelTrainer from "./ParabelTrainer";
import { defaultSettings } from "./math";

afterEach(() => {
  cleanup();
  history.replaceState(null, "", "/");
});

describe("ParabelTrainer", () => {
  it("uses one input per equation field and marks invalid answers", () => {
    render(<ParabelTrainer />);
    expect(screen.queryByLabelText("Einfache Brüche")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Graph → Funktionsterm" }));
    for (const label of ["Faktor a", "Term mit x", "Verschiebung e"]) {
      expect(screen.getAllByLabelText(label)).toHaveLength(1);
    }
    fireEvent.change(screen.getByLabelText("Faktor a"), { target: { value: "ungültig" } });
    fireEvent.click(screen.getByRole("button", { name: "Prüfe" }));
    expect(screen.getByLabelText("Faktor a").getAttribute("aria-invalid")).toBe("true");
  });

  it("snaps, moves, selects and removes graph points", () => {
    render(<ParabelTrainer />);
    fireEvent.click(screen.getByRole("button", { name: "Funktionsterm → Graph" }));
    const graph = screen.getByRole("img", { name: /Koordinatensystem/ });
    graph.getBoundingClientRect = () => ({ left: 0, top: 0, width: 300, height: 300, right: 300, bottom: 300, x: 0, y: 0, toJSON: () => ({}) });
    fireEvent.click(graph, { clientX: 150, clientY: 150 });
    const selected = screen.getByRole("button", { name: /Scheitelpunkt:/ });
    expect(selected.getAttribute("aria-pressed")).toBe("true");
    const before = selected.textContent;
    fireEvent.click(screen.getByRole("button", { name: "Punkt nach rechts verschieben" }));
    expect(selected.textContent).not.toBe(before);
    fireEvent.keyDown(graph.parentElement!, { key: "ArrowLeft" });
    expect(selected.textContent).toBe(before);
    fireEvent.doubleClick(graph.querySelector("circle")!);
    expect(screen.getByText("Noch keine Punkte gewählt.")).toBeTruthy();
  });

  it("maps old fraction links to half steps", () => {
    const settings = { ...defaultSettings, numbers: "fraction" };
    history.replaceState(null, "", `/?parabel=${btoa(JSON.stringify(settings))}`);
    render(<ParabelTrainer />);
    expect((screen.getByLabelText("Halbe Schritte") as HTMLInputElement).checked).toBe(true);
    expect(screen.queryByLabelText("Einfache Brüche")).toBeNull();
  });
});
