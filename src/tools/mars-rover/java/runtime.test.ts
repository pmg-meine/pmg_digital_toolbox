import { describe, expect, it } from "vitest";
import { sampleLayout } from "../layout";
import { compile } from "./check";
import { Mission } from "./runtime";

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
  return new Mission(program(body, members), sampleLayout);
}

describe("Java continuation", () => {
  it("exposes a frame even for an explicit zero delay", () => {
    const mission = run("setzeMarke(); Greenfoot.delay(0); entferneMarke();");
    const first = mission.advance();
    expect(first.done).toBe(false);
    expect(first.world.actors.length).toBe(sampleLayout.actors.length + 1);
    expect(mission.advance().world.actors).toEqual(sampleLayout.actors);
  });

  it("exposes intermediate frames and returns from a delayed helper without re-entering act", () => {
    const mission = run(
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
      const move = mission.advance();
      expect(move.world.rover.x).toBe(x);
      expect(move.delay).toBe(1);
      expect(move.output).toBe(x === 6 ? "1:5\n" : "");
      expect(mission.advance()).toMatchObject({
        delay: 3,
        done: false,
        world: { rover: { x } },
      });
    }
    expect(mission.advance()).toMatchObject({ done: true, output: "1:7\n" });
    expect(mission.advance().world.message).toBe("Zu steil!");
  });

  it("matches the Greenfoot delay trace at the reserved row and a hill", () => {
    const mission = new Mission(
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
      const { world, done, delay } = mission.advance();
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

  it("preserves fields and makes a fresh instance on reset", () => {
    const source = program(
      "System.out.println(++count);",
      "private int count=6;",
    );
    const mission = new Mission(source, sampleLayout);
    expect(mission.advance().output).toBe("7\n");
    expect(mission.advance().output).toBe("8\n");
    expect(new Mission(source, sampleLayout).advance().output).toBe("7\n");
  });

  it("captures all analysis frames before removing a rock", () => {
    const mission = new Mission(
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
      const step = mission.advance();
      expect(step.delay).toBe(1);
      expect(step.world.message).toBe(message);
      expect(step.world.actors).toHaveLength(sampleLayout.actors.length);
    }
    expect(mission.advance()).toMatchObject({ done: true, output: "false\n" });
  });

  it("uses the relative sensors and marker stack", () => {
    const mission = run(`
     setRotation(90);
     setzeMarke();
     if (markeVorhanden() && !huegelVorhanden("rechts")) entferneMarke();
     else if (isAtEdge()) drehe("links");
     else drehe("rechts");
     System.out.println(getX()+":"+getY()+":"+getRotation()+":"+markeVorhanden());
   `);
    expect(mission.advance().output).toBe("3:6:90:false\n");
  });

  it.each([
    "while(true){}",
    "for(;;);",
    "do {} while(true);",
    "while(true){Greenfoot.delay(1);}",
  ])("bounds %s", (body) => {
    const mission = run(body);
    expect(mission.advance(50).done).toBe(false);
    expect(mission.advance(50).done).toBe(false);
  });
});

describe("Java semantics", () => {
  it("matches OpenJDK int overflow, signed division and literal interning", () => {
    const mission = run(`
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
    expect(mission.advance().output).toBe(
      "-2147483648\n-2147483648\n-4\n-2147483648\n-67153019\nfalse\ntrue\ntrue\n",
    );
  });

  it("evaluates operands left to right and skips short-circuited side effects", () => {
    const mission = run(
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
    expect(mission.advance().output).toBe("35:8\n");
  });

  it("uses reference equality in the scenario direction argument", () => {
    const mission = run('String s="li"; drehe(s+"nks"); drehe("li"+"nks");');
    expect(mission.advance().world.message).toBe("Befehl nicht korrekt!");
    expect(mission.advance().world.rover.rotation).toBe(270);
  });

  it.each([
    "boolean n=1;",
    "int x=false+3;",
    "int n; System.out.println(n);",
    "int x=0; { int x=1; }",
    "for(int n=0;n<1;n++){} n++;",
    "if(1)fahre();",
    "drehe(4);",
    "setRotation();",
    "fahre()",
    'fetch("url");',
    "System.exit(0);",
    "new HttpClient();",
    "window.alert(1);",
    "int x=2147483648;",
    "1++;",
    "return 3;",
    "int a = 0.1;",
  ])("diagnoses %s before execution", (body) => {
    expect(() => compile(program(body))).toThrow(/Zeile \d+, Spalte \d+/);
  });
  it("locates runtime errors", () => {
    expect(() => run("int x=1/0;").advance()).toThrow(
      "Zeile 4, Spalte 12 · Division durch null.",
    );
    expect(() => run("act();").advance()).toThrow(/verschachtelte/);
  });
});
