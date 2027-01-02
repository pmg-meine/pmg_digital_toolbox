import * as Blockly from 'blockly/core';
import { graphicShadows } from '../graphics';
import { categories } from '../blocks';
import { palette, type Category } from './theme';

const numericDefaults: Record<string, Record<string, number>> = {
  robot_motors: { LEFT: 50, RIGHT: 50 },
  robot_motor: { SPEED: 50 },
  robot_forward: { SPEED: 50 },
  robot_backward: { SPEED: 50 },
  robot_wait: { SECONDS: 1 },
  controls_repeat_ext: { TIMES: 4 },
};

function block(type: string) {
  const defaults = graphicShadows(type);
  if (defaults) return { kind: 'block', type, gap: 16, inputs: defaults };
  if (type === 'text_print' || type === 'robot_display') {
    return { kind: 'block', type, gap: 16, inputs: { TEXT: { shadow: { type: 'text', fields: { TEXT: 'Hallo!' } } } } };
  }
  const inputs = Object.fromEntries(Object.entries(numericDefaults[type] ?? {}).map(([name, value]) => [
    name, { shadow: { type: 'math_number', fields: { NUM: value } } },
  ]));
  return { kind: 'block', type, gap: 16, inputs };
}

function category(id: Category) {
  const { label, style } = palette[id];
  const info = {
    kind: 'category', name: label, colour: style.colourPrimary,
    cssConfig: { icon: 'mbot-' + id },
  };
  if (id === 'variables') return { ...info, custom: 'VARIABLE' };
  const contents: Blockly.utils.toolbox.FlyoutItemInfo[] = [{ kind: 'label', text: label, gap: 12 }];
  for (const type of categories[id]) {
    // Keep the literal empty so dragging it still produces the empty string.
    if (type === 'text') contents.push({ kind: 'label', text: 'Text', gap: 8 });
    contents.push(block(type));
  }
  return { ...info, contents };
}

export const toolbox = {
  kind: 'categoryToolbox',
  contents: (Object.keys(categories) as Category[]).map(category),
};

// Keep the palette readable when zoomed out and inside a narrow split pane
// when zoomed in. The workspace itself retains the student's chosen scale.
export class RobotFlyout extends Blockly.VerticalFlyout {
  override getFlyoutScale() {
    const workspace = this.targetWorkspace;
    const available = workspace.getInjectionDiv().clientWidth - (workspace.getToolbox()?.getWidth() ?? 0);
    const widest = Math.max(0, ...this.getContents().map(item => item.getElement().getBoundingRectangle().getWidth()));
    const width = widest + this.MARGIN * 1.5 + this.tabWidth_;
    return Math.max(0.65, Math.min(0.85, (available - Blockly.Scrollbar.scrollbarThickness) / width));
  }
}
