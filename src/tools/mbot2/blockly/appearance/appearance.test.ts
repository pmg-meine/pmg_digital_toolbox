import { expect, it } from 'vitest';
import * as Blockly from 'blockly/core';
import { categories, supportedTypes } from '../blocks';
import { registerRenderer, rendererName, RobotRenderer } from './renderer';
import { darkTheme, lightTheme, palette } from './theme';
import { toolbox } from './toolbox';

it('registers the mBot renderer once and keeps the original Zelos available', () => {
  registerRenderer();
  registerRenderer();
  const { getClass, Type } = Blockly.registry;
  expect(getClass(Type.RENDERER, rendererName)).toBe(RobotRenderer);
  expect(getClass(Type.RENDERER, 'zelos')).toBe(Blockly.zelos.Renderer);
});

it('keeps all supported blocks in their intended categories, with a dynamic variable flyout', () => {
  const groups = toolbox.contents.map(category => [
    category.name,
    'contents' in category
      ? category.contents.flatMap(item => 'type' in item ? [item.type] : [])
      : category.custom,
  ]);
  expect(groups).toEqual([
    ['Bewegung', ['robot_motors', 'robot_motor', 'robot_forward', 'robot_backward', 'robot_stop']],
    ['Aussehen', ['text_print', 'robot_display', 'robot_clear_display', 'robot_led']],
    ['Ereignisse', ['robot_start', 'robot_button', 'robot_joystick']],
    ['Steuerung', ['robot_wait', 'controls_repeat_ext', 'robot_forever', 'controls_whileUntil', 'controls_if']],
    ['Sensoren', ['robot_pressed', 'robot_distance', 'robot_color', 'robot_brightness', 'robot_line',
      'robot_encoder', 'robot_gyro', 'robot_reset_encoder', 'robot_reset_gyro', 'robot_time']],
    ['Operatoren', ['math_number', 'math_arithmetic', 'math_single', 'math_round', 'math_trig',
      'logic_compare', 'logic_boolean', 'logic_operation', 'logic_negate', 'text']],
    ['Display', categories.display],
    ['Zeichnen', categories.drawing],
    ['Zeichenstift', categories.pen],
    ['Diagramme', categories.charts],
    ['Variablen', 'VARIABLE'],
  ]);
  expect(categories.variables).toEqual(['variables_get', 'variables_set', 'math_change']);
  expect(supportedTypes.size).toBe(101);
  for (const type of supportedTypes) expect(Blockly.Blocks[type], type).toBeDefined();
});

it('uses the same palette and text metrics on both backgrounds', () => {
  for (const [id, entry] of Object.entries(palette)) {
    const name = 'mbot-' + id;
    expect(lightTheme.blockStyles[name]).toEqual(entry.style);
    expect(darkTheme.blockStyles[name]).toEqual(entry.style);
  }
  expect(darkTheme.fontStyle).toEqual(lightTheme.fontStyle);
  expect(darkTheme.getComponentStyle('workspaceBackgroundColour'))
    .not.toBe(lightTheme.getComponentStyle('workspaceBackgroundColour'));
});

it('keeps label contrast at least 4.5:1 on blocks and embedded dropdowns', () => {
  function luminance(hex: string) {
    const [red, green, blue] = [1, 3, 5].map(offset => {
      const component = parseInt(hex.slice(offset, offset + 2), 16) / 255;
      return component <= 0.04045 ? component / 12.92 : ((component + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
  }

  for (const { label, style, ink } of Object.values(palette)) {
    for (const background of [style.colourPrimary, style.colourSecondary]) {
      const contrast = (luminance(background) + 0.05) / (luminance(ink) + 0.05);
      expect(contrast, label).toBeGreaterThanOrEqual(4.5);
    }
  }
});
