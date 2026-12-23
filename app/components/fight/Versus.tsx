import { comparisonFor } from "@/src/ui/comparison";

/**
 * What the round's technique bought in this run: the same moment without it,
 * then what the run stored. Shows nothing when the facts cannot say.
 */
export function Versus({
  round,
  facts,
}: {
  round: number;
  facts: Record<string, unknown>;
}) {
  const c = comparisonFor(round, facts);
  if (!c) return null;
  return (
    <dl className="versus" data-testid="versus">
      <div data-side="without">
        <dt>Without it</dt>
        <dd>{c.without}</dd>
      </div>
      <div data-side="here">
        <dt>This run</dt>
        <dd>{c.here}</dd>
      </div>
    </dl>
  );
}
