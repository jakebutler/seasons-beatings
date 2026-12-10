"use client";

import type { CampaignJob } from "@/src/ui/types";

type LaneJob = {
  jobId: string;
  label: string;
  status: CampaignJob["status"];
  startedAt?: number;
  endedAt?: number;
  attempts: number;
  highlight?: boolean;
  sliding?: boolean;
};

type Props = {
  lanes: { id: string; label: string; jobs: LaneJob[] }[];
  /** Absolute time window for the strip (defaults to min/max of jobs). */
  now?: number;
  caption?: string;
};

function windowBounds(lanes: Props["lanes"]): { min: number; max: number } {
  let min = Number.POSITIVE_INFINITY;
  let max = Number.NEGATIVE_INFINITY;
  for (const lane of lanes) {
    for (const job of lane.jobs) {
      if (job.startedAt != null) min = Math.min(min, job.startedAt);
      if (job.endedAt != null) max = Math.max(max, job.endedAt);
      if (job.startedAt != null && job.endedAt == null && job.status === "running") {
        max = Math.max(max, job.startedAt + 400);
      }
    }
  }
  if (!Number.isFinite(min) || !Number.isFinite(max) || max <= min) {
    return { min: 0, max: 1 };
  }
  return { min, max: max + 50 };
}

/** A glyph per status, so a job's state never depends on colour alone. */
const STATUS_GLYPH: Record<CampaignJob["status"], string> = {
  pending: "…",
  running: "▶",
  done: "✓",
  cancelled: "■",
  failed: "✕",
};

export function QueueStrip({ lanes, caption }: Props) {
  const { min, max } = windowBounds(lanes);
  const span = Math.max(1, max - min);

  return (
    <div className="space-y-2" aria-label="Queue strip">
      {caption ? <p className="text-sm text-dim">{caption}</p> : null}
      <div className="space-y-2">
        {lanes.map((lane) => (
          <div key={lane.id} className="space-y-1">
            <div className="font-data flex items-baseline justify-between text-[0.78rem]">
              <span className="text-cyan">{lane.label}</span>
              <span className="text-faint">
                {lane.jobs.filter((j) => j.status === "running").length > 0
                  ? "1 running"
                  : lane.jobs.every((j) => j.status === "pending")
                    ? "queued"
                    : "idle"}
              </span>
            </div>
            <div className="lane">
              {lane.jobs.map((job) => {
                const glyph = STATUS_GLYPH[job.status];
                if (job.startedAt == null) {
                  return (
                    <span
                      key={job.jobId}
                      className={`lane__job ${job.sliding ? "queue-slide" : ""}`}
                      data-status={job.status}
                      style={{ left: "4px" }}
                      title={`${job.label} · ${job.status}`}
                    >
                      <span aria-hidden>{glyph} </span>
                      {job.label}
                      <span className="sr-only"> {job.status}</span>
                    </span>
                  );
                }
                const end =
                  job.endedAt ??
                  (job.status === "running" ? max : job.startedAt + 200);
                const left = ((job.startedAt - min) / span) * 100;
                const width = Math.max(
                  4,
                  ((end - job.startedAt) / span) * 100,
                );
                return (
                  <span
                    key={job.jobId}
                    className={`lane__job ${job.sliding ? "queue-slide" : ""}`}
                    data-status={job.status}
                    data-highlight={job.highlight ? "true" : undefined}
                    style={{
                      left: `${left}%`,
                      width: `${width}%`,
                    }}
                    title={`${job.label} · ${job.status}${job.attempts > 1 ? ` · attempt ${job.attempts}` : ""}`}
                  >
                    <span aria-hidden>{glyph} </span>
                    {job.label}
                    {job.attempts > 1 ? ` ×${job.attempts}` : ""}
                    <span className="sr-only"> {job.status}</span>
                  </span>
                );
              })}
            </div>
          </div>
        ))}
      </div>
      <p className="font-data text-[0.7rem] text-faint">
        ▶ running · ✓ done · ■ cancelled · ✕ failed · … queued. Timing observed
        by the app from job start/end
      </p>
    </div>
  );
}
