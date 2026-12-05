import { useEffect, useState } from "react";
import { startDeploymentPolling, type DeploymentInfo, type UpdateStatus } from "../versioning/deployment";
import { channel, currentVersion, parseVersions, root, saveDeveloperMode, versionUrl, type Version } from "../versioning/versions";

export default function VersionSelector({ onDisable, developerMode }: { onDisable: () => void; developerMode: boolean }) {
  const [versions, setVersions] = useState<Version[]>([]);
  const [failed, setFailed] = useState(false);
  const [deployment, setDeployment] = useState<DeploymentInfo>({ status: "unavailable" });
  const [update, setUpdate] = useState<UpdateStatus>("unknown");
  useEffect(() => {
    if (developerMode) return startDeploymentPolling({
      onDeployment: setDeployment,
      onVersions: (entries, status) => { setVersions(entries); setUpdate(status); setFailed(false); },
      onVersionsError: () => { setFailed(true); setUpdate("unknown"); },
    });
    const controller = new AbortController();
    fetch(`${root}versions.json`, { signal: controller.signal, cache: "no-cache" })
      .then((response) => {
        if (!response.ok) throw new Error("Catalogue unavailable");
        return response.json();
      })
      .then((data: unknown) => {
        const entries = parseVersions(data);
        if (!entries.length) throw new Error("Empty catalogue");
        setVersions(entries);
      })
      .catch(() => { if (!controller.signal.aborted) setFailed(true); });
    return () => controller.abort();
  }, [developerMode]);

  return <div className="version-selector">
    {channel === "preview" && <span className="preview-badge">Vorschau</span>}
    <label htmlFor="version-select">Version</label>
    <select id="version-select" value={versions.some((item) => item.id === currentVersion) ? currentVersion : ""}
      onChange={(event) => {
        const target = versions.find((item) => item.id === event.target.value);
        if (!target) return;
        if (channel === "preview" && target.channel === "stable") saveDeveloperMode(true);
        window.location.assign(versionUrl(target, window.location.hash));
      }}>
      {!versions.some((item) => item.id === currentVersion) && <option value="">{currentVersion}</option>}
      {versions.map((item) => <option key={item.id} value={item.id}>{item.label}</option>)}
    </select>
    {developerMode && <span role="status">Deployment: {deploymentMessages[deployment.status]}{deployment.url && <> · <a href={deployment.url} target="_blank" rel="noreferrer">GitHub Actions</a></>}</span>}
    {developerMode && <span role="status">Diese Version: {updateMessages[update]}{update === "update" && <> · <button type="button" onClick={() => window.location.reload()}>Neu laden</button></>}</span>}
    {failed && <span role="status">Versionsliste nicht verfügbar</span>}
    {channel === "stable" && <button type="button" onClick={onDisable}>Ausblenden</button>}
  </div>;
}

const deploymentMessages: Record<DeploymentInfo["status"], string> = {
  idle: "Kein Deployment läuft", queued: "Build wartet", building: "Versionen werden erstellt…",
  deploying: "Deployment läuft…", "build-failed": "Build fehlgeschlagen",
  "deploy-failed": "Deployment fehlgeschlagen", unavailable: "Buildstatus nicht verfügbar",
};
const updateMessages: Record<UpdateStatus, string> = {
  unknown: "Status nicht verfügbar", current: "Aktuell", update: "Neue Version verfügbar",
  removed: "Aktuelle Vorschau nicht mehr verfügbar",
};
