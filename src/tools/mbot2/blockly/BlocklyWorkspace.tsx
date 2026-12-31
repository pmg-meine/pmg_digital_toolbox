import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from 'react';
import * as Blockly from 'blockly/core';
import { Icon, ToolDialog } from '../Controls';
import { toolbox } from './blocks';
import { examples } from './examples';
import { exportPython } from '../python/file';
import { generatePython } from './pythonGenerator';
import { generateProgram } from './generator';
import { RobotProgram, type ProgramFeedback } from './program';
import { decodeProgram, encodeProgram, storageKey, type WorkspaceState } from './serialization';
import type { RobotAPI } from '../simulation';

export interface ProgrammingHandle {
  getPython(): string;
  start(): boolean;
  tick(api: RobotAPI): void;
  pause(): void;
  resume(): void;
  stop(api: RobotAPI): void;
}

const darkTheme = Blockly.Theme.defineTheme('mbot-dark', {
  name: 'mbot-dark', base: Blockly.Themes.Classic,
  componentStyles: {
    workspaceBackgroundColour: '#28212e', toolboxBackgroundColour: '#392f42',
    toolboxForegroundColour: '#fff', flyoutBackgroundColour: '#493b53',
    flyoutForegroundColour: '#fff', scrollbarColour: '#91829e',
  },
});

function load(workspace: Blockly.WorkspaceSvg, state: WorkspaceState) {
  Blockly.serialization.workspaces.load(state, workspace);
  workspace.getTopBlocks(false).find(block => block.type === 'robot_start')?.setDeletable(false);
  workspace.clearUndo();
}

export default forwardRef<ProgrammingHandle, {
  onFeedback: (feedback: ProgramFeedback) => void;
  onReady: (ready: boolean) => void;
  activeBlock: string | null;
  locked: boolean;
  onOpenPython: (source: string) => boolean;
}>(function BlocklyWorkspace({ onFeedback, onReady, activeBlock, locked, onOpenPython }, ref) {
  const host = useRef<HTMLDivElement>(null);
  const workspace = useRef<Blockly.WorkspaceSvg | null>(null);
  const program = useRef<RobotProgram | null>(null);
  const [saving, setSaving] = useState(false);
  const savingRef = useRef(false);
  const lockedRef = useRef(locked);
  lockedRef.current = locked;
  const [message, setMessage] = useState('');
  const [preview, setPreview] = useState('');
  const [previewError, setPreviewError] = useState('');
  const file = useRef<HTMLInputElement>(null);

  useImperativeHandle(ref, () => ({
    getPython: () => generatePython(workspace.current!),
    start() {
      if (!workspace.current) return false;
      try {
        program.current = new RobotProgram(onFeedback);
        program.current.start(generateProgram(workspace.current));
        return program.current.status === 'running';
      } catch (error) {
        onFeedback({ status: 'error', message: String(error), block: null });
        return false;
      }
    },
    tick(api) { program.current?.tick(api); },
    pause() { program.current?.pause(); },
    resume() { program.current?.resume(); },
    stop(api) { program.current?.stop(api); program.current = null; },
  }), [onFeedback]);

  useEffect(() => {
    const editor = Blockly.inject(host.current!, {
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
      editor.scroll(scrollX, scrollY);
    });
    resize.observe(host.current!);
    const updateTheme = () => editor.setTheme(document.documentElement.dataset.theme === 'dark' ? darkTheme : Blockly.Themes.Classic);
    const observer = new MutationObserver(updateTheme);
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
    updateTheme();
    editor.addChangeListener(event => {
      if (!event.isUiEvent && savingRef.current) {
        try { localStorage.setItem(storageKey, encodeProgram(editor)); }
        catch {
          savingRef.current = false;
          setSaving(false);
          const message = 'Lokales Speichern fehlgeschlagen.';
          setMessage(message);
          if (!lockedRef.current) onFeedback({ status: 'error', message, block: null });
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

  useEffect(() => { workspace.current?.highlightBlock(activeBlock); }, [activeBlock]);

  function replace(state: WorkspaceState) {
    if (!workspace.current) return;
    load(workspace.current, state);
    workspace.current.scroll(0, 0);
    setMessage('');
    onFeedback({ status: 'idle', message: '', block: null });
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
      if (!lockedRef.current) onFeedback({ status: 'error', message: String(error), block: null });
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
            setPreview(generatePython(workspace.current!));
            setPreviewError('');
          } catch (error) { setPreviewError(String(error)); }
        }}>
        {close => previewError ? <p role="alert">{previewError}</p> : <>
          <p>Dieser Text entspricht den Blöcken unter dem Startblock. Eine Kopie im Editor kannst du unabhängig von den Blöcken ändern und starten.</p>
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
        replace(examples[event.target.value as keyof typeof examples].state);
      }}>
        <option value="" disabled>Beispiele</option>
        {Object.entries(examples).map(([key, item]) => <option key={key} value={key}>{item.title}</option>)}
      </select>
    </div>
    <div className="mbot-blockly-host" inert={locked} ref={host} aria-label="Blockly-Programmierfläche" />
  </section>;
});
