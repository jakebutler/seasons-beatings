type Props = {
  currentRound: number;
  status: "active" | "completed" | "abandoned";
};

const MARK = { cleared: "✓", current: "▶", shut: "·" } as const;

/** Twelve doors: cleared, current or shut. State is a mark as well as a colour. */
export function DoorStrip({ currentRound, status }: Props) {
  return (
    <ol className="door-strip" aria-label="Twelve rounds">
      {Array.from({ length: 12 }, (_, i) => {
        const n = i + 1;
        let state: "cleared" | "current" | "shut" = "shut";
        if (status === "completed" || n < currentRound) state = "cleared";
        else if (n === currentRound && status === "active") state = "current";
        else if (status === "abandoned" && n === currentRound) state = "current";

        const label =
          state === "cleared"
            ? `Round ${n} cleared`
            : state === "current"
              ? `Round ${n} current`
              : `Round ${n} shut`;

        return (
          <li
            key={n}
            className={`door door-${state}`}
            title={label}
            aria-label={label}
            aria-current={state === "current" ? "step" : undefined}
          >
            <span aria-hidden>{n}</span>
            <span className="door__mark" aria-hidden>
              {MARK[state]}
            </span>
            <span className="sr-only">{state}</span>
          </li>
        );
      })}
    </ol>
  );
}
