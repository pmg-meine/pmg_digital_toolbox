import { Interpreter } from "../compiler/common/interpreter/Interpreter";
import { DummyPrintManager } from "../compiler/common/interpreter/IPrintManager";
import { SchedulerState } from "../compiler/common/interpreter/SchedulerState";
import type { Thread } from "../compiler/common/interpreter/Thread";
import type { Module } from "../compiler/common/module/Module";
import type { Step as Instruction } from "../compiler/common/interpreter/Step";
import { Inspection } from "./inspection";
import { breakpointStep, sourceRange } from "./source";
import { JavaCompiler } from "../compiler/java/JavaCompiler";
import { JavaClass } from "../compiler/java/types/JavaClass";
import { CompilerFile } from "../compiler/common/module/CompilerFile";
import type { GUIFile } from "../client/workspace/File";
import type { IRange } from "../compiler/common/range/Range";
import { RoverModule, Simulation } from "./RoverModule";
import type {
  Step,
  DebugCommand,
  Suspension,
} from "../../../../../src/tools/mars-rover/java/protocol";
import type { WorldSnapshot } from "../../../../../src/tools/mars-rover/world";

class Output extends DummyPrintManager {
  // Suppress the IDE scheduler's internal timing report on exceptions.
  isTestPrintManager() {
    return true;
  }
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
  private module: Module;
  private thread: Thread;
  private inspection = new Inspection(this.file);
  private breakpoints = new Set<Instruction>();
  private stop?: Suspension;
  private stopAtSource = false;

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
    this.module = compiler.findModuleByFile(this.file);
    this.interpreter = new Interpreter(this.output);
    this.interpreter.isExternalTimer = true;
    this.interpreter.setExecutable(executable);
    if (!executable.isCompiledToJavascript)
      throw new Error("Das Programm kann nicht gestartet werden.");
    // Interpreter.start only compares file identities in headless mode.
    this.interpreter.start(driver as GUIFile);
    this.interpreter.scheduler.runsSynchronously = true;
    this.thread = this.interpreter.scheduler.getCurrentThread();
  }

  private configure(lines: number[]) {
    for (const step of this.breakpoints)
      step.clearBreakpoint(step.range.startLineNumber);
    this.breakpoints.clear();
    for (const line of lines) {
      const step = breakpointStep(this.module, line);
      if (step) {
        step.setBreakpoint(line);
        this.breakpoints.add(step);
      }
    }
  }

  inspect(reason: Suspension["reason"]) {
    if (this.stop) return this.stop;
    const scheduler = this.interpreter.scheduler;
    scheduler.unmarkCurrentlyExecutedSingleStep();
    this.stopAtSource = false;
    if (reason !== "error") this.interpreter.pause();
    this.stop = this.inspection.snapshot(
      this.thread,
      reason,
      !!this.sim.pending,
    );
    return this.stop;
  }

  private resume(command: DebugCommand) {
    const scheduler = this.interpreter.scheduler;
    const stopped = this.stop;
    this.stop = undefined;
    this.interpreter.setState(SchedulerState.running);
    // Only skip a breakpoint on the very instruction we already showed.
    // Removing it while stopped must not skip the following breakpoint.
    const atStatement =
      stopped && !this.sim.pending && sourceRange(scheduler.getNextStep());
    this.thread.haltAtNextBreakpoint = !(
      atStatement && scheduler.getNextStep()?.isBreakpoint()
    );
    if (command === "continue") return;

    // The full IDE's synchronous step-into loop cannot yield a Rover frame.
    // Use the same one-instruction scheduler here, across bounded requests.
    const finish = () => {
      this.stopAtSource = true;
    };
    if (stopped && command === "out") scheduler.stepOut(finish);
    else if (!atStatement || command === "into") finish();
    else scheduler.runSingleStepKeepingThread(false, finish);
  }

  advance(command?: DebugCommand, lines?: number[]): Step {
    const { scheduler } = this.interpreter;
    if (lines) this.configure(lines);
    if (this.stop && !command) return this.snapshot(0);
    let executeCurrent = !!this.stop && !this.sim.pending;
    if (command) this.resume(command);
    this.sim.done = false;
    for (let budget = 2000; budget > 0; budget--) {
      if (this.sim.pending) {
        const next = this.sim.pending.next();
        if (next.done === false) return this.snapshot(next.value);
        this.sim.pending = undefined;
      }
      const step = scheduler.getNextStep();
      const range = step?.module === this.module && sourceRange(step);
      if (range) {
        this.line = range.startLineNumber;
        if (this.stopAtSource && !executeCurrent) {
          this.inspect(step.isBreakpoint() ? "breakpoint" : "step");
          return this.snapshot(0);
        }
      }
      executeCurrent = false;
      this.inspection.record(this.thread);
      if (this.thread.programStack.length > 256) {
        throw new Error("Zu viele verschachtelte Methodenaufrufe.");
      }
      scheduler.run(1);
      const error = this.interpreter.exception;
      if (!error && scheduler.state === SchedulerState.paused) {
        this.inspect("breakpoint");
        return this.snapshot(0);
      }
      if (error || scheduler.state !== SchedulerState.running) {
        throw new Error(
          location(error?.range) +
            (error?.message || "Programm vorzeitig beendet."),
        );
      }
      if (this.sim.done) {
        scheduler.unmarkCurrentlyExecutedSingleStep();
        this.stopAtSource = false;
        break;
      }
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
      stop: this.stop,
      world: this.sim.world.snapshot(),
      line: this.sim.done ? undefined : this.line,
    };
  }
}
