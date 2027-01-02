import * as Blockly from 'blockly/core';
import { categories } from '../blocks';
import { palette } from './theme';

export const rendererName = 'mbot';
const blockStyles = new Map(Object.entries(categories).flatMap(([id, types]) =>
  types.map(type => [type, 'mbot-' + id] as const),
));
// The conditional's mutator uses internal blocks outside the program allowlist.
for (const type of ['controls_if_if', 'controls_if_elseif', 'controls_if_else']) {
  blockStyles.set(type, 'mbot-control');
}

class RobotConstants extends Blockly.zelos.ConstantProvider {
  override FIELD_BORDER_RECT_Y_PADDING = 5;
  override FIELD_BORDER_RECT_RADIUS = 6;
  override SELECTED_GLOW_SIZE = 1.6;
  override REPLACEMENT_GLOW_SIZE = 1.5;

  override shapeFor(connection: Blockly.RenderedConnection) {
    // A generic reporter keeps its pill shape even when used as a condition.
    // The shape of a socket depends only on the types that the socket accepts.
    if (connection.type === Blockly.ConnectionType.INPUT_VALUE ||
        connection.type === Blockly.ConnectionType.OUTPUT_VALUE) {
      return connection.getCheck()?.includes('Boolean') ? this.HEXAGONAL! : this.ROUNDED!;
    }
    return super.shapeFor(connection);
  }

  override getCSS_(selector: string) {
    const colours = Object.entries(palette).map(([id, { style, ink }]) =>
      `${selector} .mbot-${id} {
        --block-primary: ${style.colourPrimary};
        --block-secondary: ${style.colourSecondary};
        --block-ink: ${ink};
      }
      ${selector} .mbot-${id} > :is(.math_number, .text) > .blocklyPath {
        stroke: ${style.colourTertiary};
      }
      ${selector} .blocklyTreeRowContentContainer > .mbot-${id} {
        border-color: ${style.colourTertiary};
      }`);
    return [...super.getCSS_(selector), ...colours];
  }
}

class RobotRenderInfo extends Blockly.zelos.RenderInfo {
  override addInput_(input: Blockly.Input, row: Blockly.blockRendering.Row) {
    super.addInput_(input, row);
    // Example files use real literals, the flyout uses shadows. Give both
    // the same compact height without changing drag or serialization rules.
    if (this.block_.type === 'math_number' || this.block_.type === 'text') {
      row.minHeight = this.constants_.DUMMY_INPUT_SHADOW_MIN_HEIGHT;
    }
    if (this.block_.type === 'text') {
      // Exclude the two decorative quote images from both paint and layout.
      row.elements = row.elements.filter(element => {
        if (!Blockly.blockRendering.Types.isField(element) || !(element.field instanceof Blockly.FieldImage)) return true;
        element.field.setVisible(false);
        return false;
      });
    }
  }
}

export class RobotRenderer extends Blockly.zelos.Renderer {
  protected override makeConstants_() {
    return new RobotConstants();
  }

  protected override makeRenderInfo_(block: Blockly.BlockSvg) {
    return new RobotRenderInfo(this, block);
  }

  override render(block: Blockly.BlockSvg) {
    // Built-in blocks share styles across categories (e.g. controls_if and
    // logic_compare). Resolve them here without patching Blockly.Blocks.
    const style = blockStyles.get(block.type);
    if (style && block.getStyleName() !== style && !block.isInsertionMarker()) block.setStyle(style);
    super.render(block);
  }
}

export function registerRenderer() {
  if (!Blockly.registry.hasItem(Blockly.registry.Type.RENDERER, rendererName)) {
    Blockly.blockRendering.register(rendererName, RobotRenderer);
  }
}
