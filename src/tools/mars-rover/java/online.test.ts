import { execFileSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { Worker } from "node:worker_threads";
import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";
import { sampleLayout } from "../layout";
import type { Reply, Request } from "./protocol";

// Exercise the production bundle in a real worker, including the headless
// library selection. No pre-built public/ directory is needed for npm test.
const temp = mkdtempSync(resolve("node_modules/rover-test-"));
const bootstrap = resolve(temp, "node.mjs");
const workers: Worker[] = [];

beforeAll(() => {
  execFileSync(
    process.execPath,
    ["build-rover.mjs", resolve(temp, "worker.mjs")],
    {
      cwd: "vendor/abstract-datatype-visualizer/upstream",
    },
  );
  writeFileSync(
    bootstrap,
    `
    import { parentPort } from "node:worker_threads";
    globalThis.self = {postMessage: value => parentPort.postMessage(value)};
    await import("./worker.mjs");
    parentPort.on("message", data => self.onmessage({data}));
  `,
  );
});
afterEach(async () => {
  await Promise.all(workers.splice(0).map((worker) => worker.terminate()));
});
afterAll(() => rmSync(temp, { recursive: true, force: true }));

async function prepare(source: string, layout = sampleLayout) {
  const worker = new Worker(bootstrap);
  workers.push(worker);
  function send(request: Request) {
    return new Promise<Reply>((resolve, reject) => {
      worker.once("error", reject);
      worker.once("message", (reply: Reply) => {
        worker.off("error", reject);
        if (reply.kind === "error") reject(new Error(reply.message));
        else resolve(reply);
      });
      worker.postMessage(request);
    });
  }
  expect(await send({ source, layout })).toEqual({ kind: "compiled" });
  return {
    async advance() {
      const reply = await send("advance");
      if (reply.kind !== "frame") throw new Error("Missing frame");
      return reply.step;
    },
  };
}

function program(body: string, members = "") {
  return `import greenfoot.*;
public class Testfahrt extends Rover {
  @Override public void act() {
    ${body}
  }
  ${members}
}`;
}

function run(body: string, members = "") {
  return prepare(program(body, members), sampleLayout);
}

describe("Java continuation", () => {
  it("exposes a frame even for an explicit zero delay", async () => {
    const mission = await run(
      "setzeMarke(); Greenfoot.delay(0); entferneMarke();",
    );
    const first = await mission.advance();
    expect(first.done).toBe(false);
    expect(first.world.actors.length).toBe(sampleLayout.actors.length + 1);
    expect((await mission.advance()).world.actors).toEqual(sampleLayout.actors);
  });

  it("exposes intermediate frames and returns from a delayed helper without re-entering act", async () => {
    const mission = await run(
      `
     cycles++;
     for (int i=0;i<2;++i) {
       System.out.println(cycles + ":" + trace(2));
     }
   `,
      `
     private int cycles;
     private int trace(int count) {
       int j=0;
       do {
         fahre();
         Greenfoot.delay(3);
         j++;
       } while(j<count);
       return getX();
     }
   `,
    );
    for (const x of [4, 5, 6, 7]) {
      const move = await mission.advance();
      expect(move.world.rover.x).toBe(x);
      expect(move.delay).toBe(1);
      expect(move.output).toBe(x === 6 ? "1:5\n" : "");
      expect(await mission.advance()).toMatchObject({
        delay: 3,
        done: false,
        world: { rover: { x } },
      });
    }
    expect(await mission.advance()).toMatchObject({
      done: true,
      output: "1:7\n",
    });
    expect((await mission.advance()).world.message).toBe("Zu steil!");
  });

  it("matches the Greenfoot delay trace at the reserved row and a hill", async () => {
    const mission = await prepare(
      program(`
     drehe("links");
     fahre();
     setRotation(0);
     fahre();
     fahre();
     setzeMarke();
     setzeMarke();
     entferneMarke();
     drehe("rechts");
     Greenfoot.delay(2);
     fahre();
   `),
      {
        rover: { x: 2, y: 0, rotation: 0 },
        actors: [{ x: 4, y: 1, kind: "hill", slope: 45 }],
        message: "",
      },
    );
    const trace = [];
    for (let i = 0; i < 7; i++) {
      const { world, done, delay } = await mission.advance();
      trace.push([
        world.rover.x,
        world.rover.y,
        world.rover.rotation,
        world.actors.length - 1,
        delay,
        done,
      ]);
    }
    expect(trace).toEqual([
      [2, 1, 270, 0, 1, false],
      [2, 1, 270, 0, 1, false],
      [3, 1, 0, 0, 1, false],
      [3, 1, 0, 0, 1, false],
      [3, 1, 90, 1, 2, false],
      [3, 2, 90, 1, 1, false],
      [3, 2, 90, 1, 0, true],
    ]);
  });

  it("resolves explicit imports and shares object state across delayed calls", async () => {
    const mission = await prepare(`import greenfoot.Greenfoot;
      class Counter { int n; int next() { return ++n; } }
      public class Fahrt extends Rover {
        Counter counter = new Counter();
        public void act() {
          Greenfoot.delay(2);
          System.out.println(counter.next());
        }
      }`);
    for (const n of [1, 2]) {
      expect(await mission.advance()).toMatchObject({
        delay: 2,
        done: false,
        line: 6,
      });
      expect(await mission.advance()).toMatchObject({
        done: true,
        output: n + "\n",
      });
    }
  });

  it("preserves fields and makes a fresh instance on reset", async () => {
    const source = program(
      "System.out.println(++count);",
      "private int count=6;",
    );
    const mission = await prepare(source, sampleLayout);
    expect((await mission.advance()).output).toBe("7\n");
    expect((await mission.advance()).output).toBe("8\n");
    expect((await (await prepare(source, sampleLayout)).advance()).output).toBe(
      "7\n",
    );
  });

  it("captures all analysis frames before removing a rock", async () => {
    const mission = await prepare(
      program("analysiereGestein(); System.out.println(gesteinVorhanden());"),
      {
        ...sampleLayout,
        rover: { x: 6, y: 6, rotation: 90 },
      },
    );
    for (const message of [
      "Gestein gefunden!",
      "Gestein untersucht! Wassergehalt ist 12%.",
      "",
    ]) {
      const step = await mission.advance();
      expect(step.delay).toBe(1);
      expect(step.world.message).toBe(message);
      expect(step.world.actors).toHaveLength(sampleLayout.actors.length);
    }
    expect(await mission.advance()).toMatchObject({
      done: true,
      output: "false\n",
    });
  });

  it("uses the relative sensors and marker stack", async () => {
    const mission = await run(`
     setRotation(90);
     setzeMarke();
     if (markeVorhanden() && !huegelVorhanden("rechts")) entferneMarke();
     else if (isAtEdge()) drehe("links");
     else drehe("rechts");
     System.out.println(getX()+":"+getY()+":"+getRotation()+":"+markeVorhanden());
   `);
    expect((await mission.advance()).output).toBe("3:6:90:false\n");
  });

  it.each([
    "while(true){}",
    "for(;;);",
    "do {} while(true);",
    "while(true){Greenfoot.delay(1);}",
  ])("bounds %s", async (body) => {
    const mission = await run(body);
    expect((await mission.advance()).done).toBe(false);
    expect((await mission.advance()).done).toBe(false);
  });
});

describe("Java semantics", () => {
  it("requires a single Rover subclass with its own act method", async () => {
    await expect(prepare("class A {}")).rejects.toThrow("extends Rover");
    await expect(prepare("class A extends Rover {}")).rejects.toThrow("act()");
    await expect(
      prepare(program("") + " class B extends Rover {}"),
    ).rejects.toThrow("genau eine Klasse");
  });

  it("records upstream arithmetic and String equality deviations", async () => {
    const mission = await run(`
     int n=2147483647;
     n++;
     System.out.println(n);
     System.out.println(2147483647+1);
     System.out.println(-9/2);
     System.out.println(n/-1);
     System.out.println(123456789*987654321);
     String p="a";
     System.out.println(p+"b"=="ab");
     System.out.println("a"+"b"=="ab");
     System.out.println((p+"b").equals("ab") && "".isEmpty());
   `);
    expect((await mission.advance()).output).toBe(
      "2147483648\n2147483648\n-4\n-2147483648\n121932631112635260\ntrue\ntrue\ntrue\n",
    );
  });

  it("evaluates operands left to right and skips short-circuited side effects", async () => {
    const mission = await run(
      `
     int n=3;
     boolean ok=true || n++>3;
     if(false && n++>1) return;
     int x;
     if(ok) x=pair(n++,++n); else x=0;
     while(n<8) n+=1;
     System.out.println(x+":"+n);
   `,
      "private int pair(int a,int b){return 10*a+b;}",
    );
    expect((await mission.advance()).output).toBe("35:8\n");
  });

  it("accepts computed String directions in Online-IDE", async () => {
    const mission = await run('String s="li"; drehe(s+"nks");');
    expect((await mission.advance()).world.rover.rotation).toBe(270);
  });

  it.each([
    "boolean n=1;",
    "int x=false+3;",
    "new WebSocket();",
    "new Thread();",
    "for(int n=0;n<1;n++){} n++;",
    "if(1)fahre();",
    "drehe(4);",
    "setRotation();",
    "fahre()",
    'fetch("url");',
    "System.exit(0);",
    "new HttpClient();",
    "window.alert(1);",
    "new Files();",
    "1++;",
    "return 3;",
    "int a = 0.1;",
  ])("diagnoses %s before execution", async (body) => {
    await expect(prepare(program(body))).rejects.toThrow(
      /Zeile \d+, Spalte \d+/,
    );
  });
  it("runs constructors, arrays, objects and overloads", async () => {
    const mission = await run(
      'System.out.println(sum(numbers[0]) + sum("a"));',
      `int[] numbers;
       public Testfahrt() { numbers = new int[] {4, 3}; }
       int sum(int n) { return n + numbers[1]; }
       int sum(String s) { return s.length(); }`,
    );
    expect((await mission.advance()).output).toBe("8\n");
  });
  it("locates runtime errors and bounds recursive calls", async () => {
    const mission = await run("int n=0;System.out.println(1/n);");
    await expect(mission.advance()).rejects.toThrow(
      /Laufzeitfehler · Zeile 4, Spalte/,
    );
    const recursion = await run("act();");
    await expect(recursion.advance()).rejects.toThrow(/verschachtelte/);
  });
});
