import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from 'react';
import * as Blockly from 'blockly/core';
import { toolbox } from './blocks';
import { examples } from './examples';
import { generateProgram } from './generator';
import { RobotProgram, type ProgramFeedback } from './program';
import { decodeProgram, encodeProgram, storageKey, type WorkspaceState } from './serialization';
import type { RobotAPI } from '../simulation';

export interface ProgrammingHandle {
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
}>(function BlocklyWorkspace({ onFeedback, onReady, activeBlock, locked }, ref) {
  const host = useRef<HTMLDivElement>(null);
  const workspace = useRef<Blockly.WorkspaceSvg | null>(null);
  const program = useRef<RobotProgram | null>(null);
  const [saving, setSaving] = useState(false);
  const savingRef = useRef(false);
  const lockedRef = useRef(locked);
  lockedRef.current = locked;
  const [message, setMessage] = useState('');
  const [example, setExample] = useState<keyof typeof examples>('movement');
  const file = useRef<HTMLInputElement>(null);

  useImperativeHandle(ref, () => ({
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
      maxBlocks: 1000, trashcan: true, zoom: { controls: true, wheel: true, pinch: true, startScale: 0.85 },
      move: { scrollbars: true, drag: true, wheel: true },
    });
    workspace.current = editor;
    load(editor, examples.empty.state);
    const resize = new ResizeObserver(() => Blockly.svgResize(editor));
    resize.observe(host.current!);
    const updateTheme = () => editor.setTheme(document.documentElement.dataset.theme === 'dark' ? darkTheme : Blockly.Themes.Classic);
    const observer = new MutationObserver(updateTheme);
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
    updateTheme();
    editor.addChangeListener(event => {
      if (!event.isUiEvent && savingRef.current) {
        try { localStorage.setItem(storageKey, encodeProgram(editor)); }
        catch { setMessage('Lokales Speichern fehlgeschlagen.'); }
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
  }, [onReady]);

  useEffect(() => { workspace.current?.highlightBlock(activeBlock); }, [activeBlock]);

  function replace(state: WorkspaceState) {
    if (workspace.current) load(workspace.current, state);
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

  return <section className="mbot-programming">
    <div className="mbot-program-toolbar">
      <label>Beispiele <select value={example} disabled={locked} onChange={event => setExample(event.target.value as keyof typeof examples)}>
        {Object.entries(examples).map(([key, item]) => <option key={key} value={key}>{item.title}</option>)}
      </select></label>
      <button className="secondary-button" disabled={locked} onClick={() => replace(examples[example].state)}>Laden</button>
      <button className="secondary-button" disabled={locked} onClick={() => replace(examples.empty.state)}>Neu</button>
      <button className="secondary-button" disabled={locked} onClick={() => workspace.current?.undo(false)}>Rückgängig</button>
      <button className="secondary-button" disabled={locked} onClick={() => workspace.current?.undo(true)}>Wiederholen</button>
    </div>
    <div className="mbot-blockly-host" inert={locked} ref={host} aria-label="Blockly-Programmierfläche" />
    <div className="mbot-program-toolbar">
      <button className="secondary-button" disabled={locked} onClick={() => file.current?.click()}>Importieren</button>
      <input ref={file} type="file" accept=".json,application/json" hidden onChange={async event => {
        const selected = event.target.files?.[0];
        event.target.value = '';
        if (!selected) return;
        try {
          if (selected.size > 500_000) throw new Error('Die Programmdatei ist zu groß.');
          const state = decodeProgram(await selected.text());
          if (lockedRef.current) throw new Error('Bitte stoppe das laufende Programm vor dem Import.');
          replace(state);
          setMessage('Programm geladen.');
        } catch (error) { setMessage(String(error)); }
      }} />
      <button className="secondary-button" onClick={() => {
        if (!workspace.current) return;
        const url = URL.createObjectURL(new Blob([encodeProgram(workspace.current)], { type: 'application/json' }));
        const link = document.createElement('a');
        link.href = url;
        link.download = 'mbot2-programm.json';
        link.click();
        setTimeout(() => URL.revokeObjectURL(url), 0);
      }}>Exportieren</button>
      <label><input type="checkbox" checked={saving} disabled={locked} onChange={event => enableSaving(event.target.checked)} /> Lokal automatisch speichern (gespeichertes Programm laden)</label>
      <button className="secondary-button" disabled={locked} onClick={() => enableSaving(false)}>Lokale Kopie löschen</button>
    </div>
    <p role="status">{message}</p>
  </section>;
});
