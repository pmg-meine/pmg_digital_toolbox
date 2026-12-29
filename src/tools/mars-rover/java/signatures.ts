import type { Type } from "./syntax";

export const signatures = new Map<string, [Type, ...Type[]]>([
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
