// The simplest possible tool. LLMs are bad at exact maths, so give them a calculator.

import { z } from "zod";
import { defineTool } from "./helpers";

export const calculator = defineTool({
  name: "calculator",
  description: "Evaluate a maths expression exactly. Use it for any arithmetic instead of guessing.",
  parameters: z.object({
    expression: z.string().describe("e.g. (1200 * 0.18) / 12. Allowed: numbers, + - * / % ( ) . and ^ for powers"),
  }),
  run: ({ expression }) => {
    // Only digits and operators are allowed, so this can never run other code.
    if (!/^[\d\s+\-*/%().^]+$/.test(expression)) throw new Error("Only numbers and + - * / % ( ) ^ are allowed");
    const result = Function(`"use strict"; return (${expression.replaceAll("^", "**")})`)();
    if (typeof result !== "number" || !Number.isFinite(result)) throw new Error("Not a valid expression");
    return { expression, result };
  },
});
