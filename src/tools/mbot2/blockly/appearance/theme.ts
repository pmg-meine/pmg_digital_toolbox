import * as Blockly from 'blockly/core';
import type { categories } from '../blocks';

export type Category = keyof typeof categories;

function category(label: string, primary: string, secondary: string, outline: string, ink = '#182238') {
  return { label, ink, style: { colourPrimary: primary, colourSecondary: secondary, colourTertiary: outline } };
}

// The category dot, block, dropdown and outline share one palette in both themes.
export const palette = {
  motion: category('Bewegung', '#4C97FF', '#4280D7', '#3373CC', '#020D1D'),
  looks: category('Aussehen', '#9966FF', '#8960D9', '#774DCB', '#090319'),
  events: category('Ereignisse', '#FFBF00', '#E6AC00', '#CC9900'),
  control: category('Steuerung', '#FFAB19', '#EC9C13', '#CF8B17'),
  sensing: category('Sensoren', '#5CB1D6', '#47A8D1', '#2E8EB8'),
  operators: category('Operatoren', '#59C059', '#46B946', '#389438'),
  display: category('Display', '#E990DA', '#DE79CB', '#BC5DB0'),
  drawing: category('Zeichnen', '#3DD5CD', '#2ABBB4', '#138D84'),
  pen: category('Zeichenstift', '#9AD962', '#84C64F', '#63A02D'),
  charts: category('Diagramme', '#A9A1FF', '#958CEC', '#7766CB'),
  variables: category('Variablen', '#FF8C1A', '#FF8000', '#DB6E00'),
} satisfies Record<Category, ReturnType<typeof category>>;

export const lightTheme = Blockly.Theme.defineTheme('mbot-light', {
  name: 'mbot-light',
  base: Blockly.Themes.Zelos,
  startHats: true,
  fontStyle: { family: '"Helvetica Neue", "Segoe UI", Helvetica, Arial, sans-serif', weight: '500', size: 12 },
  blockStyles: Object.fromEntries(Object.entries(palette).map(([id, entry]) => ['mbot-' + id, entry.style])),
  componentStyles: {
    workspaceBackgroundColour: '#f9fafc', toolboxBackgroundColour: '#ffffff', toolboxForegroundColour: '#434e66',
    flyoutBackgroundColour: '#f4f6fa', flyoutForegroundColour: '#434e66', flyoutOpacity: 1,
    scrollbarColour: '#aeb7c6', scrollbarOpacity: 0.8, insertionMarkerColour: '#33446a', insertionMarkerOpacity: 0.3,
    selectedGlowColour: '#2454cc', replacementGlowColour: '#ffffff',
  },
});

export const darkTheme = Blockly.Theme.defineTheme('mbot-dark', {
  name: 'mbot-dark',
  base: lightTheme,
  startHats: true,
  componentStyles: {
    workspaceBackgroundColour: '#241f2b', toolboxBackgroundColour: '#302938', toolboxForegroundColour: '#f3eef9',
    flyoutBackgroundColour: '#3a3243', flyoutForegroundColour: '#f3eef9',
    scrollbarColour: '#958aa5', insertionMarkerColour: '#e5e9ff', selectedGlowColour: '#a0dfff',
  },
});

export function workspaceTheme() {
  return document.documentElement.dataset.theme === 'dark' ? darkTheme : lightTheme;
}
