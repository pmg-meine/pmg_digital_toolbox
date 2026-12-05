export type Parabola = { a: number; h: number; k: number };
export type Settings = {
  horizontal: boolean; vertical: boolean; reflected: boolean; scaled: boolean;
  numbers: "integer" | "half" | "decimal" | "fraction"; properties: boolean; steps: boolean;
  selected: string[];
};
export const defaultSettings: Settings = {
  horizontal: true, vertical: true, reflected: true, scaled: true,
  numbers: "integer", properties: false, steps: false,
  selected: ["Nullstellen", "y-Achsenabschnitt", "Scheitelpunkt", "Steigung", "Symmetrieachse"],
};
export const propertyNames = defaultSettings.selected;
export function valueAt(p: Parabola, x: number) { return p.a * (x - p.h) ** 2 + p.k; }
export function format(n: number) { return Number(n.toFixed(4)).toString().replace(".", ","); }
export function parseNumber(text: string): number {
  const normalized = text.trim().replace(",", ".");
  if (!/^[+-]?(?:\d+(?:\.\d+)?|\d+\s*\/\s*[+-]?\d+)$/.test(normalized)) return NaN;
  const parts = normalized.split("/").map(Number);
  return parts.length === 2 ? parts[0] / parts[1] : parts[0];
}
export function matches(text: string, expected: number) {
  const number = parseNumber(text);
  return Number.isFinite(number) && Math.abs(number - expected) < 0.001;
}
export function generate(settings: Settings): Parabola {
  const pick = (items: number[]) => items[Math.floor(Math.random() * items.length)];
  const shifts = settings.numbers === "integer" ? [-2, -1, 0, 1, 2] : settings.numbers === "half" ? [-2, -1.5, -1, -0.5, 0, 0.5, 1, 1.5, 2] : settings.numbers === "decimal" ? [-1.8, -1.2, -0.6, 0, 0.6, 1.2, 1.8] : [-1.5, -1.25, -0.75, 0, 0.75, 1.25, 1.5];
  const scales = settings.numbers === "integer" ? [1, 2, 3] : settings.numbers === "half" ? [0.5, 1, 1.5, 2] : settings.numbers === "decimal" ? [0.2, 0.6, 1, 1.2, 1.8] : [0.25, 0.5, 0.75, 1, 1.5];
  return { a: (settings.scaled ? pick(scales) : 1) * (settings.reflected ? pick([-1, 1]) : 1), h: settings.horizontal ? pick(shifts) : 0, k: settings.vertical ? pick(shifts) : 0 };
}
export function roots(p: Parabola): number[] {
  const square = -p.k / p.a;
  if (square < 0) return [];
  if (square === 0) return [p.h];
  return [p.h - Math.sqrt(square), p.h + Math.sqrt(square)];
}
export function formatFraction(n: number) {
  for (const denominator of [1, 2, 4, 8, 16]) {
    const numerator = Math.round(n * denominator);
    if (Math.abs(n * denominator - numerator) < 0.00001) return denominator === 1 ? `${numerator}` : `${numerator}/${denominator}`;
  }
  return format(n);
}
export function equation(p: Parabola, name = "f", display = format) {
  const coefficient = p.a === 1 ? "" : p.a === -1 ? "−" : `${display(p.a)} · `;
  const base = p.h === 0 ? "x" : `(x ${p.h < 0 ? "+" : "−"} ${display(Math.abs(p.h))})`;
  const offset = p.k === 0 ? "" : ` ${p.k < 0 ? "−" : "+"} ${display(Math.abs(p.k))}`;
  return `${name}(x) = ${coefficient}${base}²${offset}`;
}
