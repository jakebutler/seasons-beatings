"use client";

import { ROUND_LINES, REF_MERCY } from "@/src/ui/lines";
import { arenaBackground, MIKE_ID } from "@/src/ui/fightersManifest";
import type { CampaignView, FighterPose, RuntimeFeedEvent } from "@/src/ui/types";
import { FighterSprite } from "./FighterSprite";

function poseFromFeed(
  view: CampaignView,
  anticipation: boolean,
): { mike: FighterPose; opponent: FighterPose } {
  if (view.status === "completed" || view.feed.some((e) => e.kind === "hug.committed")) {
    return { mike: "hug", opponent: "hug" };
  }
  if (view.opponent.health <= 0) {
    return { mike: "idle", opponent: "defeated" };
  }

  const recent = [...view.feed].reverse().slice(0, 8);
  const hit = recent.find(
    (e) =>
      e.kind === "step.completed" &&
      (e.step?.includes("land") ||
        e.step?.includes("hit") ||
        e.step?.includes("follow-through") ||
        e.data?.hits != null),
  );
  if (hit && !anticipation) {
    return { mike: "attack", opponent: "hit" };
  }
  if (anticipation || view.control.type === "cancel") {
    return { mike: "windup", opponent: "idle" };
  }
  if (view.control.type === "mash") {
    return { mike: "windup", opponent: "idle" };
  }
  return { mike: "idle", opponent: "idle" };
}

function dialogueFromFeed(
  view: CampaignView,
  feed: RuntimeFeedEvent[],
): { coach: string; ref?: string } {
  const lines = ROUND_LINES[view.round];
  const latest = [...feed].reverse().find((e) => e.round === view.round);
  if (view.mercy) {
    return { coach: lines?.coach ?? "", ref: REF_MERCY };
  }
  if (latest?.kind === "mercy.granted") {
    return { coach: lines?.coach ?? "", ref: REF_MERCY };
  }
  if (
    latest?.kind === "step.failed" ||
    latest?.kind === "run.cancelled" ||
    latest?.kind === "campaign.abandoned"
  ) {
    return {
      coach: lines?.coach ?? "",
      ref: "Execution terminated.",
    };
  }
  if (
    latest?.kind === "evidence.written" ||
    latest?.kind === "round.cleared" ||
    latest?.kind === "hug.committed"
  ) {
    return { coach: lines?.outcome ?? lines?.coach ?? "" };
  }
  return { coach: lines?.coach ?? "Kid, watch your throughput." };
}

type Props = {
  view: CampaignView;
  anticipation: boolean;
};

export function Arena({ view, anticipation }: Props) {
  const poses = poseFromFeed(view, anticipation);
  const lines = ROUND_LINES[view.round];
  const dialogue = dialogueFromFeed(view, view.feed);
  const showTaunt =
    view.status === "active" &&
    view.attempt === 1 &&
    view.feed.filter((e) => e.round === view.round && e.kind === "round.begun")
      .length <= 1;

  const arena = arenaBackground();

  return (
    <section className="flex flex-col gap-4" aria-label="Arena">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div className="min-w-[10rem] flex-1">
          <div className="mb-1 flex justify-between text-xs text-snow/70">
            <span>Mike spirit</span>
            <span aria-hidden>{view.spirit}</span>
          </div>
          <div
            className="bar-track"
            role="progressbar"
            aria-valuenow={view.spirit}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-label="Mike spirit"
          >
            <div
              className="bar-fill bg-cranberry"
              style={{ width: `${Math.max(0, Math.min(100, view.spirit))}%` }}
            />
          </div>
        </div>
        <p className="font-display text-[0.65rem] text-gold">
          Round {view.round} of 12
          {view.mercy ? " · mercy" : view.attempt > 1 ? ` · attempt ${view.attempt}` : ""}
        </p>
        <div className="min-w-[10rem] flex-1 text-right">
          <div className="mb-1 flex justify-between text-xs text-snow/70">
            <span className="truncate">{view.opponent.name}</span>
            <span aria-hidden>{view.opponent.health}</span>
          </div>
          <div
            className="bar-track"
            role="progressbar"
            aria-valuenow={view.opponent.health}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-label={`${view.opponent.name} health`}
          >
            <div
              className="bar-fill bg-evergreen"
              style={{
                width: `${Math.max(0, Math.min(100, view.opponent.health))}%`,
              }}
            />
          </div>
        </div>
      </header>

      {view.mode === "autoplay" ? (
        <p
          className="rounded border border-cyan/40 bg-cyan/10 px-3 py-1 text-center text-xs text-cyan"
          role="status"
        >
          Autoplay — inputs go through the same /api/input route
        </p>
      ) : null}

      {showTaunt && lines ? (
        <p className="text-center text-sm italic text-ivory/90" aria-live="polite">
          “{lines.taunt}”
        </p>
      ) : null}

      <div
        className={`arena-stage relative flex flex-col items-center justify-end gap-6 overflow-hidden py-4 sm:flex-row sm:items-end sm:justify-around${arena ? " arena-stage--art" : ""}`}
        style={
          arena
            ? {
                backgroundImage: `url(${arena.file})`,
                backgroundSize: "cover",
                backgroundPosition: "center bottom",
                backgroundRepeat: "no-repeat",
                imageRendering: "pixelated",
                minHeight: "12rem",
              }
            : undefined
        }
      >
        <FighterSprite
          fighterId={MIKE_ID}
          name="Mike Retry"
          pose={poses.mike}
          facing="rear"
          accent="mike"
        />
        <FighterSprite
          fighterId={view.opponent.id}
          name={view.opponent.name}
          pose={poses.opponent}
          facing="front"
          health={view.opponent.health}
        />
      </div>

      <div className="panel space-y-1 px-3 py-2 text-sm" aria-live="polite">
        <p>
          <span className="text-cyan">Coach:</span> {dialogue.coach}
        </p>
        {dialogue.ref ? (
          <p>
            <span className="text-retry">Ref:</span> {dialogue.ref}
          </p>
        ) : null}
      </div>
    </section>
  );
}
