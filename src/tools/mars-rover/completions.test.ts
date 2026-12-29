import { CompletionContext } from "@codemirror/autocomplete";
import { java } from "@codemirror/lang-java";
import { EditorState } from "@codemirror/state";
import { expect, it } from "vitest";
import { completeJava } from "./completions";
import { checkSource } from "./java/diagnostics";

function suggest(source: string) {
  const pos = source.indexOf("|");
  const state = EditorState.create({
    doc: source.replace("|", ""),
    extensions: [java()],
  });
  return completeJava(new CompletionContext(state, pos, true))?.options ?? [];
}

it("offers supported APIs, qualified calls, directions and in-scope names", () => {
  const source = `class A extends Rover {
  int feld;
  void helfer(int schritte){int lokal=3; fah|;}
  public void act(){int fremd=1;}
 }`;
  const options = suggest(source);
  const names = options.map((item) => item.label);
  expect(names).toEqual(
    expect.arrayContaining([
      "helfer",
      "feld",
      "schritte",
      "lokal",
      'drehe("links")',
      'huegelVorhanden("vorne")',
      "System.out.println",
    ]),
  );
  expect(names).not.toContain("fremd");
  expect(options.find((item) => item.label === "fahre()")?.apply).toBe(
    "fahre()",
  );
  expect(suggest("Greenfoot.d|")[0].apply).toBe("delay(1);");
  expect(suggest("name.is|")[0].label).toBe("isEmpty()");
  expect(suggest("// fah|")).toEqual([]);
  expect(suggest('String name = "fahr|";')).toEqual([]);
});

it("checks source without running act and locates the first invalid call", () => {
  const source =
    "class A extends Rover {\n public void act(){\n   fahre(); while(true){}\n }\n}";
  expect(checkSource(source)).toBeNull();
  expect(checkSource(source.replace("fahre", "fehlt"))).toMatchObject({
    line: 3,
    column: 4,
    length: 5,
    message: expect.stringContaining("Unbekannte Methode"),
  });
  expect(
    checkSource(source.replace("fahre();", "int x=false;"))?.message,
  ).toContain("int");
});
