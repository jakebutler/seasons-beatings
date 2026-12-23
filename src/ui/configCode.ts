/**
 * A round's function config as the object literal a developer would write,
 * split into coloured pieces. The input is the config object the functions
 * import (src/inngest/config.ts), so what is shown is what runs.
 */
export type CodePiece = {
  text: string;
  kind: "key" | "string" | "number" | "literal" | "punct";
};
export type CodeLine = { indent: number; pieces: CodePiece[]; lit: boolean };

/** The setting each round is about: its lines are lit in the card. */
export const LIT_KEYS: Record<number, readonly string[]> = {
  1: ["steps"],
  2: ["error", "onFailure"],
  3: ["retries", "invoke"],
  4: ["event"],
  5: ["sleepUntil", "cancelOn"],
  6: ["concurrency"],
  7: ["throttle"],
  8: ["debounce"],
  9: ["fanOut"],
  10: ["priority"],
  11: ["batchEvents"],
  12: ["experiment", "variants", "scores"],
};

const IDENTIFIER = /^[A-Za-z_$][\w$]*$/;

function scalar(value: unknown): CodePiece {
  if (typeof value === "string") {
    return { text: JSON.stringify(value), kind: "string" };
  }
  if (typeof value === "number") return { text: String(value), kind: "number" };
  return { text: String(value), kind: "literal" };
}

export function configLines(
  config: Record<string, unknown>,
  lit: readonly string[] = [],
): CodeLine[] {
  const lines: CodeLine[] = [];
  const push = (indent: number, pieces: CodePiece[], on: boolean) =>
    lines.push({ indent, pieces, lit: on });
  const punct = (text: string): CodePiece => ({ text, kind: "punct" });

  function emit(
    prefix: CodePiece[],
    value: unknown,
    indent: number,
    suffix: string,
    on: boolean,
  ) {
    if (value === null || typeof value !== "object") {
      push(indent, [...prefix, scalar(value), punct(suffix)], on);
      return;
    }
    const isArray = Array.isArray(value);
    const entries = Object.entries(value);
    // A short list of plain values stays on one line, as it would in code.
    if (
      isArray &&
      value.every((v) => v === null || typeof v !== "object") &&
      JSON.stringify(value).length <= 34
    ) {
      const inner = value.flatMap((v, i) =>
        i === 0 ? [scalar(v)] : [punct(", "), scalar(v)],
      );
      push(indent, [...prefix, punct("["), ...inner, punct(`]${suffix}`)], on);
      return;
    }
    push(indent, [...prefix, punct(isArray ? "[" : "{")], on);
    for (const [key, v] of entries) {
      const label: CodePiece[] = isArray
        ? []
        : [
            { text: IDENTIFIER.test(key) ? key : JSON.stringify(key), kind: "key" },
            punct(": "),
          ];
      emit(label, v, indent + 1, ",", on || (indent === 0 && lit.includes(key)));
    }
    push(indent, [punct(`${isArray ? "]" : "}"}${suffix}`)], on);
  }

  emit([], config, 0, "", false);
  return lines;
}
