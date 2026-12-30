import type { CompilerFile } from "../compiler/common/module/CompilerFile";
import { JavaLibraryModule } from "../compiler/java/module/libraries/JavaLibraryModule";
import type { LibraryDeclarations } from "../compiler/java/module/libraries/DeclareType";
import {
  ObjectClass,
  StringClass,
} from "../compiler/java/runtime/system/javalang/ObjectClassStringClass";
import type { Thread } from "../compiler/common/interpreter/Thread";
import type { CallbackFunction } from "../compiler/common/interpreter/StepFunction";
import { SystemModule as CoreModule } from "./CoreModule";
import {
  RoverWorld,
  type WorldSnapshot,
} from "../../../../../src/tools/mars-rover/world";

export class Simulation {
  world: RoverWorld;
  pending?: Generator<number, void>;
  done = false;
  driver?: CompilerFile;
  constructor(layout: WorldSnapshot) {
    this.world = new RoverWorld(layout);
  }

  *move() {
    const world = this.world;
    const previous = world.message;
    const branch = world.fahre();
    if (branch === "move") {
      const message = world.message;
      world.showMessage(previous);
      yield 1;
      world.showMessage(message);
    }
    // Both the north guard and the subsequent no-movement check show the message.
    if (branch === "top") yield 1;
    yield* this.message(previous);
  }

  *message(previous: string) {
    if (this.world.message !== previous) {
      yield 1;
      this.world.showMessage("");
    }
  }

  *analyse() {
    const world = this.world;
    const found = world.gesteinVorhanden();
    if (found) yield 1;
    world.describeRock();
    yield 1;
    world.showMessage("");
    if (found) {
      yield 1;
      world.removeRock();
    }
  }
}

function* delay(ticks: number) {
  yield Math.max(0, ticks);
}

export class RoverModule extends JavaLibraryModule {
  constructor(sim?: Simulation) {
    super();
    // The editor only needs declarations. Only the worker invokes these functions.
    const world = sim?.world;
    function method<T = void>(
      signature: string,
      comment: string,
      action: (arg: T) => void | number | boolean,
    ) {
      return {
        type: "method" as const,
        signature,
        comment,
        java(thread: Thread, callback: CallbackFunction, arg: T) {
          const previous = world.message;
          const result = action(arg);
          if (result !== undefined) thread.s.push(result);
          if (!sim.pending && previous !== world.message)
            sim.pending = sim.message(previous);
          callback?.();
        },
      };
    }
    class Rover extends ObjectClass {
      static __javaDeclarations: LibraryDeclarations = [
        {
          type: "declaration",
          signature: "class Rover extends Object",
          comment: "Steuert den Rover in der Marswelt.",
        },
        {
          type: "method",
          signature: "Rover()",
          native: function () {
            return this;
          },
        },
        method(
          "void act()",
          "Wird bei Act einmal und bei Run wiederholt aufgerufen.",
          () => {},
        ),
        method(
          "void fahre()",
          "Fährt ein Feld vorwärts, sofern der Weg frei ist.",
          () => {
            sim.pending = sim.move();
          },
        ),
        method(
          "void drehe(String richtung)",
          "Dreht den Rover um 90° nach „links“ oder „rechts“.",
          (s: StringClass) => world.drehe(s?.value ?? ""),
        ),
        method(
          "boolean huegelVorhanden(String richtung)",
          "Prüft „vorne“, „links“ oder „rechts“ auf einen Hügel.",
          (s: StringClass) => world.huegelVorhanden(s?.value ?? ""),
        ),
        method(
          "boolean markeVorhanden()",
          "Prüft das aktuelle Feld auf eine Marke.",
          () => world.markeVorhanden(),
        ),
        method(
          "void setzeMarke()",
          "Setzt eine Marke auf das aktuelle Feld.",
          () => world.setzeMarke(),
        ),
        method(
          "void entferneMarke()",
          "Entfernt eine Marke vom aktuellen Feld.",
          () => world.entferneMarke(),
        ),
        method(
          "boolean gesteinVorhanden()",
          "Prüft das aktuelle Feld auf Gestein.",
          () => world.gesteinVorhanden(),
        ),
        method(
          "void analysiereGestein()",
          "Zeigt das Analyseergebnis an und entfernt das Gestein.",
          () => {
            sim.pending = sim.analyse();
          },
        ),
        method(
          "int getX()",
          "Liefert die Spalte (0 bis 15).",
          () => world.position.x,
        ),
        method(
          "int getY()",
          "Liefert die Zeile (0 bis 11).",
          () => world.position.y,
        ),
        method(
          "int getRotation()",
          "Liefert die Ausrichtung in Grad. Osten entspricht 0°.",
          () => world.position.rotation,
        ),
        method(
          "void setRotation(int winkel)",
          "Setzt die Ausrichtung in Grad im Uhrzeigersinn ab Osten.",
          (angle: number) => world.setRotation(angle),
        ),
        method(
          "boolean isAtEdge()",
          "Prüft, ob der Rover am Weltrand steht.",
          () => world.isAtEdge(),
        ),
      ];
    }
    class Greenfoot extends ObjectClass {
      static __javaDeclarations: LibraryDeclarations = [
        { type: "declaration", signature: "class Greenfoot extends Object" },
        {
          type: "method",
          signature: "static void delay(int schritte)",
          comment: "Wartet die angegebene Anzahl an Simulationsschritten.",
          java: (_: Thread, ticks: number) => {
            sim.pending = delay(ticks);
          },
        },
      ];
    }
    // Static calls resolve by simple name in this compiler. Register the
    // package name too so both forms of the Greenfoot import are valid.
    class ImportedGreenfoot extends ObjectClass {
      static __javaDeclarations: LibraryDeclarations = [
        {
          type: "declaration",
          package: "greenfoot",
          signature: "class Greenfoot extends Object",
        },
        ...Greenfoot.__javaDeclarations.slice(1),
      ];
    }
    this.classesInterfacesEnums.push(Rover, Greenfoot, ImportedGreenfoot);
    if (sim) {
      class Clock extends ObjectClass {
        static __javaDeclarations: LibraryDeclarations = [
          { type: "declaration", signature: "class RoverClock extends Object" },
          {
            type: "method",
            signature: "static void finish()",
            java: (thread: Thread) => {
              if (thread.currentProgramState.program.module.file === sim.driver)
                sim.done = true;
            },
          },
        ];
      }
      this.classesInterfacesEnums.push(Clock);
    }
  }
  prepareSystemModule(system: CoreModule) {
    system.classesInterfacesEnums = new CoreModule().classesInterfacesEnums;
  }
  getStandardImports() {
    return [["greenfoot", "*"]];
  }
  isReplModule() {
    return false;
  }
  getCodeFragments() {
    return [];
  }
}
