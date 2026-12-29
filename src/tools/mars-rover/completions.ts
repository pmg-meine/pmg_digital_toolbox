import {
  snippetCompletion,
  type Completion,
  type CompletionContext,
  type CompletionResult,
} from "@codemirror/autocomplete";
import { syntaxTree } from "@codemirror/language";
import { signatures } from "./java/signatures";

const keywords = [
  "int",
  "String",
  "boolean",
  "true",
  "false",
  "void",
  "return",
  "this",
  "class",
  "extends",
  "Rover",
  "public",
  "private",
  "protected",
  "import",
  "do",
  "if",
  "else",
  "for",
  "while",
].map((label) => ({ label, type: "keyword" }));

const examples: Record<string, string[]> = {
  drehe: ['"links"', '"rechts"'],
  huegelVorhanden: ['"vorne"', '"links"', '"rechts"'],
  setRotation: ["90"],
  "Greenfoot.delay": ["1"],
};

function builtins(prefix: string, semicolon: boolean): Completion[] {
  const options: Completion[] = [];
  for (const [name, [result, ...params]] of signatures) {
    if (prefix === "Greenfoot." && name !== "Greenfoot.delay") continue;
    if (prefix === "this." && name.includes(".")) continue;
    const method = name.startsWith(prefix) ? name.slice(prefix.length) : name;
    for (const args of examples[name] ?? [""]) {
      const label = method + "(" + args + ")";
      options.push({
        label,
        type: "method",
        detail: result + " · " + name + "(" + params.join(", ") + ")",
        apply: label + (semicolon && result === "void" ? ";" : ""),
      });
    }
  }
  return options;
}

// The editor's incremental Java tree is available even while a call is incomplete.
function declarations(context: CompletionContext, membersOnly: boolean) {
  const options: Completion[] = [];
  const { state, pos } = context;
  syntaxTree(state).iterate({
    enter(node) {
      if (node.name === "FormalParameters" && membersOnly) return false;
      if (
        ["Block", "ForStatement"].includes(node.name) &&
        (membersOnly || pos < node.from || pos > node.to)
      )
        return false;
      if (node.name === "MethodDeclaration") {
        const name = node.node.getChild("Definition");
        if (name)
          options.push({
            label: state.sliceDoc(name.from, name.to),
            type: "method",
          });
        if (pos < node.from || pos > node.to) return false;
      }
      if (node.name === "LocalVariableDeclaration" && node.from > pos)
        return false;
      if (
        node.name === "VariableDeclarator" ||
        node.name === "FormalParameter"
      ) {
        const name = node.node.getChild("Definition");
        if (name)
          options.push({
            label: state.sliceDoc(name.from, name.to),
            type: "variable",
          });
      }
    },
  });
  return options;
}

export function completeJava(
  context: CompletionContext,
): CompletionResult | null {
  const { state, pos } = context;
  if (state.readOnly || state.doc.length > 50000) return null;
  const node = syntaxTree(state).resolveInner(pos, -1);
  if (["LineComment", "BlockComment", "StringLiteral"].includes(node.name))
    return null;
  const word = context.matchBefore(/[\p{L}\d_$.]+/u);
  if (!word && !context.explicit) return null;
  const typed = word?.text ?? "";
  const prefix = typed.slice(0, typed.lastIndexOf(".") + 1);
  const from = (word?.from ?? pos) + prefix.length;
  const semicolon = state.sliceDoc(pos, pos + 1) !== ";";
  const print = snippetCompletion(
    "System.out.println(${})" + (semicolon ? ";" : ""),
    { label: "System.out.println", type: "method", detail: "Konsolenausgabe" },
  );
  if (prefix === "System." || prefix === "System.out.")
    return { from: word!.from, options: [print] };
  if (prefix === "Greenfoot.")
    return { from, options: builtins(prefix, semicolon) };
  if (prefix && prefix !== "this.")
    return {
      from,
      options: [
        { label: "isEmpty()", type: "method", detail: "boolean · String" },
        snippetCompletion("equals(${})", {
          label: "equals",
          type: "method",
          detail: "boolean · String",
        }),
      ],
    };
  return {
    from,
    options: [
      ...builtins(prefix, semicolon),
      ...declarations(context, !!prefix),
      ...(prefix ? [] : [print, ...keywords]),
    ],
  };
}
