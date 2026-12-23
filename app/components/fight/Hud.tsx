import { metersFromFeed } from "@/src/ui/sliceView";
import { ROUND_TABLE } from "@/src/domain/rounds";
import { roundIsCleared } from "@/src/ui/stageScene";
import { MIKE_ID } from "@/src/ui/fightersManifest";
import type { CampaignView } from "@/src/ui/types";
import { Face } from "./Face";

type Props = {
  view: CampaignView;
  /**
   * false when the view is a replay slice of a past moment: the stored feed
   * holds no spirit or health reading for it, so none is drawn.
   */
  meters?: boolean;
};

function Absent() {
  return <p className="hud__absent">not stored per event</p>;
}

function clamp(n: number) {
  return Math.max(0, Math.min(100, n));
}

/** Spirit bar, round badge and the opponent's bar. Values come from the view. */
export function Hud({ view, meters = true }: Props) {
  const note = view.mercy
    ? "mercy pass"
    : view.attempt > 1
      ? `attempt ${view.attempt}`
      : null;

  const stamped = metersFromFeed(view.feed) != null;
  // A campaign stored before meters has no stored zero, so the bar empties on
  // the clearing evidence instead: only in the rounds that end in a knockout,
  // or the HUD would say "down" beside an opponent the stage shows standing.
  const legacyDown =
    !stamped &&
    roundIsCleared(view) &&
    ROUND_TABLE.find((r) => r.n === view.round)?.finish.kind === "ko";
  const health = legacyDown ? 0 : view.opponent.health;
  const down = stamped ? health === 0 : legacyDown;

  return (
    <header className="hud">
      <div className="hud__mike">
        <Face fighterId={MIKE_ID} />
        <div className="hud__meter">
        <div className="hud__label">
          <span>
            <small>Spirit</small>
            Mike Retry
          </span>
          {meters ? (
            <span className="hud__value" aria-hidden>
              {view.spirit}
            </span>
          ) : null}
        </div>
        {meters ? (
          <div
            className="bar-track"
            role="progressbar"
            aria-valuenow={view.spirit}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-label="Mike spirit"
          >
            {/* What was just lost drains a beat behind the bar itself. */}
            <div
              className="bar-lag"
              style={{ width: `${clamp(view.spirit)}%` }}
            />
            <div
              className="bar-fill bar-fill--spirit"
              style={{ width: `${clamp(view.spirit)}%` }}
            />
          </div>
        ) : (
          <Absent />
        )}
        </div>
      </div>

      <div className="hud__round">
        <p className="hud__badge">
          Round <b>{view.round}</b> of 12
        </p>
        {view.mode === "autoplay" && (
          <p
            className="hud__autoplay"
            role="status"
            title="Inputs go through the same /api/input route"
          >
            Autoplay<span aria-hidden> · /api/input</span>
            <span className="sr-only">
              {" "}
              — inputs go through the same /api/input route
            </span>
          </p>
        )}
        {note ? <p className="hud__note">{note}</p> : null}
      </div>

      <div className="hud__opp">
        <Face fighterId={view.opponent.id} />
        <div className="hud__meter">
        <div className="hud__label">
          <span>
            <small>Health</small>
            {view.opponent.name}
          </span>
          {meters ? (
            <span className="hud__value" aria-hidden>
              {down ? "down" : health}
            </span>
          ) : null}
        </div>
        {meters ? (
          <div
            className="bar-track"
            role="progressbar"
            aria-valuenow={health}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-label={`${view.opponent.name} health`}
          >
            <div
              key={`lag-${view.opponent.id}`}
              className="bar-lag"
              style={{ width: `${clamp(health)}%` }}
            />
            <div
              key={view.opponent.id}
              className="bar-fill bar-fill--health"
              style={{ width: `${clamp(health)}%` }}
            />
          </div>
        ) : (
          <Absent />
        )}
        </div>
      </div>
    </header>
  );
}
