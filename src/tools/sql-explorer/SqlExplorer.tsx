import { useEffect, useRef, useState } from 'react';
import { tags } from '@lezer/highlight';
import { EditorView, keymap, lineNumbers } from '@codemirror/view';
import { defaultKeymap, history, historyKeymap, indentWithTab } from '@codemirror/commands';
import { sql, PostgreSQL } from '@codemirror/lang-sql';
import { HighlightStyle, syntaxHighlighting } from '@codemirror/language';
import type { PGliteInterface, Results } from '@electric-sql/pglite';
import { initialize, quoteIdentifier, reset, schema, storageName, type Column } from './database';
import { scenarios } from './scenarios';
import { scenarioFromSearch, scenarioUrl } from './navigation';
import { TableBrowser } from './TableBrowser';
import './sql-explorer.css';

const sqlHighlighting = HighlightStyle.define([
  { tag: tags.keyword, color: 'var(--purple)', fontWeight: 'bold' },
  { tag: [tags.string, tags.number, tags.bool], color: 'var(--magenta)' },
  { tag: tags.comment, color: 'var(--muted)', fontStyle: 'italic' },
]);

function Editor({ value, onChange, onRun }: { value: string; onChange: (value: string) => void; onRun: () => void }) {
  const element = useRef<HTMLDivElement>(null);
  const view = useRef<EditorView | null>(null);
  const run = useRef(onRun);
  run.current = onRun;

  useEffect(() => {
    if (!element.current) return;
    const editor = new EditorView({
      parent: element.current,
      doc: value,
      extensions: [
        lineNumbers(),
        history(),
        sql({ dialect: PostgreSQL }),
        syntaxHighlighting(sqlHighlighting),
        keymap.of([
          { key: 'Mod-Enter', run: () => { run.current(); return true; } },
          ...defaultKeymap,
          ...historyKeymap,
          indentWithTab,
        ]),
        EditorView.lineWrapping,
        EditorView.updateListener.of(update => {
          if (update.docChanged) onChange(update.state.doc.toString());
        }),
        EditorView.contentAttributes.of({ 'aria-label': 'SQL-Editor' }),
      ],
    });
    view.current = editor;
    return () => { editor.destroy(); view.current = null; };
  }, []);

  useEffect(() => {
    const editor = view.current;
    if (editor && editor.state.doc.toString() !== value) {
      editor.dispatch({ changes: { from: 0, to: editor.state.doc.length, insert: value } });
    }
  }, [value]);

  return <div ref={element} className="sql-editor" />;
}

const postgresDateType = 1082;

function formatValue(value: unknown, type: number) {
  if (value === null) return 'NULL';
  if (value === '') return '„“';
  if (value instanceof Date) {
    const iso = value.toISOString();
    return type === postgresDateType ? iso.split('T')[0] : iso;
  }
  return typeof value === 'object' ? JSON.stringify(value) : String(value);
}

function recordCount(count: number) {
  return count === 1 ? '1 Datensatz' : `${count} Datensätze`;
}

function ResultTable({ result }: { result: Results }) {
  const rows = result.rows as unknown as unknown[][];
  return (
    <div className="sql-table-scroll" tabIndex={0} role="region" aria-label="Ergebnistabelle">
      <table>
        <thead>
          <tr>{result.fields.map((field, index) => <th key={index} scope="col">{field.name}</th>)}</tr>
        </thead>
        <tbody>
          {rows.slice(0, 200).map((row, index) => (
            <tr key={index}>
              {row.map((value, column) => {
                const text = formatValue(value, result.fields[column].dataTypeID);
                return <td key={column}>{value === null || value === '' ? <em>{text}</em> : text}</td>;
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function openResults(results: Results[], elapsed: number) {
  const tab = window.open('', '_blank');
  if (!tab) {
    window.alert('Der neue Tab konnte nicht geöffnet werden. Bitte erlaube Pop-ups für diese Seite.');
    return;
  }
  tab.opener = null;
  const doc = tab.document;
  doc.documentElement.lang = 'de';
  doc.title = 'SQL-Abfrageergebnis';
  const heading = doc.createElement('h1');
  heading.textContent = 'SQL-Abfrageergebnis';
  doc.body.append(heading);
  results.forEach((result, index) => {
    const title = doc.createElement('h2');
    title.textContent = `Ergebnis ${index + 1}`;
    doc.body.append(title);
    const summary = doc.createElement('p');
    summary.textContent = result.fields.length
      ? `${recordCount(result.rows.length)} gefunden.`
      : `Abfrage erfolgreich ausgeführt. ${recordCount(result.affectedRows ?? 0)} betroffen.`;
    doc.body.append(summary);
    if (!result.fields.length) return;
    const table = doc.createElement('table');
    const header = table.createTHead().insertRow();
    result.fields.forEach(field => { const cell = doc.createElement('th'); cell.textContent = field.name; header.append(cell); });
    const body = table.createTBody();
    (result.rows as unknown as unknown[][]).forEach(row => {
      const tr = body.insertRow();
      row.forEach((value, column) => {
        tr.insertCell().textContent = formatValue(value, result.fields[column].dataTypeID);
      });
    });
    doc.body.append(table);
  });
  const duration = doc.createElement('p');
  duration.textContent = `Dauer: ${elapsed.toFixed(0)} ms`;
  doc.body.append(duration);
  const style = doc.createElement('style');
  const theme = getComputedStyle(document.documentElement);
  style.textContent = `
    body {
      margin: 1.5rem;
      font: 14px/1.5 ${theme.fontFamily};
      color: ${theme.color};
      background: ${theme.backgroundColor};
    }
    table { border-spacing: 0; }
    th, td { padding: .4rem .75rem; text-align: left; border-bottom: 1px solid ${theme.getPropertyValue('--border')}; }
    th { position: sticky; top: 0; color: ${theme.getPropertyValue('--purple')}; background: ${theme.backgroundColor}; }
  `;
  doc.head.append(style);
}

function TablePreview({ result, table, page, total, busy, onPage, onClose }: { result: Results; table: string; page: number; total: number; busy: boolean; onPage: (page: number) => void; onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    dialog.current?.showModal();
  }, []);

  const pages = Math.max(1, Math.ceil(total / 100));
  return (
    <dialog ref={dialog} className="sql-preview-dialog" aria-labelledby="sql-preview-title"
      onClose={onClose} onCancel={event => { if (busy) event.preventDefault(); }}>
      <div className="sql-heading">
        <h2 id="sql-preview-title">Vorschau · {table}</h2>
        <form method="dialog"><button className="sql-action" disabled={busy}>Schließen</button></form>
      </div>
      <ResultTable key={page} result={result} />
      <div className="sql-pagination">
        <button className="secondary-button" type="button" disabled={busy || page === 0}
          onClick={() => onPage(page - 1)}>Zurück</button>
        <span role="status">Seite {page + 1} von {pages} · {recordCount(total)}</span>
        <button className="secondary-button" type="button" disabled={busy || page + 1 >= pages}
          onClick={() => onPage(page + 1)}>Weiter</button>
      </div>
    </dialog>
  );
}

type HistoryItem = { query: string; success?: boolean; detail?: string };

function QueryHistory({ items, onSelect, onClear }: { items: HistoryItem[]; onSelect: (query: string) => void; onClear: () => void }) {
  const list = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (open && list.current) list.current.scrollTop = list.current.scrollHeight;
  }, [items, open]);

  return (
    <>
      <div className="sql-heading">
        <h2>SQL-Editor</h2>
        <button className="sql-action" type="button" aria-expanded={open} aria-controls="sql-history"
          onClick={() => setOpen(!open)}>
          Abfrageverlauf
        </button>
      </div>
      <div id="sql-history" hidden={!open}>
        {items.length === 0 ? <p>Der Verlauf ist leer.</p> : (
          <>
            <div className="sql-history-list" ref={list}>
              {[...items].reverse().map((item, index) => (
                <button className="sql-history-item" type="button" key={index}
                  onClick={() => onSelect(item.query)} title={[item.query, item.detail].filter(Boolean).join(' — ')}>
                  <code>{item.query}</code>
                  {item.detail && <span>{item.success === false && 'Fehler · '}{item.detail}</span>}
                </button>
              ))}
            </div>
            <button type="button" className="sql-action" onClick={onClear}>Verlauf löschen</button>
          </>
        )}
      </div>
    </>
  );
}

function QueryResults({ results, elapsed, error }: { results: Results[]; elapsed: number; error: string }) {
  return (
    <section className="sql-results">
      <div className="sql-heading">
        <h2>Abfrageergebnis</h2>
        {results.length > 0 && (
          <button type="button" className="sql-action" onClick={() => openResults(results, elapsed)}>
            In neuem Tab öffnen <span aria-hidden="true">↗</span>
          </button>
        )}
      </div>
      {error && <pre className="sql-error" role="alert">{error}</pre>}
      {!error && results.length === 0 && <p>Führe eine Abfrage aus, um die Ergebnisse zu sehen.</p>}
      {results.map((result, index) => (
        <section key={index}>
          {results.length > 1 && <h3>Ergebnis {index + 1}</h3>}
          <p role="status">
            {result.fields.length ? (
              <>
                {result.rows.length ? recordCount(result.rows.length) : 'Keine Datensätze gefunden'}
                {result.rows.length > 200 && ' · Erste 200 angezeigt'}
              </>
            ) : (
              <>Abfrage erfolgreich ausgeführt.{result.affectedRows !== undefined && ` ${recordCount(result.affectedRows)} betroffen.`}</>
            )}
            {index === 0 && <span> · {elapsed.toFixed(0)} ms{results.length > 1 && ' insgesamt'}</span>}
          </p>
          {result.fields.length > 0 && <ResultTable result={result} />}
        </section>
      ))}
    </section>
  );
}

type StorageMode = 'temporary' | 'persistent';

function StorageOptions({ mode, onChange }: { mode: StorageMode; onChange: (mode: StorageMode) => void }) {
  function switchMode(next: StorageMode) {
    const message = next === 'temporary'
      ? 'Zur temporären Datenbank wechseln? Der aktuelle Editorinhalt und Verlauf werden verworfen. Gespeicherte Daten bleiben erhalten.'
      : 'Datenbank und Verlauf auf diesem Gerät speichern und vorhandene Daten öffnen? Änderungen und Verlauf der temporären Datenbank gehen verloren.';
    if (window.confirm(message)) onChange(next);
  }

  return (
    <fieldset className="sql-storage" aria-describedby="sql-storage-note">
      <legend className="visually-hidden">Speichermodus</legend>
      <label>
        <input type="radio" name="storage-mode" checked={mode === 'temporary'} onChange={() => switchMode('temporary')} />
        Temporär
      </label>
      <label>
        <input type="radio" name="storage-mode" checked={mode === 'persistent'} onChange={() => switchMode('persistent')} />
        Lokal speichern
      </label>
    </fieldset>
  );
}

export default function SqlExplorer() {
  const [storageMode, setStorageMode] = useState<StorageMode>('temporary');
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
        if (cancelled) return;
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
      saveHistory({ query, success: true, detail: recordCount(count) });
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
  function clearHistory() {
    setHistoryItems([]);
    try {
      if (storageMode === 'persistent') localStorage.removeItem(`${key}:history`);
    } catch { /* Storage may be disabled. */ }
  }

  if (initializing) {
    return (
      <div className="sql-loading" role="status">
        <div className="sql-spinner" aria-hidden="true" />
        <h2>Datenbank wird vorbereitet …</h2>
        <p>Das kann beim ersten Öffnen einen Moment dauern.</p>
      </div>
    );
  }

  const running = busy === 'Abfrage wird ausgeführt …';
  return (
    <div className="sql-workbench">
      <div className="sql-toolbar">
        <label className="sql-scenario">
          <span className="visually-hidden">Szenario</span>
          <select value={scenarioId} disabled={!!busy} onChange={event => setScenarioId(event.target.value)}>
            {scenarios.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}
          </select>
        </label>
        <button className="sql-action" type="button" disabled={!database || !!busy}
          aria-label="Datenbank zurücksetzen" title="Datenbank zurücksetzen" onClick={() => void resetDatabase()}>
          <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor"
            strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M2 2v4h4 M2 6a6 6 0 1 1 .5 5" />
          </svg>
          <span>Zurücksetzen</span>
        </button>
        <StorageOptions mode={storageMode} onChange={setStorageMode} />
      </div>
      <p id="sql-storage-note">
        {storageMode === 'temporary'
          ? 'Neuladen oder Schließen löscht Änderungen und Verlauf.'
          : 'Datenbank und Verlauf bleiben auf diesem Gerät.'}
        {' '}SQL läuft lokal im Browser. Gib keine echten personenbezogenen Daten ein.
      </p>
      {busy && !running && <p role="status">{busy}</p>}
      <div className="sql-layout">
        <TableBrowser columns={columns} busy={!!busy} onPreview={showTable} />
        <div className="sql-main">
          <QueryHistory items={historyItems} onSelect={setQuery} onClear={clearHistory} />
          <Editor value={query} onChange={setQuery} onRun={runQuery} />
          <div className="sql-run-controls">
            <button className="primary-button" type="button" disabled={!database || !!busy || !query.trim()}
              onClick={() => void runQuery()}>
              <svg width="12" height="14" viewBox="0 0 12 14" fill="currentColor" aria-hidden="true">
                <path d="M1 1L11 7L1 13Z" />
              </svg>
              Ausführen
            </button>
            {running && <span className="sql-spinner" role="status" aria-label="Abfrage wird ausgeführt" />}
            <small>Strg+Enter / Cmd+Enter</small>
          </div>
          {!running && <QueryResults results={results} elapsed={elapsed} error={error} />}
        </div>
      </div>
      {preview && previewTable && (
        <TablePreview result={preview} table={selected} page={previewPage} total={previewTotal} busy={!!busy}
          onPage={page => void showTable(previewTable.name, previewTable.schema, page)}
          onClose={() => setPreview(null)} />
      )}
      <details className="sql-reference">
        <summary>SQL-Referenz</summary>
        <p>Das niedersächsische Abitur behandelt unter anderem diese Abfragen (Beispiele mit allgemeinen Tabellennamen):</p>
        <pre>{`SELECT DISTINCT name AS person FROM tabelle\nWHERE (alter >= 10 AND ort LIKE 'Ha%') OR name LIKE '_na'\nORDER BY person ASC LIMIT 10;\n\nSELECT gruppe, COUNT(*) AS anzahl, AVG(wert), SUM(wert), MIN(wert), MAX(wert)\nFROM tabelle WHERE wert BETWEEN 1 AND 10 AND gruppe IN ('a', 'b')\nGROUP BY gruppe HAVING COUNT(*) > 2 ORDER BY anzahl DESC;\n\nSELECT a.name, b.name FROM a, b WHERE a.id = b.a_id;`}</pre>
        <p>Vergleiche: =, &lt;&gt;, &lt;, &gt;, &lt;=, &gt;=; Rechenzeichen: +, -, *, /. NOT kehrt Bedingungen um. IS NULL prüft fehlende Werte. LIKE verwendet % für beliebig viele und _ für genau ein Zeichen.</p>
        <p>Zusätzlich unterstützt PostgreSQL unter anderem JOIN sowie Änderungen mit INSERT INTO tabelle (spalte) VALUES (wert), UPDATE tabelle SET spalte = wert WHERE bedingung und DELETE FROM tabelle WHERE bedingung. Ohne WHERE betreffen UPDATE und DELETE alle Zeilen.</p>
        <p>PostgreSQL unterscheidet sich von SQLite bzw. SQL Island: Datentypen werden strenger geprüft; Zeichenketten stehen in einfachen Anführungszeichen. Ganzzahldivision liefert eine Ganzzahl.</p>
        <p><a href="https://cuvo.nibis.de/index.php?p=download&amp;upload=788">Ergänzende Hinweise zum Kerncurriculum, Abschnitt 8</a></p>
      </details>
    </div>
  );
}
