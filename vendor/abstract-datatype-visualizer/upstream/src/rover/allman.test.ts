import { editor, Position } from "monaco-editor";
import { expect, it } from "vitest";
import { allmanEdits } from "./allman";

function format(source: string, brace?: Position) {
  const model = editor.createModel(source);
  try {
    model.applyEdits(allmanEdits(model, 4, brace));
    return model.getValue();
  } finally {
    model.dispose();
  }
}

it("formats compact Java blocks while preserving comments, loop headers and literal text", () => {
  const source = `class Test extends Rover{
  @Override
  public void act(){for(int i=0;i<2;i++){if(isAtEdge()){drehe("links");}else{fahre();}} // }
System.out.println(" { ; } ");}}`;
  const result = `class Test extends Rover
{
    @Override
    public void act()
    {
        for (int i=0; i<2; i++)
        {
            if (isAtEdge())
            {
                drehe("links");
            }
            else
            {
                fahre();
            }
        } // }
        System.out.println(" { ; } ");
    }
}`;
  expect(format(source)).toBe(result);
  expect(format(result)).toBe(result);
});

it("only breaks the typed opening brace and leaves quoted braces alone", () => {
  const source = "class Demo {\n    void act(){";
  expect(format(source, new Position(2, 16))).toBe(
    "class Demo {\n    void act()\n    {",
  );
  expect(format('String s = "{";', new Position(1, 14))).toBe(
    'String s = "{";',
  );
});
