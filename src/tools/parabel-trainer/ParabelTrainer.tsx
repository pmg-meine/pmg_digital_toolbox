import { useState } from "react";
import { defaultSettings, equation, format, generate, matches, propertyNames, roots, valueAt, type Parabola, type Settings } from "./math";
import "./parabel.css";

type Representation = "Graph" | "Tabelle" | "Gleichung" | "Eigenschaft";
type Task = { from: Representation; to: Representation; parabola: Parabola };
const routes: [Representation, Representation][] = [["Graph", "Tabelle"], ["Tabelle", "Graph"], ["Graph", "Gleichung"], ["Gleichung", "Graph"], ["Tabelle", "Gleichung"], ["Gleichung", "Tabelle"], ["Eigenschaft", "Gleichung"]];

function readSettings(): Settings {
  try {
    const encoded = new URLSearchParams(location.search).get("parabel");
    if (!encoded) return defaultSettings;
    const data = JSON.parse(atob(encoded)) as Settings;
    if (!["integer", "half", "fraction"].includes(data.numbers) || !Array.isArray(data.selected)) return defaultSettings;
    return { ...defaultSettings, ...data, selected: data.selected.filter((name) => propertyNames.includes(name)) };
  } catch { return defaultSettings; }
}
function Graph({ p, onPoint }: { p: Parabola; onPoint?: (x: number, y: number) => void }) {
  const points = Array.from({ length: 201 }, (_, i) => { const x = -5 + i / 20; return `${150 + x * 25},${150 - valueAt(p, x) * 25}`; }).join(" ");
  return <svg className="parabel-graph" viewBox="0 0 300 300" onClick={onPoint ? event => { const bounds = event.currentTarget.getBoundingClientRect(); onPoint(Math.round(((event.clientX - bounds.left) * 300 / bounds.width - 150) / 25 * 2) / 2, Math.round((150 - (event.clientY - bounds.top) * 300 / bounds.height) / 25 * 2) / 2); } : undefined} role="img" aria-label="Koordinatensystem mit Parabel; die Gitterabstände entsprechen einer Einheit">
    <defs><clipPath id="parabel-clip"><rect width="300" height="300" /></clipPath></defs>
    {Array.from({ length: 13 }, (_, i) => <g key={i}><line x1={i * 25} x2={i * 25} y1="0" y2="300" className="chart-gridline" /><line x1="0" x2="300" y1={i * 25} y2={i * 25} className="chart-gridline" /></g>)}
    <line x1="0" x2="300" y1="150" y2="150" stroke="currentColor" /><line x1="150" x2="150" y1="0" y2="300" stroke="currentColor" />
    <text x="282" y="145" fill="currentColor">x</text><text x="155" y="15" fill="currentColor">y</text><text x="177" y="165" fill="currentColor">1</text><text x="155" y="128" fill="currentColor">1</text>
    <polyline points={points} className="chart-curve" clipPath="url(#parabel-clip)" />
  </svg>;
}
function Table({ p }: { p: Parabola }) { return <table><caption>Wertetabelle</caption><tbody><tr><th scope="row">x</th>{[-2, -1, 0, 1, 2].map(x => <td key={x}>{x}</td>)}</tr><tr><th scope="row">f(x)</th>{[-2, -1, 0, 1, 2].map(x => <td key={x}>{format(valueAt(p, x))}</td>)}</tr></tbody></table>; }
function Field({ label, value, onChange }: { label: string; value: string; onChange: (value: string) => void }) { return <label className="parabel-field">{label}<input value={value} onChange={event => onChange(event.target.value)} inputMode="decimal" /></label>; }

export default function ParabelTrainer() {
  const [settings, setSettings] = useState(readSettings);
  const [colorToken] = useState(() => new URLSearchParams(location.search).get("farbe") ?? "");
  const hue = Array.from(colorToken).reduce((hash, character) => (hash * 31 + character.charCodeAt(0)) % 360, 0);
  const [task, setTask] = useState<Task | null>(null);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [feedback, setFeedback] = useState("");
  const [hint, setHint] = useState(false);
  const [phase, setPhase] = useState<"task" | "properties">("task");
  const [link, setLink] = useState("");
  const [step, setStep] = useState(0);
  const [graphPoints, setGraphPoints] = useState<[number, number][]>([]);
  const update = (key: string, value: string) => setAnswers(current => ({ ...current, [key]: value }));
  const start = (from: Representation, to: Representation) => { setTask({ from, to, parabola: generate(settings) }); setAnswers({}); setFeedback(""); setHint(false); setPhase("task"); setStep(0); setGraphPoints([]); };
  const makeLink = () => { const url = new URL(location.href); url.searchParams.set("parabel", btoa(JSON.stringify(settings))); url.searchParams.set("farbe", Math.random().toString(36).slice(2, 10)); setLink(url.toString()); };
  const check = () => {
    if (!task) return;
    const p = task.parabola;
    let correct = true;
    if (phase === "task") {
      if (task.to === "Tabelle") correct = [-2, -1, 0, 1, 2].every(x => matches(answers[`x${x}`] ?? "", valueAt(p, x)));
      else if (task.to === "Graph" && graphPoints.length === 2) {
        const [vertex, point] = graphPoints;
        correct = Math.abs(vertex[0] - p.h) < 0.001 && Math.abs(vertex[1] - p.k) < 0.001 && Math.abs(point[0] - p.h) > 0.001 && Math.abs(point[1] - valueAt(p, point[0])) < 0.001;
      } else correct = matches(answers.a ?? "", p.a) && matches(answers.h ?? "", p.h) && matches(answers.k ?? "", p.k);
      if (correct && settings.properties && settings.selected.length) { setPhase("properties"); setFeedback("Richtig! Bestimme nun die ausgewählten Eigenschaften."); return; }
    } else {
      if (settings.selected.includes("Scheitelpunkt")) correct &&= matches(answers.sh ?? "", p.h) && matches(answers.sk ?? "", p.k);
      if (settings.selected.includes("Symmetrieachse")) correct &&= matches(answers.axis ?? "", p.h);
      if (settings.selected.includes("y-Achsenabschnitt")) correct &&= answers.yStructure === "value" && matches(answers.y ?? "", valueAt(p, 0));
      if (settings.selected.includes("Steigung")) correct &&= matches(answers.slope ?? "", 2 * p.a);
      if (settings.selected.includes("Nullstellen")) { const expected = roots(p); const entered = (answers.roots ?? "").split(";").map(s => s.trim()); correct &&= answers.rootsStructure === "value" && (expected.length === 0 ? (answers.roots ?? "").trim().toLowerCase() === "keine" : entered.length === expected.length && expected.every(r => entered.some(v => matches(v, r)))); }
    }
    setFeedback(correct ? "Richtig! Gut gemacht." : "Noch nicht richtig. Überprüfe deine Eingaben und nutze bei Bedarf den Hinweis.");
  };
  const p = task?.parabola;
  const field = (key: string, label: string) => <Field key={key} label={label} value={answers[key] ?? ""} onChange={value => update(key, value)} />;
  return <div className="sim-content parabel-trainer" style={colorToken ? { background: `color-mix(in srgb, hsl(${hue} 60% 50%) 8%, transparent)` } : undefined}>
    <p>Wähle eine Darstellung und das Ziel. Gib Zahlen als Dezimalzahl oder Bruch ein.</p>
    {!task ? <>
      <details open><summary>Einstellungen</summary>
        <div className="parabel-options">{([["horizontal", "Horizontal verschieben"], ["vertical", "Vertikal verschieben"], ["reflected", "Nach oben oder unten geöffnet"], ["scaled", "Strecken oder stauchen"], ["properties", "Eigenschaften bestimmen"], ["steps", "Gleichungen schrittweise lösen"]] as const).map(([key, label]) => <label key={key}><input type="checkbox" checked={settings[key]} onChange={e => setSettings({ ...settings, [key]: e.target.checked })} /> {label}</label>)}</div>
        <fieldset><legend>Zahlenbereich</legend>{([["integer", "Ganze Zahlen"], ["half", "Halbe Schritte"], ["fraction", "Dezimalzahlen und einfache Brüche"]] as const).map(([value, label]) => <label key={value}><input type="radio" name="numbers" checked={settings.numbers === value} onChange={() => setSettings({ ...settings, numbers: value })} /> {label} </label>)}</fieldset>
        {settings.properties && <fieldset><legend>Eigenschaften</legend>{propertyNames.map(name => <label key={name}><input type="checkbox" checked={settings.selected.includes(name)} onChange={e => setSettings({ ...settings, selected: e.target.checked ? [...settings.selected, name] : settings.selected.filter(item => item !== name) })} /> {name} </label>)}</fieldset>}
        <button className="secondary-button" onClick={makeLink}>Link zu diesen Einstellungen erstellen</button>{link && <label className="parabel-field">Link zum Kopieren<input readOnly value={link} onFocus={e => e.currentTarget.select()} /></label>}
      </details>
      <h2>Aufgabe wählen</h2><div className="parabel-routes">{routes.map(([from, to]) => <button className="secondary-button" key={`${from}-${to}`} onClick={() => start(from, to)}>{from} → {to}</button>)}</div><button className="primary-button" onClick={() => { const route = routes[Math.floor(Math.random() * routes.length)]; start(...route); }}>Zufällig</button>
      <p><strong>Unterrichtsidee:</strong> Vergleiche die Darstellungen und erkläre, wie du den Scheitelpunkt erkennst.</p>
    </> : p && <>
      <h2>{task.from} → {task.to}</h2>
      {task.from === "Graph" && <Graph p={p} />}{task.from === "Tabelle" && <Table p={p} />}{task.from === "Gleichung" && <p className="formula-strip">{equation(p)}</p>}{task.from === "Eigenschaft" && <p>Der Scheitelpunkt ist S({format(p.h)} | {format(p.k)}). Der Streckfaktor ist {format(p.a)}.</p>}
      {phase === "task" ? <><h3>{task.to === "Tabelle" ? "Ergänze die Wertetabelle" : task.to === "Graph" ? "Bestimme die Daten zum Zeichnen des Graphen" : "Bestimme die Scheitelpunktform"}</h3>
        {task.to === "Tabelle" ? <div className="parabel-fields">{[-2, -1, 0, 1, 2].map(x => field(`x${x}`, `f(${x})`))}</div> : <><p>f(x) = a · (x − h)² + k</p><div className="parabel-fields">{field("a", "a")}{field("h", "h")}{field("k", "k")}</div>{task.to === "Graph" && <><p>Alternativ: Tippe zuerst den Scheitelpunkt und dann einen weiteren Punkt auf das Koordinatensystem. Die Punkte rasten in halben Schritten ein.</p><Graph p={graphPoints.length === 2 && graphPoints[1][0] !== graphPoints[0][0] ? { h: graphPoints[0][0], k: graphPoints[0][1], a: (graphPoints[1][1] - graphPoints[0][1]) / (graphPoints[1][0] - graphPoints[0][0]) ** 2 } : { a: 0, h: 0, k: 100 }} onPoint={(x, y) => setGraphPoints(current => current.length >= 2 ? [[x, y]] : [...current, [x, y]])} /><p aria-live="polite">{graphPoints.map(([x, y], index) => `${index === 0 ? "Scheitelpunkt" : "Weiterer Punkt"}: (${format(x)} | ${format(y)})`).join("; ") || "Noch keine Punkte gewählt."}</p><button className="secondary-button" onClick={() => setGraphPoints([])}>Punkte löschen</button></>}</>}
      </> : <><h3>Eigenschaften bestimmen</h3><div className="parabel-fields">
        {settings.selected.includes("Scheitelpunkt") && <>{field("sh", "Scheitelpunkt x")}{field("sk", "Scheitelpunkt y")}</>}
        {settings.selected.includes("Symmetrieachse") && field("axis", "Symmetrieachse x =")}
        {settings.selected.includes("y-Achsenabschnitt") && <><fieldset><legend>Welche Antwortform gehört zum y-Achsenabschnitt?</legend>{[["value", "Nur der y-Wert"], ["point", "Ein Punkt mit x- und y-Wert"]].map(([value, label]) => <label key={value}><input type="radio" name="yStructure" checked={answers.yStructure === value} onChange={() => update("yStructure", value)} /> {label} </label>)}</fieldset>{field("y", "y-Achsenabschnitt y =")}</>}
        {settings.selected.includes("Steigung") && field("slope", "Steigung bei x = h + 1")}
        {settings.selected.includes("Nullstellen") && <><fieldset><legend>Welche Antwortform gehört zu den Nullstellen?</legend>{[["value", "Nur die x-Werte"], ["point", "Punkte mit x- und y-Wert"]].map(([value, label]) => <label key={value}><input type="radio" name="rootsStructure" checked={answers.rootsStructure === value} onChange={() => update("rootsStructure", value)} /> {label} </label>)}</fieldset>{field("roots", "Nullstellen: x-Werte mit Semikolon trennen; sonst „keine“ (irrationale Werte auf 3 Dezimalstellen runden)")}</>}
      </div>{settings.steps && settings.selected.includes("Nullstellen") && <div><p>Gleichung lösen: 0 = a · (x − h)² + k</p><p>{step === 0 ? "Welcher Schritt isoliert den quadratischen Term?" : "Subtrahiere k und teile durch a; ziehe anschließend die Wurzel und addiere h."}</p><button className="secondary-button" onClick={() => setStep(1)}>k subtrahieren und durch a teilen</button> <button className="secondary-button" onClick={() => setFeedback("Hinweis: Isoliere zuerst den quadratischen Term.")}>k addieren und mit a multiplizieren</button></div>}</>}
      <div className="parabel-actions"><button className="primary-button" onClick={check}>Prüfe</button><button className="secondary-button" onClick={() => setHint(!hint)}>Hinweis</button><button className="secondary-button" onClick={() => start(task.from, task.to)}>Neu</button><button className="secondary-button" onClick={() => setTask(null)}>Zurück</button></div>
      {hint && <p>Nutze S(h | k), die Symmetrie und f(x) = a · (x − h)² + k. Für Nullstellen setze f(x) = 0.</p>}<p role="status">{feedback}</p>
    </>}
  </div>;
}
