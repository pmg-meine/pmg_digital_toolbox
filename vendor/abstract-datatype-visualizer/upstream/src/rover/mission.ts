import { Interpreter } from "../compiler/common/interpreter/Interpreter";
import { DummyPrintManager } from "../compiler/common/interpreter/IPrintManager";
import { SchedulerState } from "../compiler/common/interpreter/SchedulerState";
import { Program } from "../compiler/common/interpreter/Program";
import { JavaCompiler } from "../compiler/java/JavaCompiler";
import { JavaClass } from "../compiler/java/types/JavaClass";
import { CompilerFile } from "../compiler/common/module/CompilerFile";
import type { GUIFile } from "../client/workspace/File";
import type { IRange } from "../compiler/common/range/Range";
import { RoverModule, Simulation } from "./RoverModule";
import type { Step } from "../../../../../src/tools/mars-rover/java/protocol";
import type { WorldSnapshot } from "../../../../../src/tools/mars-rover/world";

class Output extends DummyPrintManager {
  buffer = "";
  printIntern(text: string | undefined, newline: boolean) {
    this.buffer = (this.buffer + (text ?? "") + (newline ? "\n" : "")).slice(
      -8192,
    );
  }
}

function location(range?: IRange) {
  return range?.startLineNumber > 0
    ? `Zeile ${range.startLineNumber}, Spalte ${range.startColumn} · `
    : "";
}

async function compile(compiler: JavaCompiler) {
  const executable = await compiler.compileIfDirty();
  if (!executable)
    throw new Error("Java-Programm konnte nicht kompiliert werden.");
  const issue = executable
    .getAllErrors()
    .find((error) => error.level === "error");
  if (issue) throw new Error(location(issue.range) + issue.message);
  return executable;
}

export class Mission {
  private output = new Output();
  private sim: Simulation;
  private interpreter: Interpreter;
  private file = new CompilerFile("Mission.java");
  private line?: number;

  constructor(layout: WorldSnapshot) {
    this.sim = new Simulation(layout);
  }

  async prepare(source: string) {
    const compiler = new JavaCompiler();
    compiler.setAdditionalModules(new RoverModule(this.sim));
    this.file.setText(source);
    compiler.setFiles([this.file]);
    await compile(compiler);
    // Resolve the entry point from Java types, without rewriting the student's class.
    const classes = compiler.moduleManager
      .getModules()[0]
      .types.filter(
        (type): type is JavaClass =>
          type instanceof JavaClass &&
          type.getExtends()?.identifier === "Rover",
      );
    if (classes.length !== 1)
      throw new Error("Definiere genau eine Klasse mit „extends Rover“.");
    const rover = classes[0];
    if (
      !rover.methods.some(
        (m) =>
          m.identifier === "act" && !m.isStatic && m.parameters.length === 0,
      )
    ) {
      throw new Error(
        location(rover.identifierRange) +
          "Die Methode public void act() fehlt.",
      );
    }

    // One ordinary Java object lives on the driver stack across all Act requests.
    const driver = new CompilerFile("Simulation.java");
    this.sim.driver = driver;
    driver.setText(`${rover.identifier} rover = new ${rover.identifier}();
      while (true) { rover.act(); RoverClock.finish(); }`);
    compiler.setFiles([this.file, driver]);
    const executable = await compile(compiler);
    this.interpreter = new Interpreter(this.output);
    this.interpreter.isExternalTimer = true;
    this.interpreter.setExecutable(executable);
    if (!executable.isCompiledToJavascript)
      throw new Error("Das Programm kann nicht gestartet werden.");
    // Interpreter.start only compares file identities in headless mode.
    this.interpreter.start(driver as GUIFile);
    this.interpreter.scheduler.runsSynchronously = true;
  }

  advance(): Step {
    const { scheduler } = this.interpreter;
    this.sim.done = false;
    for (let budget = 2000; budget > 0; budget--) {
      if (this.sim.pending) {
        const next = this.sim.pending.next();
        if (next.done === false) return this.snapshot(next.value);
        this.sim.pending = undefined;
      }
      const position = scheduler.getNextStepPosition();
      const program = position?.programOrmoduleOrFile;
      if (
        program instanceof Program &&
        program.module.file === this.file &&
        position.range?.startLineNumber > 0
      ) {
        this.line = position.range.startLineNumber;
      }
      if (scheduler.runningThreads[0]?.programStack.length > 256) {
        throw new Error("Zu viele verschachtelte Methodenaufrufe.");
      }
      scheduler.run(1);
      const error = this.interpreter.exception;
      if (error || scheduler.state !== SchedulerState.running) {
        throw new Error(
          location(error?.range) +
            (error?.message || "Programm vorzeitig beendet."),
        );
      }
      if (this.sim.done) break;
    }
    return this.snapshot(0);
  }

  snapshot(delay: number): Step {
    const output = this.output.buffer;
    this.output.buffer = "";
    return {
      output,
      delay,
      done: this.sim.done,
      world: this.sim.world.snapshot(),
      line: this.sim.done ? undefined : this.line,
    };
  }
}
