import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from 'react';
import * as Blockly from 'blockly/core';
import { Icon, ToolDialog } from '../Controls';
import { registerRenderer, rendererName } from './appearance/renderer';
import { workspaceTheme } from './appearance/theme';
import { RobotFlyout, toolbox } from './appearance/toolbox';
import './appearance/appearance.css';
import { examples } from './examples';
import { exportPython } from '../python/file';
import { executingBlocks, generatePython, type GeneratedProgram } from './pythonGenerator';
import { idleFeedback, type ProgramFeedback } from '../program';
import { decodeProgram, encodeProgram, storageKey, type WorkspaceState } from './serialization';

export interface ProgrammingHandle {
  getPython(): string;
  prepareRun(): string | undefined;
}

// Only built-in examples opt into layout. Never move a student's saved stacks.
function arrangeExample(workspace: Blockly.WorkspaceSvg) {
  let top = 25;
  Blockly.Events.disable();
  try {
    for (const stack of workspace.getTopBlocks(false)) {
      const bounds = stack.getBoundingRectangle();
      stack.moveBy(25 - bounds.left, top - bounds.top);
      top += bounds.bottom - bounds.top + 32;
    }
  } finally {
    Blockly.Events.enable();
  }
}

function load(workspace: Blockly.WorkspaceSvg, state: WorkspaceState) {
  Blockly.serialization.workspaces.load(state, workspace);
  workspace.clearUndo();
}

export default forwardRef<ProgrammingHandle, {
  onFeedback: (feedback: ProgramFeedback) => void;
  onReady: (ready: boolean) => void;
  feedback: ProgramFeedback;
  locked: boolean;
  onOpenPython: (source: string) => boolean;
}>(function BlocklyWorkspace({ onFeedback, onReady, feedback, locked, onOpenPython }, ref) {
  const host = useRef<HTMLDivElement>(null);
  const workspace = useRef<Blockly.WorkspaceSvg | null>(null);
  const run = useRef<GeneratedProgram | null>(null);
  const cached = useRef<{ key: string; program: GeneratedProgram } | null>(null);
  const highlights = useRef<string[]>([]);
  const hasError = useRef(false);
  hasError.current = feedback.status === 'error';
  const [saving, setSaving] = useState(false);
  const savingRef = useRef(false);
  const lockedRef = useRef(locked);
  lockedRef.current = locked;
  const [message, setMessage] = useState('');
  const [preview, setPreview] = useState('');
  const [previewError, setPreviewError] = useState('');
  const file = useRef<HTMLInputElement>(null);

  function currentProgram() {
    const editor = workspace.current!;
    const key = encodeProgram(editor);
    if (cached.current?.key !== key) cached.current = { key, program: generatePython(editor) };
    return cached.current.program;
  }

  useImperativeHandle(ref, () => ({
    getPython: () => currentProgram().source,
    prepareRun() {
      try {
        workspace.current?.getToolbox()?.clearSelection();
        run.current = currentProgram();
        return run.current.source;
      } catch (error) {
        run.current = null;
        onFeedback({ ...idleFeedback, status: 'error', message: 'Programm konnte nicht erzeugt werden. ' + (error instanceof Error ? error.message : String(error)) });
      }
    },
  }), [onFeedback]);

  useEffect(() => {
    registerRenderer();
    const editor = Blockly.inject(host.current!, {
      renderer: rendererName, theme: workspaceTheme(),
      plugins: { flyoutsVerticalToolbox: RobotFlyout },
      grid: { spacing: 36, length: 1, colour: 'var(--mbot-grid)', snap: false },
      toolbox, media: import.meta.env.BASE_URL + 'mbot2-blockly-media/', sounds: false,
      maxBlocks: 1000, trashcan: true, zoom: { controls: false, wheel: true, pinch: true, startScale: 0.85 },
      move: { scrollbars: true, drag: true, wheel: true },
    });
    workspace.current = editor;
    load(editor, examples.empty.state);
    // Blockly also handles window resize, even when the host is hidden during rotation.
    let hiddenOffset: { scrollX: number; scrollY: number } | undefined;
    const resize = new ResizeObserver(([entry]) => {
      if (!entry.contentRect.width || !entry.contentRect.height) {
        hiddenOffset ??= { scrollX: editor.scrollX, scrollY: editor.scrollY };
        return;
      }
      const { scrollX, scrollY } = hiddenOffset ?? editor;
      hiddenOffset = undefined;
      Blockly.svgResize(editor);
      if (editor.getFlyout()?.isVisible()) editor.getFlyout()?.reflow();
      editor.scroll(scrollX, scrollY);
    });
    resize.observe(host.current!);
    const observer = new MutationObserver(() => editor.setTheme(workspaceTheme()));
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
    editor.addChangeListener(event => {
      if (event.isUiEvent) return;
      if (hasError.current && !lockedRef.current) onFeedback(idleFeedback);
      if (savingRef.current) {
        try { localStorage.setItem(storageKey, encodeProgram(editor)); }
        catch {
          savingRef.current = false;
          setSaving(false);
          const message = 'Lokales Speichern fehlgeschlagen.';
          setMessage(message);
          if (!lockedRef.current) onFeedback({ status: 'error', message, executionLocations: [] });
        }
      }
    });
    onReady(true);
    return () => {
      onReady(false);
      observer.disconnect();
      resize.disconnect();
      editor.dispose();
      workspace.current = null;
    };
  }, [onReady, onFeedback]);

  useEffect(() => {
    const editor = workspace.current;
    if (!editor) return;
    const ids = run.current ? executingBlocks(run.current, feedback.executionLocations, feedback.errorType) : [];
    if (!ids.length) editor.highlightBlock(null);
    else {
      for (const id of highlights.current) if (!ids.includes(id)) editor.highlightBlock(id, false);
      for (const id of ids) if (!highlights.current.includes(id)) editor.highlightBlock(id, true);
    }
    highlights.current = ids;
  }, [feedback.executionLocations, feedback.errorType]);

  function replace(state: WorkspaceState, example = false) {
    if (!workspace.current) return;
    load(workspace.current, state);
    if (example && workspace.current.rendered) arrangeExample(workspace.current);
    workspace.current.scroll(0, 0);
    setMessage('');
    onFeedback(idleFeedback);
  }

  function enableSaving(enabled: boolean) {
    savingRef.current = enabled;
    setSaving(enabled);
    try {
      if (enabled && workspace.current) {
        const previous = localStorage.getItem(storageKey);
        if (previous) replace(decodeProgram(previous));
        localStorage.setItem(storageKey, encodeProgram(workspace.current));
      } else {
        localStorage.removeItem(storageKey);
      }
      setMessage(enabled ? 'Automatisches Speichern aktiviert.' : 'Lokale Kopie gelöscht.');
    } catch (error) {
      savingRef.current = false;
      setSaving(false);
      setMessage(String(error));
    }
  }

  function exportFile() {
    if (!workspace.current) return;
    const url = URL.createObjectURL(new Blob([encodeProgram(workspace.current)], { type: 'application/json' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = 'mbot2-programm.json';
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 0);
  }

  async function importFile(selected: File) {
    try {
      if (selected.size > 500_000) throw new Error('Die Programmdatei ist zu groß.');
      const state = decodeProgram(await selected.text());
      if (lockedRef.current) throw new Error('Bitte stoppe das laufende Programm vor dem Import.');
      replace(state);
      setMessage('Programm geladen.');
    } catch (error) {
      setMessage(String(error));
      if (!lockedRef.current) onFeedback({ status: 'error', message: String(error), executionLocations: [] });
    }
  }

  return <section className="mbot-programming">
    <div className="mbot-pane-header">
      <ToolDialog title="Datei" trigger={<><Icon name="folder" /><span>Datei</span></>}>
        <div className="mbot-files">
          <button className="secondary-button" disabled={locked} onClick={() => {
            replace(examples.empty.state);
            setMessage('Neues Programm angelegt.');
          }}>Neu</button>
          <button className="secondary-button" disabled={locked} onClick={() => file.current?.click()}>Importieren</button>
          <input ref={file} type="file" accept=".json,application/json" hidden onChange={event => {
            const selected = event.target.files?.[0];
            event.target.value = '';
            if (selected) void importFile(selected);
          }} />
          <button className="secondary-button" onClick={exportFile}>Exportieren</button>
        </div>
        <label><input type="checkbox" checked={saving} disabled={locked}
          onChange={event => enableSaving(event.target.checked)} />
          Lokal automatisch speichern (gespeichertes Programm laden)
        </label>
        <button className="secondary-button" disabled={locked} onClick={() => enableSaving(false)}>Lokale Kopie löschen</button>
        <p role="status">{message}</p>
      </ToolDialog>
      <button title="Rückgängig" aria-label="Rückgängig" disabled={locked}
        onClick={() => workspace.current?.undo(false)}><Icon name="undo" /></button>
      <button title="Wiederholen" aria-label="Wiederholen" disabled={locked}
        onClick={() => workspace.current?.undo(true)}><Icon name="redo" /></button>
      <ToolDialog title="MicroPython-Vorschau" trigger={<><Icon name="program" /><span>MicroPython</span></>}
        onOpen={() => {
          try {
            setPreview(currentProgram().source);
            setPreviewError('');
          } catch (error) { setPreviewError(String(error)); }
        }}>
        {close => previewError ? <p role="alert">{previewError}</p> : <>
          <p>Dieser Text enthält alle Stapel mit einem Ereignisblock. Eine Kopie im Editor kannst du unabhängig von den Blöcken ändern und starten.</p>
          <pre className="mbot-source" tabIndex={0}>{preview}</pre>
          <div className="mbot-files">
            <button className="primary-button" disabled={locked} onClick={() => {
              if (onOpenPython(preview)) close();
            }}>Im Editor öffnen</button>
            <button className="secondary-button" onClick={() => exportPython(preview)}>main.py herunterladen</button>
          </div>
        </>}
      </ToolDialog>
      <div className="mbot-editor-zoom" inert={locked}>
        <button aria-label="Blöcke verkleinern" onClick={() => workspace.current?.zoomCenter(-1)}><Icon name="minus" /></button>
        <button aria-label="Blöcke einpassen" onClick={() => workspace.current?.zoomToFit()}><Icon name="fit" /></button>
        <button aria-label="Blöcke vergrößern" onClick={() => workspace.current?.zoomCenter(1)}><Icon name="plus" /></button>
      </div>
      <select aria-label="Beispiele" title="Beispiel laden" value="" disabled={locked} onChange={event => {
        replace(examples[event.target.value as keyof typeof examples].state, true);
      }}>
        <option value="" disabled>Beispiele</option>
        {Object.entries(examples).map(([key, item]) => <option key={key} value={key}>{item.title}</option>)}
      </select>
    </div>
    <div className="mbot-blockly-host" inert={locked} data-error={hasError.current} ref={host} aria-label="Blockly-Programmierfläche" />
  </section>;
});
