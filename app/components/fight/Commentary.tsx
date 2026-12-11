import type { CSSProperties } from "react";
import { commentaryFor } from "@/src/ui/commentary";
import { COACH_ID, REF_ID, portrait } from "@/src/ui/fightersManifest";
import type { CampaignView } from "@/src/ui/types";

function Portrait({ id, initials }: { id: string; initials: string }) {
  const art = portrait(id);
  return (
    <div
      className="portrait"
      style={art ? ({ "--cell": art.cell } as CSSProperties) : undefined}
      aria-hidden
    >
      {art ? (
        // eslint-disable-next-line @next/next/no-img-element -- pixel portrait; next/image would resample it
        <img
          src={art.file}
          alt=""
          width={art.cell}
          height={art.cell}
          draggable={false}
          style={{ imageRendering: "pixelated" }}
        />
      ) : (
        <span className="portrait__fallback">{initials}</span>
      )}
    </div>
  );
}

type Props = {
  view: CampaignView;
};

/**
 * Coach Orch and Ref Scheduler. The coach always has a line (his hint for
 * the round, its outcome, or the real pep talk in round 12); the referee
 * only appears when he has made a call.
 */
export function Commentary({ view }: Props) {
  const { coach, ref } = commentaryFor(view);

  return (
    <section className="panel commentary" aria-label="Corner" aria-live="polite">
      <div className="speaker speaker--coach">
        <Portrait id={COACH_ID} initials="CO" />
        <div className="speaker__body">
          <p className="speaker__name">
            <span>Coach Orch</span>
            {coach.label ? (
              <span className="speaker__tag">{coach.label}</span>
            ) : null}
          </p>
          <p className="speaker__line">
            <span className="sr-only">Coach: </span>
            {coach.line}
          </p>
        </div>
      </div>

      {ref ? (
        <div className="speaker speaker--ref">
          <Portrait id={REF_ID} initials="RS" />
          <div className="speaker__body">
            <p className="speaker__name">
              <span>Ref Scheduler</span>
            </p>
            <p className="speaker__line">
              <span className="sr-only">Ref: </span>
              {ref.line}
            </p>
          </div>
        </div>
      ) : null}
    </section>
  );
}
