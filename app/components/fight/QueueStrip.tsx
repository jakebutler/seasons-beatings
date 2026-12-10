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

function statusClass(status: CampaignJob["status"]): string {
  switch (status) {
    case "running":
      return "bg-cyan/70 text-midnight";
    case "done":
      return "bg-evergreen/70 text-ivory";
    case "cancelled":
      return "bg-steel/50 text-snow/60 line-through";
    case "failed":
      return "bg-failure/50 text-ivory";
    default:
      return "bg-slate text-steel";
  }
}

export function QueueStrip({ lanes, caption }: Props) {
  const { min, max } = windowBounds(lanes);
  const span = Math.max(1, max - min);

  return (
    <div className="space-y-2" aria-label="Queue strip">
      {caption ? (
        <p className="text-xs text-steel">{caption}</p>
      ) : null}
      <div className="space-y-2">
        {lanes.map((lane) => (
          <div key={lane.id} className="space-y-1">
            <div className="flex items-baseline justify-between text-xs">
              <span className="text-cyan">{lane.label}</span>
              <span className="text-steel">
                {lane.jobs.filter((j) => j.status === "running").length > 0
                  ? "1 running"
                  : lane.jobs.every((j) => j.status === "pending")
                    ? "queued"
                    : "idle"}
              </span>
            </div>
            <div className="relative h-7 overflow-hidden rounded border border-steel/40 bg-midnight/50">
              {lane.jobs.map((job) => {
                if (job.startedAt == null) {
                  return (
                    <span
                      key={job.jobId}
                      className={`absolute top-1 h-5 min-w-[1.5rem] rounded-sm px-1 text-[0.55rem] leading-5 ${statusClass(job.status)} ${job.sliding ? "queue-slide" : ""}`}
                      style={{ left: "4px", opacity: 0.55 }}
                      title={job.label}
                    >
                      {job.label}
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
                    className={`absolute top-1 h-5 truncate rounded-sm px-1 text-[0.55rem] leading-5 ${statusClass(job.status)} ${job.highlight ? "ring-1 ring-gold" : ""} ${job.sliding ? "queue-slide" : ""}`}
                    style={{
                      left: `${left}%`,
                      width: `${width}%`,
                    }}
                    title={`${job.label} · ${job.status}${job.attempts > 1 ? ` · attempt ${job.attempts}` : ""}`}
                  >
                    {job.label}
                    {job.attempts > 1 ? ` ×${job.attempts}` : ""}
                  </span>
                );
              })}
            </div>
          </div>
        ))}
      </div>
      <p className="text-[0.65rem] text-steel">
        Timing observed by the app from job start/end
      </p>
    </div>
  );
}
