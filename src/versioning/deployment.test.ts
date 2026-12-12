// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { classifyRun, compareVersion, startDeploymentPolling } from "./deployment";
import { root, type Version } from "./versions";

const stable: Version = { id: "main", label: "Stable", channel: "stable", basePath: root, commitSha: "abc" };
const preview: Version = { id: "pr-2", label: "Preview", channel: "preview", basePath: `${root}previews/pr-2/`, commitSha: "def" };
const run = { id: 1, status: "in_progress", conclusion: null };

describe("deployment status", () => {
  it("distinguishes workflow phases and failures", () => {
    expect(classifyRun({ ...run, status: "queued" }).status).toBe("queued");
    expect(classifyRun(run, [{ name: "build", status: "in_progress" }]).status).toBe("building");
    expect(classifyRun(run, [{ name: "deploy", status: "in_progress" }]).status).toBe("deploying");
    expect(classifyRun({ ...run, status: "completed", conclusion: "failure" }).status).toBe("build-failed");
    expect(classifyRun({ ...run, status: "completed", conclusion: "failure" }, [{ name: "deploy", status: "completed", conclusion: "failure" }]).status).toBe("deploy-failed");
    expect(classifyRun({ ...run, status: "completed", conclusion: "success" }).status).toBe("idle");
  });
  it("compares only the current published version and handles old or removed entries", () => {
    expect(compareVersion([stable, preview], "main", "abc")).toBe("current");
    expect(compareVersion([stable, preview], "pr-2", "abc")).toBe("update");
    expect(compareVersion([stable], "pr-2", "abc")).toBe("removed");
    expect(compareVersion([{ ...stable, commitSha: undefined }], "main", "abc")).toBe("unknown");
  });
});

describe("polling", () => {
  afterEach(() => { vi.restoreAllMocks(); vi.useRealTimers(); });
  it("reports a queued run without requesting its jobs", async () => {
    vi.useFakeTimers();
    vi.spyOn(document, "visibilityState", "get").mockReturnValue("visible");
    const fetchMock = vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => new Response(JSON.stringify(
      String(input).includes("api.github")
        ? { workflow_runs: [{ ...run, status: "queued" }] }
        : { versions: [stable] },
    ), { status: 200 }));
    const onDeployment = vi.fn();
    const stop = startDeploymentPolling({ onDeployment, onVersions: vi.fn(), onVersionsError: vi.fn() });
    await vi.advanceTimersByTimeAsync(0);
    expect(onDeployment).toHaveBeenCalledWith({ status: "queued", url: undefined });
    expect(fetchMock.mock.calls.some(([url]) => String(url).includes("/jobs"))).toBe(false);
    stop();
  });
  it("suspends while hidden and stops after cleanup", async () => {
    vi.useFakeTimers();
    let visibility = "visible";
    vi.spyOn(document, "visibilityState", "get").mockImplementation(() => visibility as DocumentVisibilityState);
    const fetchMock = vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => new Response(JSON.stringify(String(input).includes("api.github") ? { workflow_runs: [] } : { versions: [stable] }), { status: 200 }));
    const stop = startDeploymentPolling({ onDeployment: vi.fn(), onVersions: vi.fn(), onVersionsError: vi.fn() });
    await vi.advanceTimersByTimeAsync(0);
    expect(fetchMock).toHaveBeenCalledTimes(2);
    visibility = "hidden";
    document.dispatchEvent(new Event("visibilitychange"));
    await vi.advanceTimersByTimeAsync(600_000);
    expect(fetchMock).toHaveBeenCalledTimes(2);
    visibility = "visible";
    document.dispatchEvent(new Event("visibilitychange"));
    await vi.advanceTimersByTimeAsync(0);
    expect(fetchMock).toHaveBeenCalledTimes(4);
    stop();
    await vi.advanceTimersByTimeAsync(600_000);
    expect(fetchMock).toHaveBeenCalledTimes(4);
  });
  it("backs off API errors while continuing catalogue polling", async () => {
    vi.useFakeTimers();
    vi.spyOn(document, "visibilityState", "get").mockReturnValue("visible");
    const fetchMock = vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => String(input).includes("api.github") ? new Response("", { status: 403 }) : new Response(JSON.stringify({ versions: [stable] }), { status: 200 }));
    const onDeployment = vi.fn();
    const stop = startDeploymentPolling({ onDeployment, onVersions: vi.fn(), onVersionsError: vi.fn() });
    await vi.advanceTimersByTimeAsync(60_000);
    expect(onDeployment).toHaveBeenCalledWith({ status: "unavailable" });
    expect(fetchMock.mock.calls.filter(([url]) => String(url).includes("api.github"))).toHaveLength(1);
    expect(fetchMock.mock.calls.filter(([url]) => String(url).includes("versions.json"))).toHaveLength(2);
    stop();
  });
});
