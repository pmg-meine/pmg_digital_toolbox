import { Parser } from "./parser";
import {
  fail,
  type Expression,
  type Program,
  type Statement,
  type Token,
  type Type,
  type Variable,
} from "./syntax";

const signatures = new Map<string, [Type, ...Type[]]>([
  ["fahre", ["void"]],
  ["drehe", ["void", "String"]],
  ["huegelVorhanden", ["boolean", "String"]],
  ["markeVorhanden", ["boolean"]],
  ["entferneMarke", ["void"]],
  ["setzeMarke", ["void"]],
  ["gesteinVorhanden", ["boolean"]],
  ["analysiereGestein", ["void"]],
  ["getX", ["int"]],
  ["getY", ["int"]],
  ["getRotation", ["int"]],
  ["setRotation", ["void", "int"]],
  ["isAtEdge", ["boolean"]],
  ["Greenfoot.delay", ["void", "int"]],
]);

export type CheckedProgram = Program & {
  bindings: Map<Expression, Variable>;
  constants: Set<Expression>;
};

export function compile(source: string): CheckedProgram {
  const program = new Parser(source).parse();
  const checked = {
    ...program,
    bindings: new Map<Expression, Variable>(),
    constants: new Set<Expression>(),
  };
  new Checker(checked).check();
  return checked;
}

function requireType(at: Token, actual: Type, expected: Type) {
  if (actual !== expected)
    fail(at, "Erwartet wird " + expected + ", gefunden wurde " + actual + ".");
}

function requireAction(expr: Expression) {
  if (expr.kind === "call") return;
  if (expr.kind === "unary" && ["++", "--"].includes(expr.at.text)) return;
  if (expr.kind === "binary" && isAssignment(expr.at.text)) return;
  fail(expr.at, "Aufruf, Zuweisung oder Inkrement erwartet.");
}

export function isAssignment(op: string) {
  return ["=", "+=", "-=", "*=", "/=", "%="].includes(op);
}

class Checker {
  private fields = new Map<string, Variable>();
  private locals = new Map<string, Variable>();
  private initialized = new Set<Variable>();
  private result: Type = "void";

  constructor(private program: CheckedProgram) {}

  check() {
    for (const field of this.program.fields) {
      if (this.fields.has(field.at.text))
        fail(field.at, "Feld bereits vorhanden.");
      if (field.initial) this.expect(field.initial, field.type);
      this.fields.set(field.at.text, field);
    }
    for (const [name, method] of this.program.methods) {
      if (signatures.has(name))
        fail(
          method.at,
          "Rover-Methoden können hier nicht überschrieben werden.",
        );
      this.result = method.type;
      this.locals.clear();
      this.initialized.clear();
      for (const parameter of method.parameters) {
        this.declare(parameter);
        this.initialized.add(parameter);
      }
      if (!this.statement(method.body) && method.type !== "void")
        fail(method.at, "Rückgabewert fehlt.");
    }
  }

  private declare(variable: Variable) {
    const { at, initial, type } = variable;
    if (this.locals.has(at.text)) fail(at, "Variable bereits vorhanden.");
    this.locals.set(at.text, variable);
    if (initial) {
      this.expect(initial, type);
      this.initialized.add(variable);
    }
  }

  // Returns true if control cannot fall through to the next statement.
  private statement(stmt: Statement): boolean {
    switch (stmt.kind) {
      case "block": {
        const outer = this.locals;
        this.locals = new Map(outer);
        let ends = false;
        for (const item of stmt.statements) {
          if (ends) fail(item.at, "Anweisung nicht erreichbar.");
          ends = this.statement(item);
        }
        this.locals = outer;
        return ends;
      }
      case "return":
        if (stmt.expression && this.result === "void")
          fail(stmt.at, "Eine void-Methode gibt keinen Wert zurück.");
        requireType(
          stmt.at,
          stmt.expression ? this.type(stmt.expression) : "void",
          this.result,
        );
        return true;
      case "declare":
        this.declare(stmt.variable);
        break;
      case "evaluate":
        requireAction(stmt.expression);
        this.type(stmt.expression);
        break;
      case "if": {
        this.expect(stmt.condition, "boolean");
        const before = new Set(this.initialized);
        const yesEnds = this.statement(stmt.yes);
        const yes = this.initialized;
        this.initialized = before;
        const noEnds = stmt.no ? this.statement(stmt.no) : false;
        if (noEnds) this.initialized = yes;
        else if (!yesEnds)
          for (const v of this.initialized)
            if (!yes.has(v)) this.initialized.delete(v);
        return yesEnds && noEnds;
      }
      case "loop": {
        const outer = this.locals;
        this.locals = new Map(outer);
        if (stmt.init) this.statement(stmt.init);
        if (stmt.condition && !stmt.first)
          this.expect(stmt.condition, "boolean");
        const before = new Set(this.initialized);
        const ends = this.statement(stmt.body);
        if (stmt.update) {
          requireAction(stmt.update);
          this.type(stmt.update);
        }
        if (stmt.condition && stmt.first)
          this.expect(stmt.condition, "boolean");
        if (!stmt.first) this.initialized = before;
        this.locals = outer;
        return (
          (stmt.first && ends) ||
          !stmt.condition ||
          (stmt.condition.kind === "literal" && stmt.condition.value === true)
        );
      }
    }
    return false;
  }

  private expect(expr: Expression, expected: Type) {
    requireType(expr.at, this.type(expr), expected);
  }
  private variable(expr: Expression, read: boolean) {
    if (expr.kind !== "variable") fail(expr.at, "Variable erwartet.");
    const name = expr.at.text;
    const local = expr.field ? undefined : this.locals.get(name);
    const variable = local ?? this.fields.get(name);
    if (!variable) fail(expr.at, "Unbekannte Variable „" + name + "“.");
    if (local && read && !this.initialized.has(local))
      fail(expr.at, "„" + name + "“ hat noch keinen Wert.");
    this.program.bindings.set(expr, variable);
    return variable;
  }
  private type(expr: Expression): Type {
    const { at } = expr;
    switch (expr.kind) {
      case "literal":
        this.program.constants.add(expr);
        return typeof expr.value === "number"
          ? "int"
          : typeof expr.value === "boolean"
            ? "boolean"
            : "String";
      case "variable":
        return this.variable(expr, true).type;
      case "unary": {
        if (["++", "--"].includes(at.text)) this.variable(expr.operand, true);
        const expected = at.text === "!" ? "boolean" : "int";
        this.expect(expr.operand, expected);
        if (this.program.constants.has(expr.operand))
          this.program.constants.add(expr);
        return expected;
      }
      case "binary": {
        const op = at.text;
        if (isAssignment(op)) {
          const target = this.variable(expr.left, op !== "=");
          const right = this.type(expr.right);
          if (op === "=") requireType(at, right, target.type);
          else
            requireType(
              at,
              this.binary(at, op[0], target.type, right),
              target.type,
            );
          this.initialized.add(target);
          return target.type;
        }
        const left = this.type(expr.left);
        const before =
          op === "&&" || op === "||" ? new Set(this.initialized) : undefined;
        const right = this.type(expr.right);
        if (before) this.initialized = before;
        if (
          this.program.constants.has(expr.left) &&
          this.program.constants.has(expr.right)
        )
          this.program.constants.add(expr);
        return this.binary(at, op, left, right);
      }
      case "call": {
        const { receiver, name, args } = expr;
        if (receiver) {
          this.expect(receiver, "String");
          if (name === "isEmpty" && !args.length) return "boolean";
          if (name === "equals" && args.length === 1) {
            this.expect(args[0], "String");
            return "boolean";
          }
          fail(
            at,
            "Unterstützt werden String.isEmpty() und String.equals(String).",
          );
        }
        if (name === "System.out.println") {
          if (
            args.length > 1 ||
            (args.length === 1 && this.type(args[0]) === "void")
          )
            fail(at, "println erwartet höchstens einen Wert.");
          return "void";
        }
        const method = this.program.methods.get(name);
        const signature = signatures.get(name);
        if (!method && !signature)
          fail(at, "Unbekannte Methode „" + name + "“.");
        const params = method
          ? method.parameters.map((p) => p.type)
          : signature!.slice(1);
        if (args.length !== params.length)
          fail(at, "Erwartet wird " + name + "(" + params.join(", ") + ").");
        args.forEach((arg, i) => this.expect(arg, params[i]));
        return method ? method.type : signature![0];
      }
    }
  }
  private binary(at: Token, op: string, left: Type, right: Type): Type {
    if (left === "void" || right === "void")
      fail(at, "Eine void-Methode liefert keinen Wert.");
    if (op === "+" && (left === "String" || right === "String"))
      return "String";
    if (op === "==" || op === "!=") {
      requireType(at, right, left);
      return "boolean";
    }
    const logical = op === "&&" || op === "||";
    const expected = logical ? "boolean" : "int";
    requireType(at, left, expected);
    requireType(at, right, expected);
    return logical || ["<", ">", "<=", ">="].includes(op) ? "boolean" : "int";
  }
}
