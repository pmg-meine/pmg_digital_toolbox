import {
  fail,
  tokenize,
  type Expression,
  type Statement,
  type Token,
  type Program,
  type Type,
  type Variable,
} from "./syntax";

const precedence = [
  ["=", "+=", "-=", "*=", "/=", "%="],
  ["||"],
  ["&&"],
  ["==", "!="],
  ["<", ">", "<=", ">="],
  ["+", "-"],
  ["*", "/", "%"],
];
const types = ["int", "boolean", "String"];
const reserved = new Set(
  "abstract assert boolean break byte case catch char class const continue default do double else enum extends final finally float for goto if implements import instanceof int interface long native new package private protected public return short static strictfp super switch synchronized this throw throws transient try void volatile while true false null _".split(
    " ",
  ),
);

export class Parser {
  private index = 0;
  private readonly tokens: Token[];
  constructor(source: string) {
    this.tokens = tokenize(
      source.replaceAll("\r\n", "\n").replaceAll("\r", "\n"),
    );
  }
  private get current() {
    return this.tokens[this.index];
  }
  private matches(text: string) {
    return this.current.kind !== "string" && this.current.text === text;
  }
  private accept(text: string) {
    if (!this.matches(text)) return false;
    this.index++;
    return true;
  }
  private expect(text: string) {
    if (!this.accept(text)) fail(this.current, "„" + text + "“ erwartet.");
  }
  private identifier() {
    const token = this.current;
    if (token.kind !== "name" || reserved.has(token.text))
      fail(
        token,
        "Name erwartet. Dieses Schlüsselwort oder Zeichen ist hier nicht erlaubt.",
      );
    this.index++;
    return token;
  }
  private type(): Type {
    if (!types.includes(this.current.text) || this.current.kind !== "name")
      fail(this.current, "Erwartet wird int, boolean oder String.");
    return this.tokens[this.index++].text as Type;
  }

  parse(): Program {
    while (this.accept("import")) {
      this.expect("greenfoot");
      this.expect(".");
      if (!this.accept("*")) this.expect("Greenfoot");
      this.expect(";");
    }
    this.accept("public");
    this.expect("class");
    const name = this.identifier();
    if (["Rover", "String", "Greenfoot", "System"].includes(name.text))
      fail(name, "Dieser Klassenname ist bereits belegt.");
    this.expect("extends");
    this.expect("Rover");
    this.expect("{");
    const program: Program = { fields: [], methods: new Map() };
    while (!this.accept("}")) {
      const override = this.accept("@");
      if (override) this.expect("Override");
      const isPublic = this.accept("public");
      if (!isPublic && !this.accept("protected")) this.accept("private");
      const type = this.accept("void") ? "void" : this.type();
      const at = this.identifier();
      if (override && (at.text !== "act" || !this.matches("(")))
        fail(at, "@Override wird nur für act() unterstützt.");
      if (!this.accept("(")) {
        if (type === "void") fail(at, "Ein Feld kann nicht void sein.");
        program.fields.push({ at, type, initial: this.initializer() });
        this.expect(";");
        continue;
      }
      const parameters: Variable[] = [];
      if (!this.accept(")")) {
        do {
          parameters.push({ type: this.type(), at: this.identifier() });
        } while (this.accept(","));
        this.expect(")");
      }
      if (
        at.text === "act" &&
        (!isPublic || type !== "void" || parameters.length)
      )
        fail(at, "Erwartet wird public void act().");
      if (program.methods.has(at.text))
        fail(at, "Doppelter Methodenname. Überladen wird nicht unterstützt.");
      program.methods.set(at.text, {
        at,
        type,
        parameters,
        body: this.block(),
      });
    }
    if (this.current.kind !== "end")
      fail(this.current, "Nur eine Rover-Klasse pro Programm.");
    if (!program.methods.has("act")) fail(name, "Es fehlt public void act().");
    return program;
  }

  private initializer() {
    return this.accept("=") ? this.expression() : undefined;
  }
  private block(): Statement {
    const at = this.current;
    this.expect("{");
    const statements: Statement[] = [];
    while (!this.accept("}")) {
      if (this.current.kind === "end")
        fail(this.current, "Schließende Klammer „}“ fehlt.");
      statements.push(this.statement(true));
    }
    return { at, kind: "block", statements };
  }
  private parenthesized() {
    this.expect("(");
    const value = this.expression();
    this.expect(")");
    return value;
  }
  private statement(allowDeclaration = false): Statement {
    const at = this.current;
    if (this.matches("{")) return this.block();
    if (this.accept(";")) return { at, kind: "block", statements: [] };
    if (this.accept("if")) {
      const condition = this.parenthesized();
      const yes = this.statement();
      const no = this.accept("else") ? this.statement() : undefined;
      return { at, kind: "if", condition, yes, no };
    }
    if (this.accept("while"))
      return {
        at,
        kind: "loop",
        first: false,
        condition: this.parenthesized(),
        body: this.statement(),
      };
    if (this.accept("do")) {
      const body = this.statement();
      this.expect("while");
      const condition = this.parenthesized();
      this.expect(";");
      return { at, kind: "loop", first: true, condition, body };
    }
    if (this.accept("for")) {
      this.expect("(");
      const init = this.simpleStatement(true);
      const condition = this.matches(";") ? undefined : this.expression();
      this.expect(";");
      const update = this.matches(")") ? undefined : this.expression();
      this.expect(")");
      return {
        at,
        kind: "loop",
        first: false,
        init,
        condition,
        update,
        body: this.statement(),
      };
    }
    if (this.accept("return")) {
      const expression = this.matches(";") ? undefined : this.expression();
      this.expect(";");
      return { at, kind: "return", expression };
    }
    return this.simpleStatement(allowDeclaration);
  }
  private simpleStatement(allowDeclaration: boolean): Statement {
    const at = this.current;
    if (this.accept(";")) return { at, kind: "block", statements: [] };
    if (allowDeclaration && at.kind === "name" && types.includes(at.text)) {
      const variable = {
        type: this.type(),
        at: this.identifier(),
        initial: this.initializer(),
      };
      this.expect(";");
      return { at, kind: "declare", variable };
    }
    const expression = this.expression();
    this.expect(";");
    return { at, kind: "evaluate", expression };
  }

  // Assignments associate to the right. All other binary operators associate to the left.
  private expression(minimum = 0): Expression {
    let left = this.primary();
    while (this.current.kind === "symbol") {
      const at = this.current;
      const level = precedence.findIndex((group) => group.includes(at.text));
      if (level < minimum) break;
      this.index++;
      const right = this.expression(level === 0 ? 0 : level + 1);
      left = { at, kind: "binary", left, right };
    }
    return left;
  }
  private primary(): Expression {
    const at = this.current;
    if (at.kind === "symbol" && ["!", "-", "+", "++", "--"].includes(at.text)) {
      this.index++;
      if (at.text === "-" && this.accept("2147483648"))
        return { at, kind: "literal", value: -2147483648 };
      return { at, kind: "unary", operand: this.primary(), postfix: false };
    }
    let value: Expression;
    if (at.kind === "string" || at.kind === "number") {
      this.index++;
      if (at.kind === "number" && Number(at.text) > 2147483647)
        fail(at, "Zahl außerhalb des int-Bereichs.");
      value = {
        at,
        kind: "literal",
        value: at.kind === "number" ? Number(at.text) : at.text,
      };
    } else if (this.accept("true") || this.accept("false")) {
      value = { at, kind: "literal", value: at.text === "true" };
    } else if (this.matches("(")) {
      value = this.parenthesized();
    } else {
      const field = this.accept("this");
      if (field) this.expect(".");
      const id = this.identifier();
      let name = id.text;
      if (!field && (name === "System" || name === "Greenfoot")) {
        this.expect(".");
        if (name === "System") {
          this.expect("out");
          this.expect(".");
          this.expect("println");
          name = "System.out.println";
        } else {
          this.expect("delay");
          name = "Greenfoot.delay";
        }
        value = { at: id, kind: "call", name, args: this.args() };
      } else if (this.matches("("))
        value = { at: id, kind: "call", name, args: this.args() };
      else value = { at: id, kind: "variable", field };
    }
    while (this.accept(".")) {
      const member = this.identifier();
      value = {
        at: member,
        kind: "call",
        name: member.text,
        args: this.args(),
        receiver: value,
      };
    }
    const op = this.current;
    if (this.accept("++") || this.accept("--"))
      return { at: op, kind: "unary", operand: value, postfix: true };
    return value;
  }
  private args() {
    const args: Expression[] = [];
    this.expect("(");
    if (!this.accept(")")) {
      do {
        args.push(this.expression());
      } while (this.accept(","));
      this.expect(")");
    }
    return args;
  }
}
