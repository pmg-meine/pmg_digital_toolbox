import { describe, expect, it } from "vitest";
import { defaultSettings, equation, formatFraction, generate, matches, roots, valueAt } from "./math";

describe("quadratic exercises", () => {
  it("respects disabled transformations", () => {
    const p = generate({ ...defaultSettings, horizontal: false, vertical: false, scaled: false, reflected: false });
    expect(p).toEqual({ a: 1, h: 0, k: 0 });
  });
  it("formats vertex equations and fractions without redundant signs", () => {
    expect(equation({ a: 1, h: -1, k: -2 }, "g")).toBe("g(x) = (x + 1)² − 2");
    expect(equation({ a: 1, h: 0, k: 0 })).toBe("f(x) = x²");
    expect(equation({ a: 0.5, h: 0.25, k: 0 }, "f", formatFraction)).toBe("f(x) = 1/2 · (x − 1/4)²");
  });
  it("calculates values and real roots", () => {
    const p = { a: 2, h: 1, k: -2 };
    expect(valueAt(p, 0)).toBe(0);
    expect(roots(p)).toEqual([0, 2]);
    expect(roots({ a: 1, h: 0, k: 1 })).toEqual([]);
    expect(roots({ a: 1, h: 2, k: 0 })).toEqual([2]);
  });
  it("accepts decimal commas and fractions but rejects invalid input", () => {
    expect(matches("1/2", 0.5)).toBe(true);
    expect(matches("0,5", 0.5)).toBe(true);
    expect(matches("", 0)).toBe(false);
    expect(matches("1/0", 1)).toBe(false);
  });
});
