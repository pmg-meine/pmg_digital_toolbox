import { currentCommitSha, currentVersion, parseVersions, root, type Version } from "./versions";

const api = "https://api.github.com/repos/pmg-meine/pmg_digital_toolbox/actions";
const apiInterval = 5 * 60_000;
const maxBackoff = 60 * 60_000;

export type DeploymentStatus = "idle" | "queued" | "building" | "deploying" | "build-failed" | "deploy-failed" | "unavailable";
export type UpdateStatus = "unknown" | "current" | "update" | "removed";
export type DeploymentInfo = { status: DeploymentStatus; url?: string };

type Job = { name?: string; status?: string; conclusion?: string };
type Run = { id: number; status: string; conclusion: string | null; html_url?: string };

export function classifyRun(run: Run, jobs: Job[] = []): DeploymentInfo {
  const url = typeof run.html_url === "string" && /^https:\/\/github\.com\/pmg-meine\/pmg_digital_toolbox\/actions\/runs\/\d+\/?$/.test(run.html_url) ? run.html_url : undefined;
  const build = jobs.find((job) => job.name === "build");
  const deploy = jobs.find((job) => job.name === "deploy");
  if (run.status === "completed") {
    if (run.conclusion === "success") return { status: "idle", url };
    return { status: deploy?.status === "completed" && !!deploy.conclusion && deploy.conclusion !== "skipped" ? "deploy-failed" : "build-failed", url };
  }
  if (build?.status === "in_progress") return { status: "building", url };
  if (deploy && (deploy.status === "in_progress" || deploy.status === "waiting" || deploy.status === "queued")) return { status: "deploying", url };
  if (build?.status === "in_progress" || run.status === "in_progress") return { status: "building", url };
  return { status: "queued", url };
}

export function compareVersion(versions: Version[], version = currentVersion, sha = currentCommitSha): UpdateStatus {
  const published = versions.find((item) => item.id === version);
  if (!published) return version.startsWith("pr-") ? "removed" : "unknown";
  if (!sha || typeof published.commitSha !== "string" || !published.commitSha) return "unknown";
  return published.commitSha.toLowerCase() === sha.toLowerCase() ? "current" : "update";
}

async function getJson(url: string, signal: AbortSignal): Promise<unknown> {
  const response = await fetch(url, { signal, cache: "no-store" });
  if (!response.ok) {
    const reset = Number(response.headers.get("X-RateLimit-Reset")) * 1000;
    throw new RequestError(Number.isFinite(reset) ? reset : 0);
  }
  return response.json();
}

class RequestError extends Error {
  constructor(public reset: number) { super("Request failed"); }
}

export function startDeploymentPolling(callbacks: {
  onDeployment: (info: DeploymentInfo) => void;
  onVersions: (versions: Version[], update: UpdateStatus) => void;
  onVersionsError: () => void;
}): () => void {
  let stopped = false;
  let controller = new AbortController();
  let apiTimer: ReturnType<typeof setTimeout> | undefined;
  let versionsTimer: ReturnType<typeof setTimeout> | undefined;
  let failures = 0;
  let nextApiAt = 0;
  let active = false;
  let recentlyActiveUntil = 0;

  function visible() { return !stopped && document.visibilityState !== "hidden"; }
  async function pollApi() {
    const signal = controller.signal;
    try {
      const data = await getJson(`${api}/workflows/deploy.yml/runs?per_page=1`, signal) as { workflow_runs?: Run[] };
      if (!Array.isArray(data.workflow_runs)) throw new Error("Invalid runs");
      const run = data.workflow_runs[0];
      let info: DeploymentInfo = { status: "idle" };
      if (run) {
        let jobs: Job[] = [];
        if (run.status === "in_progress" || (run.status === "completed" && run.conclusion !== "success")) {
          const result = await getJson(`${api}/runs/${run.id}/jobs?per_page=100`, signal) as { jobs?: Job[] };
          if (!Array.isArray(result.jobs)) throw new Error("Invalid jobs");
          jobs = result.jobs;
        }
        info = classifyRun(run, jobs);
      }
      if (signal.aborted) return;
      active = ["queued", "building", "deploying"].includes(info.status);
      if (active) recentlyActiveUntil = Date.now() + 5 * 60_000;
      failures = 0;
      callbacks.onDeployment(info);
      nextApiAt = Date.now() + apiInterval;
      apiTimer = setTimeout(pollApi, apiInterval);
    } catch (error) {
      if (signal.aborted) return;
      callbacks.onDeployment({ status: "unavailable" });
      failures += 1;
      const resetDelay = error instanceof RequestError ? Math.max(0, error.reset - Date.now()) : 0;
      const delay = Math.max(Math.min(apiInterval * 2 ** failures, maxBackoff), resetDelay);
      nextApiAt = Date.now() + delay;
      apiTimer = setTimeout(pollApi, delay);
    }
  }
  async function pollVersions() {
    const signal = controller.signal;
    try {
      const data = await getJson(`${root}versions.json`, signal);
      const versions = parseVersions(data);
      if (!versions.some((version) => version.id === "main")) throw new Error("Invalid catalogue");
      if (signal.aborted) return;
      callbacks.onVersions(versions, compareVersion(versions));
    } catch {
      if (signal.aborted) return;
      callbacks.onVersionsError();
    }
    if (visible()) versionsTimer = setTimeout(pollVersions, active || Date.now() < recentlyActiveUntil ? 15_000 : 60_000);
  }
  function resume() {
    controller.abort();
    clearTimeout(apiTimer);
    clearTimeout(versionsTimer);
    if (visible()) {
      controller = new AbortController();
      if (Date.now() >= nextApiAt) void pollApi();
      else apiTimer = setTimeout(pollApi, nextApiAt - Date.now());
      void pollVersions();
    }
  }
  document.addEventListener("visibilitychange", resume);
  resume();
  return () => {
    stopped = true;
    controller.abort();
    clearTimeout(apiTimer);
    clearTimeout(versionsTimer);
    document.removeEventListener("visibilitychange", resume);
  };
}
