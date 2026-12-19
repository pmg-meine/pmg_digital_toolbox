import { useEffect, useRef, useState } from 'react';
import { EditorState } from '@codemirror/state';
import { EditorView, keymap, lineNumbers } from '@codemirror/view';
import { defaultKeymap, history, historyKeymap, indentWithTab } from '@codemirror/commands';
import { sql, PostgreSQL } from '@codemirror/lang-sql';
import { defaultHighlightStyle, syntaxHighlighting } from '@codemirror/language';
import type { PGliteInterface, Results } from '@electric-sql/pglite';
import { initialize, quoteIdentifier, reset, schema, storageName, type Column } from './database';
import { scenarios } from './scenarios';
import { scenarioFromSearch, scenarioUrl } from './navigation';
import './sql-explorer.css';

function Editor({ value, onChange, onRun }: { value: string; onChange: (value: string) => void; onRun: () => void }) {
  const element = useRef<HTMLDivElement>(null);
  const view = useRef<EditorView | null>(null);
  const run = useRef(onRun);
  run.current = onRun;
  useEffect(() => {
    if (!element.current) return;
    const editor = new EditorView({ parent: element.current, state: EditorState.create({ doc: value, extensions: [lineNumbers(), history(), sql({ dialect: PostgreSQL }), syntaxHighlighting(defaultHighlightStyle), keymap.of([{ key: 'Mod-Enter', run: () => { run.current(); return true; } }, ...defaultKeymap, ...historyKeymap, indentWithTab]), EditorView.lineWrapping, EditorView.updateListener.of(update => { if (update.docChanged) onChange(update.state.doc.toString()); }), EditorView.contentAttributes.of({ 'aria-label': 'SQL-Editor' })] }) });
    view.current = editor;
    return () => { editor.destroy(); view.current = null; };
  }, []);
  useEffect(() => { const editor = view.current; if (editor && editor.state.doc.toString() !== value) editor.dispatch({ changes: { from: 0, to: editor.state.doc.length, insert: value } }); }, [value]);
  return <div ref={element} className="sql-editor" />;
}

function ResultTable({ result }: { result: Results }) {
  const rows = result.rows as unknown as unknown[][];
  return <><p>{rows.length === 0 ? 'Keine Datensätze gefunden.' : `${rows.length} Datensätze gefunden.`}{rows.length > 200 && ` Angezeigt: 200 von ${rows.length}.`}</p><div className="sql-table-scroll"><table><thead><tr>{result.fields.map((field, index) => <th key={index}>{field.name}</th>)}</tr></thead><tbody>{rows.slice(0, 200).map((row, index) => <tr key={index}>{row.map((value, column) => <td key={column}>{value === null ? <em>NULL</em> : value === '' ? <em>„“</em> : value instanceof Date ? value.toISOString() : typeof value === 'object' ? JSON.stringify(value) : String(value)}</td>)}</tr>)}</tbody></table></div></>;
}

function openResults(results: Results[], elapsed: number) {
  const tab = window.open('', '_blank');
  if (!tab) {
    window.alert('Der neue Tab konnte nicht geöffnet werden. Bitte erlaube Pop-ups für diese Seite.');
    return;
  }
  tab.opener = null;
  const doc = tab.document;
  doc.title = 'SQL-Abfrageergebnis';
  const heading = doc.createElement('h1');
  heading.textContent = 'SQL-Abfrageergebnis';
  doc.body.append(heading);
  results.forEach((result, index) => {
    const title = doc.createElement('h2');
    title.textContent = `Ergebnis ${index + 1}`;
    doc.body.append(title);
    const summary = doc.createElement('p');
    summary.textContent = result.fields.length ? `${result.rows.length} Datensätze gefunden.` : `Abfrage erfolgreich ausgeführt. ${result.affectedRows ?? 0} Datensätze betroffen.`;
    doc.body.append(summary);
    if (!result.fields.length) return;
    const table = doc.createElement('table');
    const header = table.createTHead().insertRow();
    result.fields.forEach(field => { const cell = doc.createElement('th'); cell.textContent = field.name; header.append(cell); });
    const body = table.createTBody();
    (result.rows as unknown as unknown[][]).forEach(row => {
      const tr = body.insertRow();
      row.forEach(value => { const cell = tr.insertCell(); cell.textContent = value === null ? 'NULL' : value === '' ? '„“' : value instanceof Date ? value.toISOString() : typeof value === 'object' ? JSON.stringify(value) : String(value); });
    });
    doc.body.append(table);
  });
  const duration = doc.createElement('p');
  duration.textContent = `Dauer: ${elapsed.toFixed(0)} ms`;
  doc.body.append(duration);
  const style = doc.createElement('style');
  style.textContent = 'body { font: 16px system-ui, sans-serif; margin: 2rem; } table { border-collapse: collapse; } th, td { border: 1px solid #888; padding: .4rem .6rem; text-align: left; }';
  doc.head.append(style);
}

function TablePreview({ result, table, page, total, busy, onPage, onClose }: { result: Results; table: string; page: number; total: number; busy: boolean; onPage: (page: number) => void; onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    dialog.current?.showModal();
  }, []);

  return <dialog ref={dialog} className="sql-preview-dialog" aria-labelledby="sql-preview-title" onClose={onClose} onCancel={event => { if (busy) event.preventDefault(); }}>
    <h2 id="sql-preview-title">Vorschau: {table}</h2>
    <p>Seite {page + 1} von {Math.max(1, Math.ceil(total / 100))} · {total} Datensätze insgesamt</p>
    <ResultTable result={result} />
    <div><button type="button" disabled={busy || page === 0} onClick={() => onPage(page - 1)}>Vorherige Seite</button> <button type="button" disabled={busy || (page + 1) * 100 >= total} onClick={() => onPage(page + 1)}>Nächste Seite</button></div>
    <form method="dialog"><button type="submit" disabled={busy}>Schließen</button></form>
  </dialog>;
}

type HistoryItem = { query: string; success?: boolean; detail?: string };

function QueryHistory({ items, onSelect, onClear }: { items: HistoryItem[]; onSelect: (query: string) => void; onClear: () => void }) {
  const list = useRef<HTMLDivElement>(null);

  useEffect(() => { if (list.current) list.current.scrollTop = list.current.scrollHeight; }, [items]);

  return <details onToggle={event => {
    if (event.currentTarget.open && list.current) list.current.scrollTop = list.current.scrollHeight;
  }}>
    <summary>Abfrageverlauf</summary>
    {items.length === 0 ? <p>Der Verlauf ist leer.</p> : <>
      <div className="sql-history-list" ref={list} aria-label="Bisherige Abfragen">
        {[...items].reverse().map((item, index) => <button className={`sql-history-item ${item.success === undefined ? '' : item.success ? 'sql-history-success' : 'sql-history-error'}`} type="button" key={index} onClick={() => onSelect(item.query)} title={[item.query, item.detail].filter(Boolean).join(' — ')}><code>{item.query}</code>{item.detail && <span>{item.detail}</span>}</button>)}
      </div>
      <button type="button" onClick={onClear}>Verlauf löschen</button>
    </>}
  </details>;
}

export default function SqlExplorer() {
  const [storageMode, setStorageMode] = useState<'temporary' | 'persistent'>('temporary');
  const [scenarioId, setScenarioId] = useState(() => scenarioFromSearch(window.location.search, scenarios.map(item => item.id)));
  const scenario = scenarios.find(item => item.id === scenarioId) ?? scenarios[0];
  const [database, setDatabase] = useState<PGliteInterface | null>(null);
  const [columns, setColumns] = useState<Column[]>([]);
  const [selected, setSelected] = useState('');
  const [preview, setPreview] = useState<Results | null>(null);
  const [previewPage, setPreviewPage] = useState(0);
  const [previewTotal, setPreviewTotal] = useState(0);
  const [previewTable, setPreviewTable] = useState<{ name: string; schema: string } | null>(null);
  const [query, setQuery] = useState(scenario.example);
  const [results, setResults] = useState<Results[]>([]);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState('Datenbank wird geladen …');
  const [initializing, setInitializing] = useState(true);
  const [elapsed, setElapsed] = useState(0);
  const [historyItems, setHistoryItems] = useState<HistoryItem[]>([]);
  const key = storageName(import.meta.env.BASE_URL, scenario);

  useEffect(() => {
    function restoreScenario() {
      setScenarioId(scenarioFromSearch(window.location.search, scenarios.map(item => item.id)));
    }
    window.addEventListener('popstate', restoreScenario);
    return () => window.removeEventListener('popstate', restoreScenario);
  }, []);

  useEffect(() => {
    window.history.replaceState(window.history.state, '', scenarioUrl(window.location.href, scenarioId));
  }, [scenarioId]);

  useEffect(() => {
    let cancelled = false;
    let connection: PGliteInterface | null = null;
    setInitializing(true); setDatabase(null); setColumns([]); setPreview(null); setSelected(''); setResults([]); setError(''); setBusy('Datenbank wird geladen …'); setQuery(scenario.example);
    try {
      const saved: (string | HistoryItem)[] = JSON.parse(storageMode === 'persistent' ? localStorage.getItem(`${key}:history`) || '[]' : '[]');
      setHistoryItems(saved.map(item => typeof item === 'string' ? { query: item } : item));
    } catch { setHistoryItems([]); }
    (async () => {
      try {
        const { PGliteWorker } = await import('@electric-sql/pglite/worker');
        connection = await PGliteWorker.create(new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' }), storageMode === 'persistent' ? { dataDir: `idb://${key}`, id: key } : {});
        await initialize(connection, scenario);
        const discovered = await schema(connection);
        if (!cancelled) { setColumns(discovered); setDatabase(connection); setBusy(''); setInitializing(false); }
        else await connection.close();
      } catch (problem) { if (!cancelled) { setError(String(problem)); setBusy(''); setInitializing(false); } if (connection) await connection.close(); }
    })();
    return () => { cancelled = true; if (connection) void connection.close(); };
  }, [key, storageMode]);

  async function runQuery() {
    if (!database || busy || !query.trim()) return;
    setBusy('Abfrage wird ausgeführt …'); setError(''); setResults([]);
    function saveHistory(item: HistoryItem) {
      const nextHistory = [item, ...historyItems].slice(0, 50);
      setHistoryItems(nextHistory);
      try { if (storageMode === 'persistent') localStorage.setItem(`${key}:history`, JSON.stringify(nextHistory)); } catch { /* Storage may be disabled. */ }
    }
    const start = performance.now();
    try {
      const output = await database.exec(query, { rowMode: 'array' });
      setElapsed(performance.now() - start); setResults(output);
      const count = output.reduce((total, result) => total + (result.fields.length ? result.rows.length : (result.affectedRows ?? 0)), 0);
      saveHistory({ query, success: true, detail: `${count} Datensätze` });
    } catch (problem) {
      const message = problem instanceof Error ? problem.message : String(problem);
      setError(message);
      saveHistory({ query, success: false, detail: message });
    }
    finally {
      try { setColumns(await schema(database)); setPreview(null); } catch { /* The query may have changed the schema. */ }
      setBusy('');
    }
  }
  async function showTable(table: string, tableSchema: string, page = 0) {
    if (!database || busy) return;
    setSelected(`${tableSchema}.${table}`); setBusy('Vorschau wird geladen …'); setError('');
    try {
      const qualifiedTable = `${quoteIdentifier(tableSchema)}.${quoteIdentifier(table)}`;
      const count = await database.query<{ total: string }>(`SELECT COUNT(*) AS total FROM ${qualifiedTable}`);
      const total = Number(count.rows[0].total);
      const validPage = Math.min(page, Math.max(0, Math.ceil(total / 100) - 1));
      const result = await database.query<Record<string, unknown>>(`SELECT * FROM ${qualifiedTable} LIMIT 100 OFFSET $1`, [validPage * 100], { rowMode: 'array' });
      setPreviewTable({ name: table, schema: tableSchema });
      setPreviewTotal(total); setPreviewPage(validPage); setPreview(result);
    }
    catch (problem) { setError(String(problem)); setPreview(null); }
    finally { setBusy(''); }
  }
  async function resetDatabase() {
    if (!database || busy || !window.confirm(`Datenbank „${scenario.name}“ wirklich zurücksetzen? Alle Änderungen an diesem Szenario gehen verloren.`)) return;
    setBusy('Datenbank wird zurückgesetzt …'); setError('');
    try { await reset(database, scenario); setColumns(await schema(database)); setPreview(null); setSelected(''); setResults([]); }
    catch (problem) { setError(String(problem)); }
    finally { setBusy(''); }
  }
  const tables = Array.from(new Map(columns.map(column => [`${column.table_schema}.${column.table_name}`, column])).values());
  if (initializing) {
    return <div className="sql-loading" role="status" aria-live="polite">
      <div className="sql-loading-spinner" aria-hidden="true" />
      <h2>Datenbank wird vorbereitet …</h2>
      <p>Der SQL Explorer lädt die Datenbank. Das kann beim ersten Öffnen einen Moment dauern.</p>
      <p>Bitte warte, bis die Datenbank bereit ist.</p>
    </div>;
  }
  return <div className="sql-workbench">
    <fieldset className="sql-storage"><legend>Wie möchtest du mit deiner Datenbank arbeiten?</legend>
      <label className="sql-storage-option"><input type="radio" name="storage-mode" checked={storageMode === 'temporary'} onChange={() => { if (storageMode === 'persistent' && window.confirm('Zur temporären Datenbank wechseln? Der aktuelle Editorinhalt und Verlauf werden verworfen. Gespeicherte Daten bleiben erhalten.')) setStorageMode('temporary'); }} /> Temporär arbeiten</label>
      <p>Änderungen und Abfragen gehen beim Neuladen oder Schließen verloren.</p>
      <label className="sql-storage-option"><input type="radio" name="storage-mode" checked={storageMode === 'persistent'} onChange={() => { if (storageMode === 'temporary' && window.confirm('Lokal gespeicherte Daten öffnen? Änderungen und Verlauf der temporären Datenbank gehen verloren.')) setStorageMode('persistent'); }} /> Lokal speichern und weiterarbeiten</label>
      <p>Datenbank und Verlauf bleiben auf diesem Gerät. Datenbankinhalte werden nicht an einen Server übertragen. Gib keine echten personenbezogenen Daten ein.</p>
    </fieldset>
    {busy && busy !== 'Abfrage wird ausgeführt …' && <p role="status">{busy}</p>}
    <div className="sql-layout"><aside className="sql-schema"><h2>Tabellen</h2><label className="sql-scenario">Szenario <select value={scenarioId} disabled={!!busy} onChange={event => { setScenarioId(event.target.value); }}>{scenarios.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label><p><button type="button" disabled={!database || !!busy} onClick={() => void resetDatabase()}>Datenbank zurücksetzen</button></p>{tables.map(table => { const id = `${table.table_schema}.${table.table_name}`; return <details key={id}><summary>{id}</summary><button type="button" disabled={!!busy} onClick={() => void showTable(table.table_name, table.table_schema)}>Datensätze ansehen</button><ul>{columns.filter(column => `${column.table_schema}.${column.table_name}` === id).map(column => <li key={column.column_name}><strong>{column.column_name}</strong> · {column.data_type}{column.primary_key && ' · Primärschlüssel'}{column.foreign_key && ` · Fremdschlüssel → ${column.foreign_key}`}{column.is_nullable === 'YES' && ' · NULL möglich'}</li>)}</ul></details>; })}</aside>
    <main className="sql-main"><h2>SQL-Editor</h2><QueryHistory items={historyItems} onSelect={setQuery} onClear={() => { setHistoryItems([]); try { if (storageMode === 'persistent') localStorage.removeItem(`${key}:history`); } catch { /* Storage may be disabled. */ } }} /><Editor value={query} onChange={setQuery} onRun={() => void runQuery()} /><p className="sql-run-controls"><button className="primary-button" type="button" disabled={!database || !!busy} onClick={() => void runQuery()}>Ausführen</button>{busy === 'Abfrage wird ausgeführt …' && <span className="sql-query-spinner" role="status" aria-label="Abfrage wird ausgeführt" />} <small>Strg+Enter / Cmd+Enter</small></p>{error && <pre className="sql-error" role="alert">{error}</pre>}<h2 className="sql-results-heading">Abfrageergebnis</h2>{results.length > 0 && <button type="button" onClick={() => openResults(results, elapsed)}>Ergebnisse in neuem Tab öffnen</button>}{results.map((result, index) => <section key={index}>{results.length > 1 && <h3>Ergebnis {index + 1}</h3>}{result.fields.length ? <ResultTable result={result} /> : <p>Abfrage erfolgreich ausgeführt.{result.affectedRows !== undefined && ` ${result.affectedRows} Datensätze betroffen.`}</p>}</section>)}{results.length > 0 && <p>Dauer: {elapsed.toFixed(0)} ms</p>}</main></div>
    {preview && previewTable && <TablePreview result={preview} table={selected} page={previewPage} total={previewTotal} busy={!!busy} onPage={page => void showTable(previewTable.name, previewTable.schema, page)} onClose={() => setPreview(null)} />}
    <details className="sql-reference"><summary>SQL-Referenz</summary><p>Das niedersächsische Abitur behandelt unter anderem diese Abfragen (Beispiele mit allgemeinen Tabellennamen):</p><pre>{`SELECT DISTINCT name AS person FROM tabelle\nWHERE (alter >= 10 AND ort LIKE 'Ha%') OR name LIKE '_na'\nORDER BY person ASC LIMIT 10;\n\nSELECT gruppe, COUNT(*) AS anzahl, AVG(wert), SUM(wert), MIN(wert), MAX(wert)\nFROM tabelle WHERE wert BETWEEN 1 AND 10 AND gruppe IN ('a', 'b')\nGROUP BY gruppe HAVING COUNT(*) > 2 ORDER BY anzahl DESC;\n\nSELECT a.name, b.name FROM a, b WHERE a.id = b.a_id;`}</pre><p>Vergleiche: =, &lt;&gt;, &lt;, &gt;, &lt;=, &gt;=; Rechenzeichen: +, -, *, /. NOT kehrt Bedingungen um. IS NULL prüft fehlende Werte. LIKE verwendet % für beliebig viele und _ für genau ein Zeichen.</p><p>Zusätzlich unterstützt PostgreSQL unter anderem JOIN sowie Änderungen mit INSERT INTO tabelle (spalte) VALUES (wert), UPDATE tabelle SET spalte = wert WHERE bedingung und DELETE FROM tabelle WHERE bedingung. Ohne WHERE betreffen UPDATE und DELETE alle Zeilen.</p><p>PostgreSQL unterscheidet sich von SQLite bzw. SQL Island: Datentypen werden strenger geprüft; Zeichenketten stehen in einfachen Anführungszeichen. Ganzzahldivision liefert eine Ganzzahl.</p><p><a href="https://cuvo.nibis.de/index.php?p=download&amp;upload=788">Ergänzende Hinweise zum Kerncurriculum, Abschnitt 8</a></p></details>
  </div>;
}
