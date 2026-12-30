import type { editor } from "monaco-editor";

// Monaco needs concrete hex colors. Read the inherited toolbox tokens on the
// host iframe whenever dark mode becomes active, including after a live switch.
export function roverDarkTheme(style: CSSStyleDeclaration): editor.IStandaloneThemeData {
  const color = (name: string) => style.getPropertyValue(name).trim();
  const paper = color("--rover-paper");
  const ink = color("--ink");
  const muted = color("--muted");
  const border = color("--border");
  const purple = color("--purple");
  const magenta = color("--magenta");
  const blue = color("--blue");
  const yellow = color("--yellow");
  const error = color("--rover-error");
  const highlight = purple + "1a";
  const selection = purple + "40";

  return {
    base: "vs-dark",
    inherit: true,
    rules: [
      { token: "keyword", foreground: purple },
      { token: "statement", foreground: magenta, fontStyle: "bold" },
      { token: "type", foreground: magenta },
      { token: "class", foreground: blue },
      { token: "method", foreground: ink, fontStyle: "bold" },
      { token: "print", foreground: ink, fontStyle: "bold" },
      { token: "identifier", foreground: ink },
      { token: "number", foreground: blue },
      { token: "string", foreground: yellow },
      { token: "comment", foreground: muted, fontStyle: "italic" },
      { token: "delimiter", foreground: ink },
    ],
    colors: {
      "editor.background": paper,
      "editor.foreground": ink,
      "editorGutter.background": paper,
      "editorLineNumber.foreground": muted,
      "editorLineNumber.activeForeground": purple,
      "editorCursor.foreground": purple,
      "editor.lineHighlightBackground": purple + "10",
      "editor.lineHighlightBorder": "#00000000",
      "editor.selectionBackground": selection,
      "editor.inactiveSelectionBackground": highlight,
      "editor.selectionHighlightBackground": highlight,
      "editorIndentGuide.background1": border,
      "editorIndentGuide.activeBackground1": muted,
      "editorBracketHighlight.foreground1": purple,
      "editorBracketHighlight.foreground2": blue,
      "editorBracketHighlight.foreground3": magenta,
      "editorBracketMatch.background": highlight,
      "editorBracketMatch.border": purple,
      "editorError.foreground": error,
      "editorWarning.foreground": yellow,
      "jo_highlightMethod": selection,

      "editorWidget.background": paper,
      "editorWidget.foreground": ink,
      "editorWidget.border": border,
      "editorSuggestWidget.selectedBackground": selection,
      "editorSuggestWidget.selectedForeground": ink,
      "editorSuggestWidget.highlightForeground": purple,
      "editorSuggestWidget.focusHighlightForeground": purple,
      "list.hoverBackground": highlight,
      "focusBorder": purple,
    },
  };
}
