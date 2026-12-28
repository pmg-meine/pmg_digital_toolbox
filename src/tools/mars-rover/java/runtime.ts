import { RoverWorld, type WorldSnapshot } from "../world";
import { compile, isAssignment, type CheckedProgram } from "./check";
import {
  fail,
  type Expression,
  type Statement,
  type Token,
  type Variable,
} from "./syntax";

// Literals and constant expressions are interned. Each runtime concatenation
// has a distinct Java reference, even if its contents match a literal.
type Value = number | boolean | string | { text: string } | null | undefined;
type Frame = Map<Variable, Value>;
type Execution<T> = Generator<number | undefined, T>;
type ReturnValue = { value: Value } | undefined;

function text(value: Value) {
  return typeof value === "object" && value !== null
    ? value.text
    : String(value);
}

function binary(
  at: Token,
  op: string,
  left: Value,
  right: Value,
  constant: boolean,
): Value {
  if (op === "==") return left === right;
  if (op === "!=") return left !== right;
  if (op === "+" && (typeof left !== "number" || typeof right !== "number")) {
    const joined = text(left) + text(right);
    if (joined.length > 32768) fail(at, "Zeichenkette zu lang.");
    return constant ? joined : { text: joined };
  }
  const a = left as number;
  const b = right as number;
  if ((op === "/" || op === "%") && b === 0) fail(at, "Division durch null.");
  switch (op) {
    case "+":
      return (a + b) | 0;
    case "-":
      return (a - b) | 0;
    case "*":
      return Math.imul(a, b);
    case "/":
      return (a / b) | 0;
    case "%":
      return (a % b) | 0;
    case "<":
      return a < b;
    case ">":
      return a > b;
    case "<=":
      return a <= b;
    case ">=":
      return a >= b;
    default:
      fail(at, "Unbekannter Operator.");
  }
}

export type Step = {
  world: WorldSnapshot;
  output: string;
  delay: number;
  done: boolean;
};

export class Mission {
  private program: CheckedProgram;
  private world: RoverWorld;
  private fields: Frame = new Map();
  private depth = 0;
  private output = "";
  private cycle?: Execution<Value>;
  private started = false;

  constructor(source: string, layout: WorldSnapshot) {
    this.program = compile(source);
    this.world = new RoverWorld(layout);
    for (const field of this.program.fields) {
      this.fields.set(
        field,
        field.type === "int" ? 0 : field.type === "boolean" ? false : null,
      );
    }
  }

  // Bare yields are scheduling checkpoints. Numeric yields are observable
  // Greenfoot delay boundaries. Only a completed generator starts a new act.
  advance(budget = 2000): Step {
    this.cycle ??= this.act();
    for (let i = 0; i < budget; i++) {
      const next = this.cycle.next();
      if (next.done) {
        this.cycle = undefined;
        break;
      }
      if (next.value !== undefined) return this.snapshot(next.value);
    }
    return this.snapshot(0);
  }
  snapshot(delay: number): Step {
    const output = this.output;
    this.output = "";
    return { output, delay, done: !this.cycle, world: this.world.snapshot() };
  }
  private *act(): Execution<Value> {
    if (!this.started) {
      this.started = true;
      for (const field of this.program.fields) {
        if (field.initial)
          this.fields.set(
            field,
            yield* this.evaluate(field.initial, new Map()),
          );
      }
    }
    return yield* this.invoke("act", []);
  }
  private *invoke(name: string, args: Value[]): Execution<Value> {
    const method = this.program.methods.get(name)!;
    if (++this.depth > 64)
      fail(method.at, "Zu viele verschachtelte Methodenaufrufe.");
    const frame: Frame = new Map();
    method.parameters.forEach((v, i) => frame.set(v, args[i]));
    const result = yield* this.execute(method.body, frame);
    this.depth--;
    return result?.value;
  }
  private *execute(stmt: Statement, frame: Frame): Execution<ReturnValue> {
    yield;
    switch (stmt.kind) {
      case "block":
        for (const item of stmt.statements) {
          const returned = yield* this.execute(item, frame);
          if (returned) return returned;
        }
        break;
      case "declare": {
        const v = stmt.variable;
        frame.set(
          v,
          v.initial ? yield* this.evaluate(v.initial, frame) : undefined,
        );
        break;
      }
      case "return":
        return {
          value: stmt.expression
            ? yield* this.evaluate(stmt.expression, frame)
            : undefined,
        };
      case "evaluate":
        yield* this.evaluate(stmt.expression, frame);
        break;
      case "if": {
        const branch = (yield* this.evaluate(stmt.condition, frame))
          ? stmt.yes
          : stmt.no;
        if (branch) return yield* this.execute(branch, frame);
        break;
      }
      case "loop": {
        if (stmt.init) yield* this.execute(stmt.init, frame);
        let first = stmt.first;
        while (
          first ||
          !stmt.condition ||
          (yield* this.evaluate(stmt.condition, frame))
        ) {
          first = false;
          const returned = yield* this.execute(stmt.body, frame);
          if (returned) return returned;
          if (stmt.update) yield* this.evaluate(stmt.update, frame);
        }
        break;
      }
    }
    return undefined;
  }

  private assign(target: Expression, frame: Frame, value: Value) {
    const variable = this.program.bindings.get(target)!;
    const scope = this.fields.has(variable) ? this.fields : frame;
    scope.set(variable, value);
    return value;
  }

  private *evaluate(expr: Expression, frame: Frame): Execution<Value> {
    yield;
    const op = expr.at.text;
    switch (expr.kind) {
      case "literal":
        return expr.value;
      case "variable": {
        const variable = this.program.bindings.get(expr)!;
        return this.fields.has(variable)
          ? this.fields.get(variable)
          : frame.get(variable);
      }
      case "unary": {
        const value = yield* this.evaluate(expr.operand, frame);
        if (op === "!") return !value;
        const n = value as number;
        if (op === "-") return -n | 0;
        if (op === "+") return n;
        const next = (n + (op === "++" ? 1 : -1)) | 0;
        this.assign(expr.operand, frame, next);
        return expr.postfix ? n : next;
      }
      case "binary": {
        if (op === "=")
          return this.assign(
            expr.left,
            frame,
            yield* this.evaluate(expr.right, frame),
          );
        const left = yield* this.evaluate(expr.left, frame);
        if (op === "&&")
          return left && (yield* this.evaluate(expr.right, frame));
        if (op === "||")
          return left || (yield* this.evaluate(expr.right, frame));
        const right = yield* this.evaluate(expr.right, frame);
        if (isAssignment(op))
          return this.assign(
            expr.left,
            frame,
            binary(expr.at, op[0], left, right, false),
          );
        return binary(
          expr.at,
          op,
          left,
          right,
          this.program.constants.has(expr),
        );
      }
      case "call": {
        const receiver = expr.receiver
          ? yield* this.evaluate(expr.receiver, frame)
          : undefined;
        const args: Value[] = [];
        for (const arg of expr.args)
          args.push(yield* this.evaluate(arg, frame));
        if (expr.receiver) {
          if (receiver === null) fail(expr.at, "Zeichenkette ist null.");
          return expr.name === "isEmpty"
            ? text(receiver) === ""
            : args[0] !== null && text(receiver) === text(args[0]);
        }
        if (this.program.methods.has(expr.name))
          return yield* this.invoke(expr.name, args);
        if (expr.name === "System.out.println") {
          this.output = (
            this.output +
            (args.length ? text(args[0]) : "") +
            "\n"
          ).slice(-8192);
          return;
        }
        return yield* this.native(expr.at, expr.name, args[0]);
      }
    }
  }

  private *native(at: Token, name: string, arg: Value): Execution<Value> {
    const world = this.world;
    // The template compares directions with Java reference equality.
    const direction = typeof arg === "string" ? arg : "";
    let result: Value;
    const previous = world.message;
    switch (name) {
      case "Greenfoot.delay":
        yield Math.max(0, arg as number);
        return;
      case "getX":
        return world.position.x;
      case "getY":
        return world.position.y;
      case "getRotation":
        return world.position.rotation;
      case "setRotation":
        world.setRotation(arg as number);
        return;
      case "isAtEdge":
        return world.isAtEdge();
      case "markeVorhanden":
        return world.markeVorhanden();
      case "setzeMarke":
        world.setzeMarke();
        return;
      case "entferneMarke":
        world.entferneMarke();
        return;
      case "fahre": {
        const branch = world.fahre();
        if (branch === "move") {
          const message = world.message;
          world.showMessage(previous);
          yield 1;
          world.showMessage(message);
        }
        // Both the north guard and the subsequent no-movement check
        // display the same message in this case.
        if (branch === "top") yield 1;
        break;
      }
      case "drehe":
        world.drehe(direction);
        break;
      case "huegelVorhanden":
        result = world.huegelVorhanden(direction);
        break;
      case "gesteinVorhanden":
        result = world.gesteinVorhanden();
        break;
      case "analysiereGestein": {
        const found = world.gesteinVorhanden();
        if (found) yield 1;
        world.describeRock();
        yield 1;
        world.showMessage("");
        if (found) {
          yield 1;
          world.removeRock();
        }
        return;
      }
      default:
        fail(at, "Unbekannter Rover-Befehl.");
    }
    if (world.message !== previous) {
      yield 1;
      world.showMessage("");
    }
    return result;
  }
}
