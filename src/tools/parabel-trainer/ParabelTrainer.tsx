import { useState } from "react";
import { defaultSettings, equation, format, generate, matches, matchesRoot, parseNumber, propertyClues, propertyNames, roots, valueAt, type Parabola, type Settings } from "./math";
import "./parabel.css";

type Representation = "Graph" | "Tabelle" | "Funktionsterm" | "Eigenschaft";
type Task = { from: Representation; to: Representation; parabola: Parabola; name: string; xs: number[]; property: number };
const routes: [Representation, Representation][] = [["Graph", "Tabelle"], ["Tabelle", "Graph"], ["Graph", "Funktionsterm"], ["Funktionsterm", "Graph"], ["Tabelle", "Funktionsterm"], ["Funktionsterm", "Tabelle"], ["Eigenschaft", "Funktionsterm"]];

function readSettings(): Settings {
  try {
    const encoded = new URLSearchParams(location.search).get("parabel");
    if (!encoded) return defaultSettings;
    const data = JSON.parse(atob(encoded)) as Settings;
    if (!["integer", "half", "decimal", "fraction"].includes(data.numbers) || !Array.isArray(data.selected)) return defaultSettings;
    return { ...defaultSettings, ...data, properties: false, steps: false, numbers: data.numbers === "fraction" ? "half" : data.numbers === "decimal" ? "integer" : data.numbers, selected: data.selected.filter(name => propertyNames.includes(name)) };
  } catch { return defaultSettings; }
}

function Graph({ p, xs, points = [], showCurve = true, hintPoint, onPoint, selectedPoint, onSelectPoint, onRemovePoint }: { p: Parabola; xs: number[]; points?: [number, number][]; showCurve?: boolean; hintPoint?: boolean; onPoint?: (x: number, y: number) => void; selectedPoint?: number | null; onSelectPoint?: (index: number) => void; onRemovePoint?: (index: number) => void }) {
  const values = xs.map(x => valueAt(p, x));
  const minX = Math.floor(Math.min(0, ...xs) - 1), maxX = Math.ceil(Math.max(1, ...xs) + 1);
  const minY = Math.floor(Math.min(0, ...values) - 1), maxY = Math.ceil(Math.max(1, ...values) + 1);
  const sx = (x: number) => 20 + (x - minX) * 260 / (maxX - minX);
  const sy = (y: number) => 280 - (y - minY) * 260 / (maxY - minY);
  const xStep = Math.max(1, Math.ceil((maxX - minX) / 8));
  const yStep = Math.max(1, Math.ceil((maxY - minY) / 8));
  const xTicks = Array.from({ length: Math.floor(maxX / xStep) - Math.ceil(minX / xStep) + 1 }, (_, i) => Math.ceil(minX / xStep) * xStep + i * xStep);
  const yTicks = Array.from({ length: Math.floor(maxY / yStep) - Math.ceil(minY / yStep) + 1 }, (_, i) => Math.ceil(minY / yStep) * yStep + i * yStep);
  const curve = Array.from({ length: 301 }, (_, i) => { const x = minX + i * (maxX - minX) / 300; return `${sx(x)},${sy(valueAt(p, x))}`; }).join(" ");
  const selected = hintPoint ? [[xs[0], valueAt(p, xs[0])] as [number, number], ...points] : points;
  return <svg className="parabel-graph" viewBox="0 0 300 300" onClick={onPoint ? event => { const bounds = event.currentTarget.getBoundingClientRect(); const x = minX + ((event.clientX - bounds.left) * 300 / bounds.width - 20) * (maxX - minX) / 260; const y = minY + (280 - (event.clientY - bounds.top) * 300 / bounds.height) * (maxY - minY) / 260; onPoint(Math.round(x * 2) / 2, Math.round(y * 2) / 2); } : undefined} role="img" aria-label="Koordinatensystem mit Parabel und Einheitsmarkierungen">
    <defs><clipPath id="parabel-clip"><rect x="20" y="20" width="260" height="260" /></clipPath></defs>
    {xTicks.map(x => <g key={x}><line x1={sx(x)} x2={sx(x)} y1="20" y2="280" className="chart-gridline" /><text x={sx(x)} y="295" textAnchor="middle" fill="currentColor" fontSize="8">{format(x)}</text></g>)}
    {yTicks.map(y => { return <g key={y}><line x1="20" x2="280" y1={sy(y)} y2={sy(y)} className="chart-gridline" /><text x="19" y={sy(y)} textAnchor="end" fill="currentColor" fontSize="8">{format(y)}</text></g>; })}
    <line x1="20" x2="280" y1={sy(0)} y2={sy(0)} stroke="currentColor" /><line x1={sx(0)} x2={sx(0)} y1="20" y2="280" stroke="currentColor" />
    <path d={`M 274 ${sy(0)-4} L 280 ${sy(0)} L 274 ${sy(0)+4} M ${sx(0)-4} 26 L ${sx(0)} 20 L ${sx(0)+4} 26`} fill="none" stroke="currentColor" />
    <line x1={sx(1)} x2={sx(1)} y1={sy(0)-4} y2={sy(0)+4} stroke="currentColor" /><line x1={sx(0)-4} x2={sx(0)+4} y1={sy(1)} y2={sy(1)} stroke="currentColor" />
    <text x={sx(1)} y={sy(0)+16} fill="currentColor">1</text><text x={sx(0)+5} y={sy(1)} fill="currentColor">1</text><text x="282" y={sy(0)-5} fill="currentColor">x</text><text x={sx(0)+5} y="16" fill="currentColor">y</text>
    {showCurve && <polyline points={curve} className="chart-curve" clipPath="url(#parabel-clip)" />}
    {hintPoint && <path d={`M ${sx(xs[0])} ${sy(0)} L ${sx(xs[0])} ${sy(valueAt(p, xs[0]))} L ${sx(0)} ${sy(valueAt(p, xs[0]))}`} fill="none" stroke="currentColor" strokeDasharray="4 3" />}
    {selected.map(([x, y], i) => <g key={i} onClick={onSelectPoint ? event => { event.stopPropagation(); onSelectPoint(i); } : undefined} onDoubleClick={onRemovePoint ? event => { event.stopPropagation(); onRemovePoint(i); } : undefined}>
      {onSelectPoint && <circle cx={sx(x)} cy={sy(y)} r="12" fill="transparent" />}
      <path d={`M ${sx(x)-5} ${sy(y)-5} l 10 10 m -10 0 l 10 -10`} stroke="currentColor" strokeWidth={selectedPoint === i ? 4 : 2} pointerEvents="none" />
    </g>)}
  </svg>;
}
function Table({ task, display }: { task: Task; display: (n: number) => string }) { return <div className="parabel-table"><table><caption>Wertetabelle</caption><tbody><tr><th scope="row">x</th>{task.xs.map(x => <td key={x}>{display(x)}</td>)}</tr><tr><th scope="row">{task.name}(x)</th>{task.xs.map(x => <td key={x}>{display(valueAt(task.parabola, x))}</td>)}</tr></tbody></table></div>; }
function Field({ label, value, onChange, invalid, placeholder }: { label: string; value: string; onChange: (value: string) => void; invalid?: boolean; placeholder?: string }) { return <label className="parabel-field">{label}<input value={value} onChange={event => onChange(event.target.value)} aria-invalid={invalid || undefined} placeholder={placeholder} /></label>; }
function expressionMatches(value: string, shift: number) {
  const normalized = value.replace(/\s/g, "").replace(/−/g, "-");
  if (normalized === "x") return shift === 0;
  const match = /^x([+-])(.+)$/.exec(normalized);
  if (!match) return false;
  const amount = parseNumber(match[2]);
  return Number.isFinite(amount) && Math.abs((match[1] === "-" ? amount : -amount) - shift) < 0.001;
}

export default function ParabelTrainer() {
  const [settings, setSettings] = useState(readSettings);
  const [colorToken] = useState(() => new URLSearchParams(location.search).get("farbe") ?? "");
  const hue = Array.from(colorToken).reduce((hash, character) => (hash * 31 + character.charCodeAt(0)) % 360, 0);
  const [task, setTask] = useState<Task | null>(null);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [invalid, setInvalid] = useState<string[]>([]);
  const [feedback, setFeedback] = useState("");
  const [hint, setHint] = useState(false);
  const [phase, setPhase] = useState<"task" | "properties">("task");
  const [link, setLink] = useState("");
  const [scaffolding, setScaffolding] = useState(false);
  const [step, setStep] = useState(0);
  const [stepChoice, setStepChoice] = useState("");
  const [graphPoints, setGraphPoints] = useState<[number, number][]>([]);
  const [selectedPoint, setSelectedPoint] = useState<number | null>(null);
  const movePoint = (dx: number, dy: number) => {
    if (selectedPoint === null) return;
    setGraphPoints(current => current.map(([x, y], index) => index === selectedPoint ? [x + dx, y + dy] : [x, y]));
  };
  const update = (key: string, value: string) => { setAnswers(current => ({ ...current, [key]: value })); setInvalid(current => current.filter(item => item !== key)); };
  const start = (from: Representation, to: Representation) => {
    const parabola = generate(settings);
    const left = Math.random() < 0.5 ? 3 : 4, right = Math.random() < 0.5 ? 3 : 4;
    const names = ["f", "f", "f", "g", "h"];
    setTask({ from, to, parabola, name: names[Math.floor(Math.random() * names.length)], xs: Array.from({ length: left + right + 1 }, (_, i) => parabola.h - left + i), property: Math.floor(Math.random() * propertyClues(parabola).length) });
    setAnswers({}); setInvalid([]); setFeedback(""); setHint(false); setPhase("task"); setScaffolding(false); setStep(0); setStepChoice(""); setGraphPoints([]); setSelectedPoint(null);
  };
  const makeLink = () => { const url = new URL(location.href); url.searchParams.set("parabel", btoa(JSON.stringify(settings))); url.searchParams.set("farbe", Math.random().toString(36).slice(2, 10)); setLink(url.toString()); };
  const check = () => {
    if (!task) return;
    const p = task.parabola, errors: string[] = [];
    const verify = (key: string, valid: boolean) => { if (!valid) errors.push(key); };
    if (phase === "task") {
      if (task.to === "Tabelle") task.xs.forEach(x => verify(`x${x}`, matches(answers[`x${x}`] ?? "", valueAt(p, x))));
      else if (task.to === "Graph" && (task.from === "Funktionsterm" || graphPoints.length > 0)) {
        const [vertex, point] = graphPoints;
        verify("graph", graphPoints.length === 2 && Math.abs(vertex[0] - p.h) < 0.001 && Math.abs(vertex[1] - p.k) < 0.001 && Math.abs(point[0] - p.h) > 0.001 && Math.abs(point[1] - valueAt(p, point[0])) < 0.001);
      } else {
        if (task.to === "Graph" && !settings.scaled && !settings.reflected && !settings.horizontal && !settings.vertical) verify("graph", false);
        if (settings.scaled || settings.reflected) verify("a", matches(answers.a ?? "", p.a));
        if (settings.horizontal) verify("expression", expressionMatches(answers.expression ?? "", p.h));
        if (settings.vertical) verify("k", matches(answers.k ?? "", p.k));
      }
      if (!errors.length && settings.properties && settings.selected.length) { setInvalid([]); setPhase("properties"); setFeedback("Richtig! Bestimme nun die ausgewählten Eigenschaften."); return; }
    } else {
      if (settings.selected.includes("Scheitelpunkt")) { verify("sh", matches(answers.sh ?? "", p.h)); verify("sk", matches(answers.sk ?? "", p.k)); }
      if (settings.selected.includes("Symmetrieachse")) verify("axis", matches(answers.axis ?? "", p.h));
      if (settings.selected.includes("y-Achsenabschnitt")) {
        const answer = (answers.y ?? "").trim();
        const point = /^\(\s*(.*?)\s*\|\s*(.*?)\s*\)$/.exec(answer);
        verify("y", point ? matches(point[1], 0) && matches(point[2], valueAt(p, 0)) : matches(answer.replace(/^y\s*=\s*/i, ""), valueAt(p, 0)));
      }
      if (settings.selected.includes("Steigung")) { verify("slopeLeft", answers.slopeLeft === (p.a > 0 ? "fallend" : "steigend")); verify("slopeRight", answers.slopeRight === (p.a > 0 ? "steigend" : "fallend")); verify("slopeX", matches(answers.slopeX ?? "", p.h)); }
      if (settings.selected.includes("Nullstellen")) {
        const expected = roots(p);
        const entered = (answers.roots ?? "").split(";").map(value => value.trim());
        const validRoot = (entry: string, root: number) => {
          const point = /^\(\s*(.*?)\s*\|\s*(.*?)\s*\)$/.exec(entry);
          return point ? matchesRoot(point[1], root, settings.rootMode) && matches(point[2], 0) : matchesRoot(entry.replace(/^x(?:_?\d+)?\s*=\s*/i, ""), root, settings.rootMode);
        };
        verify("roots", expected.length === 0 ? (answers.roots ?? "").trim().toLowerCase() === "keine" : entered.length === expected.length && expected.every(root => entered.some(value => validRoot(value, root))));
      }
    }
    setInvalid(errors); setFeedback(errors.length ? "Noch nicht richtig. Überprüfe die rot markierten Eingaben und nutze bei Bedarf den Hinweis." : "Richtig! Gut gemacht.");
  };
  const p = task?.parabola;
  const display = format;
  const field = (key: string, label: string, placeholder?: string) => (
    <Field key={key} label={label} value={answers[key] ?? ""} onChange={value => update(key, value)} invalid={invalid.includes(key)} placeholder={placeholder} />
  );
  const direction = (key: string) => <label className="parabel-field"><span className="visually-hidden">Richtung des Graphen</span><select aria-invalid={invalid.includes(key) || undefined} value={answers[key] ?? ""} onChange={e => update(key, e.target.value)}><option value="">Bitte wählen</option><option>fallend</option><option>steigend</option></select></label>;
  return <div className="sim-content parabel-trainer" style={colorToken ? { background: `color-mix(in srgb, hsl(${hue} 60% 50%) 8%, transparent)` } : undefined}>
    <p>Wähle eine Darstellung und das Ziel. Gib Zahlen als Dezimalzahl ein.</p>
    {!task ? <><details open><summary>Einstellungen</summary>
      <div className="parabel-options">{([["horizontal", "Horizontal verschieben"], ["vertical", "Vertikal verschieben"], ["reflected", "Nach oben oder unten geöffnet"], ["scaled", "Strecken oder stauchen"]] as const).map(([key, label]) => <label key={key}><input type="checkbox" checked={settings[key]} onChange={e => setSettings({ ...settings, [key]: e.target.checked })} /> {label}</label>)}</div>
      <fieldset><legend>Zahlenbereich</legend>{([["integer", "Ganze Zahlen"], ["half", "Halbe Schritte"]] as const).map(([value, label]) => <label key={value}><input type="radio" name="numbers" checked={settings.numbers === value} onChange={() => setSettings({ ...settings, numbers: value })} /> {label} </label>)}</fieldset>
      {settings.properties && <fieldset><legend>Nullstellen bestimmen</legend>{([["symbolic", "symbolisch"], ["approximate", "näherungsweise"]] as const).map(([value, label]) => <label key={value}><input type="radio" name="rootMode" checked={settings.rootMode === value} onChange={() => setSettings({ ...settings, rootMode: value })} /> {label} </label>)}</fieldset>}
      {settings.properties && <fieldset><legend>Eigenschaften</legend>{propertyNames.map(name => <label key={name}><input type="checkbox" checked={settings.selected.includes(name)} onChange={e => setSettings({ ...settings, selected: e.target.checked ? [...settings.selected, name] : settings.selected.filter(item => item !== name) })} /> {name} </label>)}</fieldset>}
      <button className="secondary-button" onClick={makeLink}>Link zu diesen Einstellungen erstellen</button>{link && <label className="parabel-field">Link zum Kopieren<input readOnly value={link} onFocus={e => e.currentTarget.select()} /></label>}</details>
      <h2>Aufgabe wählen</h2><div className="parabel-routes">{routes.map(([from, to]) => <button className="secondary-button" key={`${from}-${to}`} onClick={() => start(from, to)}>{from} → {to}</button>)}</div><button className="primary-button" onClick={() => start(...routes[Math.floor(Math.random() * routes.length)])}>Zufällig</button></> : p && <>
      <h2>{task.from} → {task.to}</h2>
      {task.from === "Graph" && <Graph p={p} xs={task.xs} hintPoint={hint && phase === "task" && task.to === "Tabelle"} />}{task.from === "Tabelle" && <Table task={task} display={display} />}{task.from === "Funktionsterm" && <p className="formula-strip">{equation(p, task.name, display)}</p>}
      {task.from === "Eigenschaft" && <p>{propertyClues(p, display)[task.property]}</p>}
      {phase === "properties" && task.to === "Funktionsterm" && <p className="formula-strip">{equation(p, task.name, display)}</p>}
      {phase === "task" ? <><h3>{task.to === "Tabelle" ? "Ergänze die Wertetabelle" : task.to === "Graph" ? "Bestimme den Graphen" : "Bestimme die Scheitelpunktform"}</h3>
        {task.to === "Tabelle" ? <div className="parabel-table"><table><tbody><tr><th scope="row">x</th>{task.xs.map(x => <td key={x}>{format(x)}</td>)}</tr><tr><th scope="row">{task.name}(x)</th>{task.xs.map(x => <td key={x}>{field(`x${x}`, `${task.name}(${format(x)})`)}</td>)}</tr></tbody></table></div> : <>{task.from !== "Funktionsterm" && <div className="parabel-formula"><span>{task.name}(x) = </span>{(settings.scaled || settings.reflected) && <>{field("a", "Faktor a")}<span> · </span></>}{settings.horizontal ? <><span>(</span>{field("expression", "Term mit x", "x−")}<span>)²</span></> : <span>x²</span>}{settings.vertical && <><span> + </span>{field("k", "Verschiebung e")}</>}</div>}{task.to === "Graph" && <><p>{task.from === "Funktionsterm" ? "Tippe" : "Alternativ: Tippe"} zuerst den Scheitelpunkt und dann einen weiteren Punkt auf das Koordinatensystem. Die Punkte rasten in Schritten von 0,5 ein. Wähle einen Punkt und verschiebe ihn mit den Pfeiltasten oder den Pfeilknöpfen. Ein Doppelklick entfernt ihn.</p><div onPointerDown={event => event.currentTarget.focus()} onKeyDown={event => {
          const directions: Record<string, [number, number]> = { ArrowLeft: [-0.5, 0], ArrowRight: [0.5, 0], ArrowUp: [0, 0.5], ArrowDown: [0, -0.5] };
          const direction = directions[event.key];
          if (direction && selectedPoint !== null) { event.preventDefault(); movePoint(...direction); }
        }} tabIndex={0} aria-label="Koordinatensystem: ausgewählten Punkt mit Pfeiltasten verschieben">
          <Graph p={p} xs={task.xs} points={graphPoints} showCurve={false} selectedPoint={selectedPoint} onSelectPoint={setSelectedPoint} onRemovePoint={index => { setGraphPoints(current => current.filter((_, i) => i !== index)); setSelectedPoint(null); }} onPoint={(x, y) => { setSelectedPoint(graphPoints.length >= 2 ? 0 : graphPoints.length); setGraphPoints(current => current.length >= 2 ? [[x, y]] : [...current, [x, y]]); }} />
        </div><div className="parabel-actions" aria-label="Punkt auswählen">{graphPoints.map(([x, y], index) => <button key={index} className="secondary-button" aria-pressed={selectedPoint === index} onClick={() => setSelectedPoint(index)}>{index === 0 ? "Scheitelpunkt" : "Weiterer Punkt"}: ({format(x)} | {format(y)})</button>)}</div><div className="parabel-actions" aria-label="Punkt verschieben">{([[-0.5, 0, "←", "links"], [0, 0.5, "↑", "oben"], [0, -0.5, "↓", "unten"], [0.5, 0, "→", "rechts"]] as const).map(([dx, dy, arrow, label]) => <button key={label} className="secondary-button" disabled={selectedPoint === null} aria-label={`Punkt nach ${label} verschieben`} onClick={() => movePoint(dx, dy)}>{arrow}</button>)}</div><div className="parabel-fields">{field("pointX", "Punkt x")}{field("pointY", "Punkt y")}<button className="secondary-button" onClick={() => {
          const x = parseNumber(answers.pointX ?? ""), y = parseNumber(answers.pointY ?? "");
          if (!Number.isFinite(x) || !Number.isFinite(y)) { setInvalid(["pointX", "pointY"]); return; }
          setSelectedPoint(graphPoints.length >= 2 ? 0 : graphPoints.length);
          setGraphPoints(current => current.length >= 2 ? [[x, y]] : [...current, [x, y]]);
          setInvalid([]);
        }}>Punkt hinzufügen</button></div><p aria-live="polite" className={invalid.includes("graph") ? "parabel-error" : undefined}>{graphPoints.map(([x, y], index) => `${index === 0 ? "Scheitelpunkt" : "Weiterer Punkt"}: (${format(x)} | ${format(y)})`).join("; ") || "Noch keine Punkte gewählt."}</p><button className="secondary-button" onClick={() => { setGraphPoints([]); setSelectedPoint(null); }}>Punkte löschen</button></>}</>}
      </> : <><h3>Eigenschaften bestimmen</h3><div className="parabel-fields">
        {settings.selected.includes("Scheitelpunkt") && <>{field("sh", "Scheitelpunkt x")}{field("sk", "Scheitelpunkt y")}</>}{settings.selected.includes("Symmetrieachse") && field("axis", "Symmetrieachse x =")}
        {settings.selected.includes("y-Achsenabschnitt") && field("y", "y-Achsenabschnitt: y = … oder (… | …)")}
        {settings.selected.includes("Steigung") && <div>Für x ≤ {field("slopeX", "Grenze x")} ist der Graph {direction("slopeLeft")}, für x ≥ {answers.slopeX || "…"} ist der Graph {direction("slopeRight")}.</div>}
        {settings.selected.includes("Nullstellen") && field("roots", `Nullstellen: x = … oder (… | …); mehrere mit Semikolon trennen, sonst „keine“ (${settings.rootMode === "symbolic" ? "z. B. √7 oder -√7" : "auf 3 Dezimalstellen runden"})`)}
      </div>{settings.selected.includes("Nullstellen") && !settings.steps && <button className="secondary-button" onClick={() => setScaffolding(true)}>Schrittweise Hilfe anzeigen</button>}{(settings.steps || scaffolding) && settings.selected.includes("Nullstellen") && <div><h4>Nullstellen schrittweise bestimmen</h4><p>Ausgangsgleichung: 0 = {equation(p, task.name, display).split(" = ")[1]}</p>{step === 0 && <><p>Welcher Schritt isoliert den quadratischen Term?</p><label>Rechenschritt <select value={stepChoice} onChange={event => setStepChoice(event.target.value)}><option value="">Bitte wählen</option><option value="correct">e subtrahieren und durch a teilen</option><option value="wrong">e addieren und mit a multiplizieren</option></select></label><button className="secondary-button" onClick={() => { if (stepChoice === "correct") { setStep(1); setFeedback(""); } else setFeedback("Dieser Rechenschritt ist noch nicht richtig."); }}>Schritt wählen</button></>}{step === 1 && <><p>Gib beide Seiten nach diesem Schritt ein: (x − d)² = …</p>{field("stepLeft", "Linke Seite, z. B. (x-2)²")}{field("stepRight", "Rechte Seite")}<button className="secondary-button" onClick={() => { const left = (answers.stepLeft ?? "").replace(/\s/g, "").replace(/\^2$/, "²"); const term = left.endsWith("²") ? left.slice(0, -1).replace(/^\(|\)$/g, "") : ""; if (expressionMatches(term, p.h) && matches(answers.stepRight ?? "", -p.k / p.a)) { setStep(2); setFeedback(""); } else setFeedback("Überprüfe beide Seiten des Schritts."); }}>Seiten prüfen</button></>}{step === 2 && <><p>{-p.k / p.a < 0 ? "Die rechte Seite ist negativ. Es gibt keine reellen Nullstellen." : "Welcher Schritt führt zu den Nullstellen?"}</p>{-p.k / p.a >= 0 && <><label>Rechenschritt <select value={stepChoice === "correct" ? "" : stepChoice} onChange={event => setStepChoice(event.target.value)}><option value="">Bitte wählen</option><option value="root">Wurzel ziehen und d addieren</option><option value="wrong">Quadrieren und d subtrahieren</option></select></label><button className="secondary-button" onClick={() => { if (stepChoice === "root") { setStep(3); setFeedback(""); } else setFeedback("Dieser Rechenschritt ist noch nicht richtig."); }}>Schritt wählen</button></>}</>}{step === 3 && <><p>Gib beide Seiten der Lösung ein. Trenne mehrere Werte mit Semikolon.</p>{field("stepFinalLeft", "Linke Seite")}{field("stepFinalRight", "Rechte Seite") }<button className="secondary-button" onClick={() => { const entered = (answers.stepFinalRight ?? "").split(";"); const expected = roots(p); if ((answers.stepFinalLeft ?? "").trim() === "x" && entered.length === expected.length && expected.every(root => entered.some(value => matchesRoot(value, root, settings.rootMode)))) setFeedback("Beide Seiten stimmen."); else setFeedback("Überprüfe beide Seiten des Schritts."); }}>Seiten prüfen</button></>}</div>}</>}
      <div className="parabel-actions"><button className="primary-button" onClick={check}>Prüfe</button><button className="secondary-button" onClick={() => setHint(!hint)}>Hinweis</button><button className="secondary-button" onClick={() => start(task.from, task.to)}>Neu</button><button className="secondary-button" onClick={() => setTask(null)}>Zurück</button></div>
      {hint && <p>{phase === "properties" ? "Der Scheitelpunkt S(d | e) bestimmt die Symmetrieachse und den Wechsel zwischen steigend und fallend. Für Nullstellen setze den Funktionswert gleich null." : task.from === "Graph" && task.to === "Tabelle" ? `Der markierte Punkt hat die Koordinaten (${format(task.xs[0])} | ${format(valueAt(p, task.xs[0]))}). Lies zuerst x auf der waagerechten und dann den Funktionswert auf der senkrechten Achse ab.` : task.to === "Tabelle" ? "Setze jeden x-Wert in die Funktionsgleichung ein und berechne den zugehörigen Funktionswert." : task.to === "Graph" ? "Markiere den Scheitelpunkt S(d | e) und berechne einen weiteren Punkt." : task.from === "Tabelle" ? "Suche gleiche Funktionswerte auf beiden Seiten der Symmetrieachse. Daraus erhältst du d; der Funktionswert am Scheitel ist e. Verwende einen weiteren Tabellenwert für a." : task.from === "Eigenschaft" ? "Nutze die Angaben zur Symmetrieachse oder zum Verlauf, um d zu bestimmen. Setze d, e und den Streckfaktor in die Scheitelpunktform ein." : "Lies den Scheitelpunkt S(d | e) ab. Setze einen weiteren Punkt ein, um a zu bestimmen: a = (y − e) / (x − d)²."}</p>}<p role="status">{feedback}</p>
    </>}
  </div>;
}
