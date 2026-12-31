import type { editor, IPosition, languages } from "monaco-editor";
import { Lexer } from "../compiler/java/lexer/Lexer";
import { TokenType as T } from "../compiler/java/TokenType";

const controls = [
  T.keywordIf,
  T.keywordFor,
  T.keywordWhile,
  T.keywordSwitch,
  T.keywordCatch,
];
const punctuation = [
  T.semicolon,
  T.comma,
  T.rightBracket,
  T.rightSquareBracket,
  T.dot,
];

// Only edit whitespace between Java tokens. Braces and semicolons inside
// comments and literals never participate in indentation or line breaks.
export function allmanEdits(
  model: editor.ITextModel,
  tabSize: number,
  typedBrace?: IPosition,
): languages.TextEdit[] {
  const { tokens } = new Lexer().lex(model.getValue());
  const edits: languages.TextEdit[] = [];
  let previous: T | undefined;
  let line = 1;
  let column = 1;
  let depth = 0;
  let parentheses = 0;
  for (const { tt, range } of tokens) {
    if (
      tt === T.space ||
      tt === T.tab ||
      tt === T.newline ||
      tt === T.endofSourcecode
    )
      continue;
    // The pinned lexer's @ token starts one column before the annotation.
    const startColumn = range.startColumn + (tt === T.at ? 1 : 0);
    const gap = {
      startLineNumber: line,
      startColumn: column,
      endLineNumber: range.startLineNumber,
      endColumn: startColumn,
    };
    if (tt === T.rightCurlyBracket) depth = Math.max(0, depth - 1);
    const existing = model.getValueInRange(gap);
    const breaks = range.startLineNumber - line;
    const blockBreak =
      tt === T.leftCurlyBracket ||
      tt === T.rightCurlyBracket ||
      previous === T.leftCurlyBracket ||
      (previous === T.rightCurlyBracket && !punctuation.includes(tt)) ||
      (previous === T.semicolon && parentheses === 0);
    let text = existing;
    if (previous === undefined) {
      text = "";
    } else if (breaks || (blockBreak && tt !== T.comment)) {
      text =
        "\n".repeat(Math.max(1, Math.min(breaks, 2))) +
        " ".repeat(depth * tabSize);
    } else if (
      (controls.includes(previous) && tt === T.leftBracket) ||
      previous === T.comma ||
      previous === T.semicolon ||
      tt === T.comment
    ) {
      text = " ";
    }

    const matchesBrace =
      tt === T.leftCurlyBracket &&
      range.endLineNumber === typedBrace?.lineNumber &&
      range.endColumn === typedBrace.column;
    if (
      (!typedBrace || matchesBrace) &&
      text !== existing &&
      !existing.trim()
    ) {
      edits.push({ range: gap, text });
    }
    if (matchesBrace) break;
    if (tt === T.leftCurlyBracket) depth++;
    if (tt === T.leftBracket) parentheses++;
    if (tt === T.rightBracket) parentheses = Math.max(0, parentheses - 1);
    previous = tt;
    line = range.endLineNumber;
    column = range.endColumn;
  }
  return edits;
}
