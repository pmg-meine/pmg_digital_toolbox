import { compile } from "./check";
import { SourceError } from "./syntax";

export interface Problem {
  message: string;
  line: number;
  column: number;
  length: number;
}

// Use the execution compiler, including its type and scope checks, without
// creating a mission or evaluating any field initializers.
export function checkSource(source: string): Problem | null {
  try {
    compile(source);
    return null;
  } catch (error) {
    if (error instanceof SourceError) {
      const { line, column, text } = error.at;
      return {
        message: error.message,
        line,
        column,
        length: Math.max(1, text.length),
      };
    }
    const message =
      error instanceof Error && !(error instanceof RangeError)
        ? error.message
        : "Programm zu stark verschachtelt.";
    return { message, line: 1, column: 1, length: 0 };
  }
}
