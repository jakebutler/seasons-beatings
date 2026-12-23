import type { CSSProperties } from "react";
import { LIT_KEYS, configLines } from "@/src/ui/configCode";

/** A function's real config, printed as code, with the round's setting lit. */
export function ConfigCode({
  config,
  round,
}: {
  config: Record<string, unknown>;
  round: number;
}) {
  return (
    <pre className="config-code">
      <code>
        {configLines(config, LIT_KEYS[round]).map((line, i) => (
          <span
            key={i}
            className="config-code__line"
            data-lit={line.lit ? "true" : undefined}
            style={{ "--indent": line.indent } as CSSProperties}
          >
            {line.pieces.map((p, j) => (
              <span key={j} data-kind={p.kind}>
                {p.text}
              </span>
            ))}
            {"\n"}
          </span>
        ))}
      </code>
    </pre>
  );
}
