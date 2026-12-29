const escapes = new Map([
  ["n", "\n"],
  ["r", "\r"],
  ["t", "\t"],
  ['"', '"'],
  ["\\", "\\"],
  ["b", "\b"],
  ["f", "\f"],
]);

export type Type = "int" | "boolean" | "String" | "void";
export type Token = {
  text: string;
  line: number;
  column: number;
  kind: "name" | "number" | "string" | "symbol" | "end";
};

export class SourceError extends Error {
  constructor(
    readonly at: Token,
    message: string,
  ) {
    super("Zeile " + at.line + ", Spalte " + at.column + " · " + message);
  }
}

export function fail(at: Token, message: string): never {
  throw new SourceError(at, message);
}

export function tokenize(source: string): Token[] {
  if (source.length > 50000)
    throw new Error("Maximal 50 000 Zeichen pro Klasse.");
  const tokens: Token[] = [];
  let line = 1,
    column = 1,
    index = 0;
  function take() {
    const char = source[index++];
    if (char === "\n") {
      line++;
      column = 1;
    } else column++;
    return char;
  }
  while (index < source.length) {
    const at = { line, column };
    let text = take();
    if (/\s/.test(text)) continue;
    if (text === "/" && source[index] === "/") {
      while (index < source.length && take() !== "\n") {}
      continue;
    }
    const token: Token = { ...at, text, kind: "symbol" };
    if (text === "/" && source[index] === "*") {
      take();
      while (index < source.length && !source.startsWith("*/", index)) take();
      if (index === source.length) fail(token, "Kommentar nicht geschlossen.");
      take();
      take();
      continue;
    }
    if (text === '"') {
      token.kind = "string";
      text = "";
      while (index < source.length && source[index] !== '"') {
        let c = take();
        if (c === "\n" || c === "\r")
          fail(token, "Zeilenumbruch in einer Zeichenkette.");
        if (c === "\\") {
          const escaped = take();
          c = escapes.get(escaped) ?? fail(token, "Unbekannte Escape-Sequenz.");
        }
        text += c;
      }
      if (take() !== '"') fail(token, "Zeichenkette nicht geschlossen.");
    } else if (/[\p{L}_$]/u.test(text)) {
      token.kind = "name";
      while (/[\p{L}\d_$]/u.test(source[index] ?? "")) text += take();
    } else if (/\d/.test(text)) {
      token.kind = "number";
      while (/\d/.test(source[index] ?? "")) text += take();
      if (text.length > 1 && text.startsWith("0"))
        fail(token, "Bitte Dezimalzahlen ohne führende Null verwenden.");
    } else if (
      [
        "++",
        "--",
        "==",
        "!=",
        "<=",
        ">=",
        "&&",
        "||",
        "+=",
        "-=",
        "*=",
        "/=",
        "%=",
      ].includes(text + source[index])
    )
      text += take();
    tokens.push({ ...token, text });
  }
  tokens.push({ text: "", kind: "end", line, column });
  return tokens;
}

export type Variable = { at: Token; type: Type; initial?: Expression };
export type Method = {
  at: Token;
  type: Type;
  parameters: Variable[];
  body: Statement;
};
export type Program = { fields: Variable[]; methods: Map<string, Method> };
export type Expression = { at: Token } & (
  | { kind: "literal"; value: number | boolean | string }
  | { kind: "variable"; field: boolean }
  | { kind: "call"; name: string; args: Expression[]; receiver?: Expression }
  | { kind: "unary"; operand: Expression; postfix: boolean }
  | { kind: "binary"; left: Expression; right: Expression }
);
export type Statement = { at: Token } & (
  | { kind: "block"; statements: Statement[] }
  | { kind: "declare"; variable: Variable }
  | { kind: "evaluate"; expression: Expression }
  | { kind: "return"; expression?: Expression }
  | { kind: "if"; condition: Expression; yes: Statement; no?: Statement }
  | {
      kind: "loop";
      first: boolean;
      init?: Statement;
      condition?: Expression;
      update?: Expression;
      body: Statement;
    }
);
