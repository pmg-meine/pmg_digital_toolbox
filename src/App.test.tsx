// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { HashRouter } from "react-router-dom";
import App from "./App";
import { tools } from "./data/tools";

afterEach(() => {
  cleanup();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});
function open(path: string, base = "/pmg_digital_toolbox/") {
  // The split panes may mount before the route assertions finish in jsdom.
  vi.stubGlobal("ResizeObserver", class {
    observe() {}
    unobserve() {}
    disconnect() {}
  });
  history.replaceState(null, "", `${base}#${path}`);
  render(
    <HashRouter>
      <App />
    </HashRouter>,
  );
}

describe("toolbox routes", () => {
  it("registers all tools with unique slugs and components", () => {
    expect(tools.map((tool) => tool.slug)).toEqual([
      "binomische-formeln",
      "normalparabel-horizontal",
      "normalparabel-verschieben",
      "normalparabel-vertikal-horizontal",
      "normalparabel-nullstellen",
      "quadratische-gleichungen",
      "normalparabel-y-achsenabschnitt",
      "sql-explorer",
      "parabel-trainer",
      "xpixmap",
      "lichtausbreitung",
      "halbschatten-kernschatten",
      "lichtquellen-lokalisieren",
      "ohmsches-gesetz",
      "stack-trainer",
      "dynarray-trainer",
      "queue-trainer",
      "stack-container",
      "abstract-datatype-visualizer",
      "virtual-memory-visualizer",
      "bruchteile",
      "mars-rover",
    ]);
    expect(new Set(tools.map((tool) => tool.slug)).size).toBe(tools.length);
    expect(tools.every((tool) => tool.component)).toBe(true);
  });
  it("shows the catalogue and filters it", () => {
    open("/");
    expect(
      screen.getByRole("heading", { name: /Alle Werkzeuge/ }),
    ).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Physik" }));
    expect(
      screen.getByRole("heading", { name: "Ohmsches Gesetz" }),
    ).toBeTruthy();
    expect(
      screen.queryByRole("heading", { name: "Stack visualisieren" }),
    ).toBeNull();
    fireEvent.change(screen.getByRole("searchbox"), {
      target: { value: "unbekannt" },
    });
    expect(
      screen.getByText("Keine passenden Werkzeuge gefunden."),
    ).toBeTruthy();
  });
  it("opens the information page", () => {
    open("/ueber");
    expect(
      screen.getByRole("heading", {
        name: "Ein Werkzeugkasten für alle Fächer.",
      }),
    ).toBeTruthy();
  });
  it.each(tools)("opens $slug directly under a nested base", async (tool) => {
    open(`/werkzeuge/${tool.slug}`, "/pmg_digital_toolbox/previews/pr-17/");
    expect(screen.getByRole("heading", { name: tool.title })).toBeTruthy();
    expect(
      await screen.findByLabelText(`${tool.title} – Interaktive Anwendung`),
    ).toBeTruthy();
    expect(screen.queryByText(tool.learningGoal)).toBeNull();
    expect(screen.queryByText(tool.exampleActivity)).toBeNull();
  });
  it.each(tools)("expands and restores $slug", async (tool) => {
    open(`/werkzeuge/${tool.slug}`);
    const container = await screen.findByLabelText(`${tool.title} – Interaktive Anwendung`);
    const button = screen.getByRole("button", { name: "Vollbild" });
    fireEvent.click(button);
    expect(container.classList.contains("simulation-container-expanded")).toBe(true);
    expect(button.getAttribute("aria-pressed")).toBe("true");
    expect(document.body.style.overflow).toBe("hidden");
    fireEvent.keyDown(window, { key: "Escape" });
    expect(container.classList.contains("simulation-container-expanded")).toBe(false);
    expect(button.getAttribute("aria-pressed")).toBe("false");
    expect(document.body.style.overflow).toBe("");
  });
  it.each(["/werkzeuge/unbekannt", "/unbekannt"])(
    "handles unknown route %s",
    (path) => {
      open(path);
      expect(
        screen.getByRole("heading", {
          name: "Diese Seite gibt es leider nicht.",
        }),
      ).toBeTruthy();
      expect(
        screen
          .getByRole("link", { name: /Zurück zur Toolbox/ })
          .getAttribute("href"),
      ).toBe("#/");
    },
  );
  it("keeps the route intact when using the skip link", () => {
    open("/ueber");
    fireEvent.click(screen.getByText("Zum Inhalt springen"));
    expect(location.hash).toBe("#/ueber");
    expect(document.activeElement?.id).toBe("content");
  });
});

it("shows the build time in local time and links to the commit and repository", () => {
  const buildTime = "2026-01-02T03:04:05.000Z";
  const buildHash = "1234567890abcdef";
  vi.stubEnv("VITE_BUILD_TIME", buildTime);
  vi.stubEnv("VITE_BUILD_HASH", buildHash);
  open("/");

  expect(screen.getByText(new Date(buildTime).toLocaleString()).getAttribute("datetime")).toBe(buildTime);
  expect(screen.getByRole("link", { name: "1234567" }).getAttribute("href"))
    .toBe(`https://github.com/pmg-meine/pmg_digital_toolbox/commit/${buildHash}`);
  expect(screen.getByRole("link", { name: "GitHub" }).getAttribute("href"))
    .toBe("https://github.com/pmg-meine/pmg_digital_toolbox");
});

describe("developer mode", () => {
  it("requires five taps within three seconds and can be hidden", () => {
    sessionStorage.clear();
    open("/");
    const trigger = screen.getByRole("button", { name: "PMG Digital Toolbox" });
    expect(screen.queryByLabelText("Version")).toBeNull();
    for (let i = 0; i < 4; i++) fireEvent.click(trigger);
    expect(screen.queryByLabelText("Version")).toBeNull();
    fireEvent.click(trigger);
    expect(screen.getByLabelText("Version")).toBeTruthy();
    expect(screen.getByLabelText("Version").closest("footer")).toBeTruthy();
    expect(sessionStorage.getItem("pmg-digital-toolbox:developer-mode")).toBe("enabled");
    fireEvent.click(screen.getByRole("button", { name: "Ausblenden" }));
    expect(screen.queryByLabelText("Version")).toBeNull();
    sessionStorage.clear();
  });
});

it("resets an incomplete activation sequence after three seconds", () => {
  sessionStorage.clear();
  let now = 1000;
  const originalNow = Date.now;
  Date.now = () => now;
  try {
    open("/");
    const trigger = screen.getByRole("button", { name: "PMG Digital Toolbox" });
    for (let i = 0; i < 4; i++) fireEvent.click(trigger);
    now += 3000;
    fireEvent.click(trigger);
    expect(screen.queryByLabelText("Version")).toBeNull();
  } finally {
    Date.now = originalNow;
    sessionStorage.clear();
  }
});


describe("dark mode", () => {
  it("toggles the theme and restores the preference on a later visit", () => {
    localStorage.clear();
    open("/");
    const themeSwitch = screen.getByRole("switch", { name: "Dunkelmodus" });
    expect(themeSwitch.getAttribute("aria-checked")).toBe("false");
    fireEvent.click(themeSwitch);
    expect(themeSwitch.getAttribute("aria-checked")).toBe("true");
    expect(document.documentElement.dataset.theme).toBe("dark");
    expect(localStorage.getItem("pmg-digital-toolbox:theme")).toBe("dark");
    cleanup();
    open("/ueber");
    expect(screen.getByRole("switch", { name: "Dunkelmodus" }).getAttribute("aria-checked")).toBe("true");
    fireEvent.click(screen.getByRole("switch", { name: "Dunkelmodus" }));
    expect(document.documentElement.dataset.theme).toBe("light");
    localStorage.clear();
  });
});
