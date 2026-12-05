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

  it("maps old fraction links to half steps", () => {
    const settings = { ...defaultSettings, numbers: "fraction" };
    history.replaceState(null, "", `/?parabel=${btoa(JSON.stringify(settings))}`);
    render(<ParabelTrainer />);
    expect((screen.getByLabelText("Halbe Schritte") as HTMLInputElement).checked).toBe(true);
    expect(screen.queryByLabelText("Einfache Brüche")).toBeNull();
  });
});
