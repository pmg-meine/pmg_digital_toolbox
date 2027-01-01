import { useEffect, useRef, useState } from 'react';
import { EditorState, StateEffect, StateField } from '@codemirror/state';
import { Decoration, type DecorationSet, EditorView, keymap, lineNumbers } from '@codemirror/view';
import { defaultKeymap, history, historyKeymap, indentWithTab, redo, undo } from '@codemirror/commands';
import { python } from '@codemirror/lang-python';
import { classHighlighter } from '@lezer/highlight';
import { bracketMatching, indentUnit, syntaxHighlighting } from '@codemirror/language';
import { Icon, ToolDialog } from '../Controls';
import { exportPython } from './file';
import { sourceLimit } from './bridge';
import { pythonExamples } from './examples';
import type { ExecutionLocation } from '../program';

const markLines = StateEffect.define<DecorationSet>();
const highlights = StateField.define<DecorationSet>({
  create: () => Decoration.none,
  update(previous, transaction) {
    for (const effect of transaction.effects) if (effect.is(markLines)) return effect.value;
    return transaction.docChanged ? Decoration.none : previous;
  },
  provide: field => EditorView.decorations.from(field),
});

interface Props {
  locations: readonly ExecutionLocation[];
  value: string;
  onChange: (source: string) => void;
  locked: boolean;
}

export default function PythonEditor({ value, onChange, locked, locations }: Props) {
  const host = useRef<HTMLDivElement>(null);
  const view = useRef<EditorView | null>(null);
  const file = useRef<HTMLInputElement>(null);
  const [message, setMessage] = useState('');
  const editable = useRef(!locked);
  editable.current = !locked;

  useEffect(() => {
    const editor = new EditorView({
      parent: host.current!,
      state: EditorState.create({ doc: value, extensions: [
        highlights, lineNumbers(), history(), python(), indentUnit.of('    '), bracketMatching(),
        syntaxHighlighting(classHighlighter), EditorView.lineWrapping,
        keymap.of([...defaultKeymap, ...historyKeymap, indentWithTab]),
        EditorView.contentAttributes.of({ 'aria-label': 'MicroPython-Editor', spellcheck: 'false' }),
        EditorView.updateListener.of(update => {
          if (update.docChanged) onChange(update.state.doc.toString());
        }),
      ] }),
    });
    view.current = editor;
    return () => { view.current = null; editor.destroy(); };
  }, [onChange]);

  useEffect(() => {
    const editor = view.current;
    if (editor && editor.state.doc.toString() !== value) {
      editor.dispatch({ changes: { from: 0, to: editor.state.doc.length, insert: value }, selection: { anchor: 0 }, scrollIntoView: true });
    }
  }, [value]);

  useEffect(() => {
    const editor = view.current;
    if (!editor) return;
    const doc = editor.state.doc;
    const lines = new Set(locations.filter(location => location.filename === 'main.py').map(location => location.line));
    const marker = Decoration.line({ class: 'mbot-active-line' });
    const marks = [...lines].filter(line => line > 0 && line <= doc.lines).map(line => marker.range(doc.line(line).from));
    editor.dispatch({ effects: markLines.of(Decoration.set(marks, true)) });
  }, [locations]);

  async function importFile(selected: File) {
    try {
      if (selected.size > sourceLimit) throw new Error('Die Datei darf höchstens 100 kB groß sein.');
      const text = new TextDecoder('utf-8', { fatal: true }).decode(await selected.arrayBuffer());
      if (text.includes('\0')) throw new Error('Die Datei enthält Nullzeichen.');
      if (!editable.current) throw new Error('Stoppe zuerst das Programm.');
      onChange(text.replace(/\r\n?/g, '\n'));
      setMessage('Datei geladen. Mit Rückgängig erhältst du den vorigen Text zurück.');
    } catch (error) {
      setMessage(error instanceof TypeError ? 'Wähle eine UTF-8-Textdatei.' : String(error));
    }
  }

  return <section className="mbot-programming">
    <div className="mbot-pane-header">
      <ToolDialog title="Datei" trigger={<><Icon name="folder" /><span>Datei</span></>}>
        <div className="mbot-files">
          <button className="secondary-button" disabled={locked} onClick={() => {
            onChange('');
            setMessage('Neues Programm angelegt.');
          }}>Neu</button>
          <button className="secondary-button" disabled={locked} onClick={() => file.current?.click()}>Importieren</button>
          <input ref={file} type="file" accept=".py" hidden onChange={event => {
            const selected = event.target.files?.[0];
            event.target.value = '';
            if (selected) void importFile(selected);
          }} />
          <button className="secondary-button" onClick={() => exportPython(value)}>main.py herunterladen</button>
        </div>
        <p>Der Text bleibt nur in diesem Tab. Lade ihn vor dem Verlassen herunter.</p>
        <p role="status">{message}</p>
      </ToolDialog>
      <button title="Rückgängig" aria-label="Rückgängig" disabled={locked}
        onClick={() => view.current && undo(view.current)}><Icon name="undo" /></button>
      <button title="Wiederholen" aria-label="Wiederholen" disabled={locked}
        onClick={() => view.current && redo(view.current)}><Icon name="redo" /></button>
      <select aria-label="MicroPython-Beispiele" value="" disabled={locked} onChange={event => {
        onChange(pythonExamples[event.target.value as keyof typeof pythonExamples].source);
      }}>
        <option value="" disabled>Beispiele</option>
        {Object.entries(pythonExamples).map(([key, item]) => <option key={key} value={key}>{item.title}</option>)}
      </select>
    </div>
    <div className="mbot-python" inert={locked} ref={host} />
  </section>;
}
