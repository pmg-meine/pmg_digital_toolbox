import * as Blockly from 'blockly/core';
import { supportedTypes } from './blocks';

export const storageKey = 'pmg-mbot2-blockly-program-v1';
export type WorkspaceState = ReturnType<typeof Blockly.serialization.workspaces.save>;

export function encodeProgram(workspace: Blockly.Workspace) {
  return JSON.stringify({ version: 1, workspace: Blockly.serialization.workspaces.save(workspace) }, null, 2);
}

/** Validate in a temporary headless workspace before replacing the current program. */
export function decodeProgram(text: string): WorkspaceState {
  if (text.length > 500_000) throw new Error('Die Programmdatei ist zu groß.');
  const document = JSON.parse(text);
  if (document?.version !== 1 || !document.workspace || typeof document.workspace !== 'object') {
    throw new Error('Unbekanntes Programmformat.');
  }
  let count = 0;
  let entries = 0;
  function validateBlock(block: unknown, depth: number, top: boolean) {
    if (!block || typeof block !== 'object' || depth > 200 || ++count > 1000) throw new Error('Ungültige Blockstruktur.');
    const state = block as Blockly.serialization.blocks.State;
    if (!supportedTypes.has(state.type)) throw new Error('Nicht unterstützter Block: ' + state.type);
    if (state.extraState != null) {
      // The standard if mutator creates an input for each else-if arm.
      // Bound the count before asking Blockly to instantiate imported blocks.
      const extra = state.extraState;
      if (state.type !== 'controls_if' || typeof extra !== 'object' ||
          !Number.isInteger(extra.elseIfCount ?? 0) || (extra.elseIfCount ?? 0) < 0 ||
          (extra.elseIfCount ?? 0) > 40 || (extra.hasElse !== undefined && typeof extra.hasElse !== 'boolean')) {
        throw new Error('Ungültige Blockerweiterung.');
      }
    }
    if (state.type === 'robot_start') {
      if (!top) throw new Error('Startblock muss frei stehen.');
      entries++;
    }
    for (const input of Object.values(state.inputs ?? {})) {
      if (input.block) validateBlock(input.block, depth + 1, false);
      if (input.shadow) validateBlock(input.shadow, depth + 1, false);
    }
    if (state.next?.block) validateBlock(state.next.block, depth + 1, false);
  }
  const variables = document.workspace.variables ?? [];
  if (!Array.isArray(variables) || variables.length > 1000) throw new Error('Ungültige Variablenliste.');
  const roots = document.workspace.blocks?.blocks;
  if (!Array.isArray(roots)) throw new Error('Keine Blöcke in der Programmdatei.');
  for (const root of roots) validateBlock(root, 0, true);
  if (entries !== 1) throw new Error('Genau ein Startblock ist erforderlich.');
  const temporary = new Blockly.Workspace();
  try {
    Blockly.serialization.workspaces.load(document.workspace, temporary);
    return Blockly.serialization.workspaces.save(temporary);
  } finally {
    temporary.dispose();
  }
}
