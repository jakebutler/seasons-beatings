"use client";

import { useEffect, useState, type ReactNode } from "react";
import type {
  CampaignInputRow,
  CampaignJob,
  CampaignView,
  RuntimeFeedEvent,
} from "@/src/ui/types";
import { primitiveLabel } from "@/src/ui/evidenceCopy";
import { lessonFor } from "@/src/ui/lessons";
import { QueueStrip } from "./QueueStrip";

type Props = {
  view: CampaignView;
  /** The hug has been committed; the stage is playing it. */
  hugMoment?: boolean;
};

function roundFeed(feed: RuntimeFeedEvent[], round: number) {
  return feed.filter((e) => e.round === round);
}

/** Prefer roundKey pattern `…:rN:aM`. */
function jobsMatchingRound(jobs: CampaignJob[] | undefined, round: number) {
  if (!jobs?.length) return [];
  const re = new RegExp(`:r${round}:`);
  const matched = jobs.filter((j) => re.test(j.roundKey));
  if (matched.length > 0) return matched;
  return jobs.filter((j) => j.roundKey.includes(`r${round}`));
}

function shortJobLabel(jobId: string): string {
  const parts = jobId.split(":");
  return parts[parts.length - 1] ?? jobId.slice(-8);
}

function HitCounter({ hits }: { hits: number }) {
  return (
    <div className="flex items-end gap-3" aria-live="polite">
      <div className="stat">
        <span className="stat__label">Hits</span>
        <span className="stat__value text-gold">{hits}</span>
      </div>
      <span className="text-sm text-dim">stays at 1 across retries</span>
    </div>
  );
}

function Round1Presentation({ feed }: { feed: RuntimeFeedEvent[] }) {
  const events = roundFeed(feed, 1);
  const windUps = events.filter(
    (e) => e.kind === "step.completed" && (e.step === "wind-up" || e.data?.step === "wind-up"),
  );
  const followFails = events.filter((e) => e.kind === "fault.tripped");
  const followOk = events.filter(
    (e) =>
      e.kind === "step.completed" &&
      (e.step === "follow-through" || e.data?.step === "follow-through"),
  );
  const hits =
    [...events]
      .reverse()
      .map((e) => e.data?.hits)
      .find((h): h is number => typeof h === "number") ??
    (windUps.length > 0 ? 1 : 0);

  return (
    <div className="space-y-2 text-sm">
      <HitCounter hits={hits} />
      <ul className="font-data space-y-1 text-[0.8rem] text-snow">
        <li>
          Wind-up:{" "}
          <strong className="text-success">
            {windUps.length || 0}×
          </strong>{" "}
          (should stay 1)
        </li>
        <li>
          Follow-through fault:{" "}
          <strong className="text-retry">{followFails.length}×</strong>
          {followOk.length > 0 ? (
            <>
              {" "}
              then{" "}
              <strong className="text-success">cleared</strong>
            </>
          ) : null}
        </li>
      </ul>
    </div>
  );
}

function Round2Presentation({ feed }: { feed: RuntimeFeedEvent[] }) {
  const events = roundFeed(feed, 2);
  const failed = events.find((e) => e.kind === "step.failed");
  const dq = events.find((e) => e.kind === "onFailure.disqualified");
  const attempt = failed?.attempt ?? failed?.data?.executionAttempt;

  return (
    <div className="space-y-2 text-sm" aria-live="polite">
      {failed ? (
        <p className="text-failure">
          Referee: illegal move — disqualified.
          {typeof attempt === "number" ? (
            <>
              {" "}
              <strong className="text-gold">
                {attempt} attempt of 4 allowed
              </strong>
            </>
          ) : (
            <>
              {" "}
              <strong className="text-gold">1 attempt of 4 allowed</strong>
            </>
          )}
        </p>
      ) : (
        <p className="text-faint">Waiting for the naughty-list check…</p>
      )}
      {dq ? (
        <p className="text-sm text-retry">onFailure rang the DQ bell.</p>
      ) : null}
    </div>
  );
}

function Round3Presentation({ feed }: { feed: RuntimeFeedEvent[] }) {
  const events = roundFeed(feed, 3);
  const faults = events.filter((e) => e.kind === "fault.tripped");
  const done = events.find(
    (e) => e.kind === "step.completed" && e.data?.tip != null,
  );
  const childAttempts =
    (typeof done?.data?.childAttempts === "number"
      ? done.data.childAttempts
      : undefined) ??
    faults.length + (done ? 1 : 0);

  return (
    <div className="space-y-2 text-sm" aria-live="polite">
      <p>
        Coach&apos;s corner attempt{" "}
        <strong className="countdown">{Math.max(1, childAttempts)}</strong>
        {faults.length > 0 ? (
          <span className="text-retry"> · retrying on its own</span>
        ) : null}
      </p>
      <p className="text-sm text-dim">
        Parent invoke waiting once
        {done ? (
          <>
            {" "}
            · tip:{" "}
            <strong className="text-cyan">{String(done.data?.tip)}</strong>
          </>
        ) : (
          "…"
        )}
      </p>
    </div>
  );
}

function Round4Presentation({
  feed,
  coachTip,
}: {
  feed: RuntimeFeedEvent[];
  coachTip?: "block" | "dodge";
}) {
  const events = roundFeed(feed, 4);
  const telegraph = events.find(
    (e) => e.kind === "prompt.opened" || e.kind === "step.completed",
  );
  const answered = events.find(
    (e) => e.kind === "prompt.answered" || e.data?.wokeBy != null,
  );
  const evidence = events.find((e) => e.kind === "evidence.written");
  const wokeBy =
    (typeof answered?.data?.wokeBy === "string"
      ? answered.data.wokeBy
      : undefined) ??
    (typeof evidence?.data?.wokeBy === "string"
      ? evidence.data.wokeBy
      : undefined);

  return (
    <div className="space-y-2 text-sm" aria-live="polite">
      <p className="text-ivory">
        {telegraph
          ? "Flurry telegraphs a snowball…"
          : "Waiting for the telegraph…"}
      </p>
      {coachTip ? (
        <p className="text-sm text-cyan">Coach tip on file: {coachTip}</p>
      ) : null}
      {wokeBy ? (
        <p>
          Answer arrived by{" "}
          <strong className="text-gold">
            {wokeBy === "event" ? "matching event" : "ledger after wait"}
          </strong>
        </p>
      ) : answered ? (
        <p className="text-faint">Answer recorded — waiting to see wake path…</p>
      ) : (
        <p className="text-faint">Waiting for your answer…</p>
      )}
    </div>
  );
}

function Round5Presentation({
  controlLandsAt,
  feed,
}: {
  controlLandsAt?: number;
  feed: RuntimeFeedEvent[];
}) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 200);
    return () => clearInterval(t);
  }, []);

  const events = roundFeed(feed, 5);
  const opened = [...events].reverse().find((e) => e.kind === "windup.opened");
  const landsAt =
    controlLandsAt ??
    (typeof opened?.data?.landsAt === "number" ? opened.data.landsAt : undefined);
  const cancelled = events.some(
    (e) => e.kind === "run.cancelled" || e.kind === "windup.cancelled",
  );
  const landed = events.some((e) => e.kind === "windup.landed");
  const secs =
    landsAt != null ? Math.max(0, Math.ceil((landsAt - now) / 1000)) : null;

  return (
    <div className="space-y-2 text-sm" aria-live="polite">
      {cancelled ? (
        <p className="text-retry">
          Cancelled run shown as{" "}
          <strong className="text-gold">cancelled</strong> — alarm won.
        </p>
      ) : landed ? (
        <p className="text-failure">Haymaker landed — cancel missed.</p>
      ) : landsAt != null ? (
        <p>
          Sleep countdown to landsAt:{" "}
          <strong className="countdown">{secs}s</strong>
          <span className="text-faint"> · ring the alarm</span>
        </p>
      ) : (
        <p className="text-faint">Wind-up opening…</p>
      )}
    </div>
  );
}

function Round6Presentation({ jobs }: { jobs: CampaignJob[] }) {
  const twinJobs = jobs.filter((j) => j.kind === "twin");
  const left = twinJobs.filter((j) => j.lane === "left");
  const right = twinJobs.filter((j) => j.lane === "right");

  return (
    <QueueStrip
      caption="Two heads · concurrency key per lane"
      lanes={[
        {
          id: "left",
          label: "Left head",
          jobs: left.map((j) => ({
            jobId: j.jobId,
            label: shortJobLabel(j.jobId),
            status: j.status,
            startedAt: j.startedAt,
            endedAt: j.endedAt,
            attempts: j.attempts,
          })),
        },
        {
          id: "right",
          label: "Right head",
          jobs: right.map((j) => ({
            jobId: j.jobId,
            label: shortJobLabel(j.jobId),
            status: j.status,
            startedAt: j.startedAt,
            endedAt: j.endedAt,
            attempts: j.attempts,
          })),
        },
      ]}
    />
  );
}

function Round7Presentation({
  jobs,
  inputs,
  control,
}: {
  jobs: CampaignJob[];
  inputs: CampaignInputRow[];
  control: CampaignView["control"];
}) {
  const taps =
    control.type === "mash" && control.kind === "jab"
      ? control.accepted
      : inputs.filter((i) => i.kind === "jab" && i.status !== "rejected").length;
  const jabJobs = jobs.filter((j) => j.kind === "jab");
  const started = jabJobs
    .filter((j) => j.startedAt != null)
    .sort((a, b) => (a.startedAt ?? 0) - (b.startedAt ?? 0));

  return (
    <div className="space-y-3 text-sm">
      <div className="flex flex-wrap gap-4" aria-live="polite">
        <div className="stat">
          <span className="stat__label">Tap counter</span>
          <span className="stat__value text-cyan">{taps}</span>
        </div>
        <div className="stat">
          <span className="stat__label">Landed jabs</span>
          <span className="stat__value text-gold">{started.length}</span>
        </div>
      </div>
      <div className="flex flex-wrap gap-1" aria-label="Pace ticks">
        {started.map((j, i) => (
          <span
            key={j.jobId}
            className="chip"
            title={
              j.startedAt
                ? new Date(j.startedAt).toLocaleTimeString()
                : undefined
            }
          >
            #{i + 1}
            {j.startedAt
              ? ` @${new Date(j.startedAt).toLocaleTimeString(undefined, {
                  hour12: false,
                  minute: "2-digit",
                  second: "2-digit",
                })}`
              : ""}
          </span>
        ))}
        {started.length === 0 ? (
          <span className="text-sm text-faint">Pace ticks appear at observed starts</span>
        ) : null}
      </div>
    </div>
  );
}

function Round8Presentation({
  inputs,
  jobs,
  feed,
}: {
  inputs: CampaignInputRow[];
  jobs: CampaignJob[];
  feed: RuntimeFeedEvent[];
}) {
  const charges = inputs
    .filter((i) => i.kind === "charge")
    .sort((a, b) => {
      const ca = typeof a.payload?.count === "number" ? a.payload.count : 0;
      const cb = typeof b.payload?.count === "number" ? b.payload.count : 0;
      return ca - cb;
    });
  const release = jobs.find((j) => j.kind === "charge-release");
  const released = release?.status === "done" ||
    roundFeed(feed, 8).some((e) => e.kind === "job.finished" && e.data?.status === "done");
  const releaseCount =
    typeof release?.result?.count === "number"
      ? release.result.count
      : charges.find((c) => c.status === "applied")?.payload?.count;

  return (
    <div className="space-y-3 text-sm">
      {!released ? (
        <p className="text-retry" aria-live="polite">
          Waiting for quiet…
          <span className="text-faint">
            {" "}
            ({charges.length} charge{charges.length === 1 ? "" : "s"} arrived)
          </span>
        </p>
      ) : (
        <p className="text-success" aria-live="polite">
          Single release
          {releaseCount != null ? (
            <>
              {" "}
              with count <strong className="text-gold">{String(releaseCount)}</strong>
            </>
          ) : null}
        </p>
      )}
      <ul className="flex flex-wrap gap-1" aria-label="Charges">
        {charges.map((c) => {
          const count =
            typeof c.payload?.count === "number" ? c.payload.count : "?";
          const grey = c.status === "superseded";
          return (
            <li
              key={c.inputId}
              className={`chip ${
                grey
                  ? "chip--mute"
                  : c.status === "applied"
                    ? "chip--gold"
                    : ""
              }`}
            >
              charge #{count}
              {grey ? " superseded" : c.status === "applied" ? " applied" : ""}
            </li>
          );
        })}
      </ul>
    </div>
  );
}

function Round9Presentation({ jobs }: { jobs: CampaignJob[] }) {
  const clones = jobs
    .filter((j) => j.kind === "clone")
    .sort((a, b) => a.jobId.localeCompare(b.jobId));

  return (
    <QueueStrip
      caption="Four clone lanes · one retries"
      lanes={clones.map((j, i) => ({
        id: j.jobId,
        label: `Clone ${i + 1}`,
        jobs: [
          {
            jobId: j.jobId,
            label:
              j.attempts >= 2
                ? `retrying ×${j.attempts}`
                : shortJobLabel(j.jobId),
            status: j.status,
            startedAt: j.startedAt,
            endedAt: j.endedAt,
            attempts: j.attempts,
            highlight: j.attempts >= 2,
          },
        ],
      }))}
    />
  );
}

function Round10Presentation({
  jobs,
  feed,
}: {
  jobs: CampaignJob[];
  feed: RuntimeFeedEvent[];
}) {
  const entrances = jobs
    .filter((j) => j.kind === "entrance")
    .sort((a, b) => (a.startedAt ?? 1e15) - (b.startedAt ?? 1e15));
  const expressChosen = roundFeed(feed, 10).some(
    (e) => e.data?.express === true || e.data?.choice === "express",
  );
  const mike = entrances.find(
    (j) =>
      j.jobId.includes(":mike") ||
      j.result?.role === "mike" ||
      j.result?.express === true,
  );
  const jumped =
    mike?.startedAt != null &&
    entrances.some(
      (j) =>
        j.jobId.includes("courtier") &&
        j.startedAt != null &&
        mike.startedAt! < j.startedAt,
    );

  return (
    <div className="space-y-2">
      <QueueStrip
        caption={
          jumped
            ? "Observed start order · Mike's express slid ahead"
            : "Observed start order"
        }
        lanes={[
          {
            id: "queue",
            label: "Ring entrance",
            jobs: entrances.map((j) => {
              const role =
                typeof j.result?.role === "string"
                  ? j.result.role
                  : shortJobLabel(j.jobId);
              const isMike = role === "mike" || j.jobId.includes(":mike");
              return {
                jobId: j.jobId,
                label: isMike && expressChosen ? "Mike ✦" : String(role),
                status: j.status,
                startedAt: j.startedAt,
                endedAt: j.endedAt,
                attempts: j.attempts,
                highlight: isMike && Boolean(jumped),
                sliding: isMike && Boolean(jumped),
              };
            }),
          },
        ]}
      />
    </div>
  );
}

function Round11Presentation({
  inputs,
  jobs,
  control,
}: {
  inputs: CampaignInputRow[];
  jobs: CampaignJob[];
  control: CampaignView["control"];
}) {
  const accepted =
    control.type === "mash" && control.kind === "combo"
      ? control.accepted
      : inputs.filter((i) => i.kind === "combo" && i.status !== "rejected")
          .length;
  const cap = control.type === "mash" ? control.cap : 5;
  const batch = jobs.find((j) => j.kind === "combo-batch" || j.kind === "combo");
  const slots = Array.from({ length: cap }, (_, i) => i < accepted);

  return (
    <div className="space-y-3 text-sm">
      <p className="stat__label">Order form</p>
      <div
        className="slot-row"
        role="img"
        aria-label={`${accepted} of ${cap} slots filled`}
      >
        {slots.map((filled, i) => (
          <span key={i} data-filled={filled} aria-hidden />
        ))}
      </div>
      <p aria-live="polite">
        {batch?.status === "done" ? (
          <span className="text-success">
            One batch run completed
            {typeof batch.result?.count === "number"
              ? ` (${batch.result.count})`
              : ""}
            .
          </span>
        ) : accepted >= cap ? (
          <span className="text-cyan">Order full — waiting for the batch…</span>
        ) : (
          <span className="text-dim">
            {accepted} of {cap} punches in the order
          </span>
        )}
      </p>
    </div>
  );
}

function Round12Presentation({
  view,
  hugMoment,
}: {
  view: CampaignView;
  hugMoment: boolean;
}) {
  const variant = view.finale?.variant;
  const pep = view.finale?.pepTalk;
  const hugged =
    hugMoment ||
    view.feed.some((e) => e.kind === "hug.committed") ||
    view.status === "completed";

  return (
    <div className="space-y-3 text-sm">
      {variant ? (
        <p aria-live="polite">
          Pep talk variant:{" "}
          <strong className="text-gold">{variant}</strong>
        </p>
      ) : (
        <p className="text-faint">Experiment picking a pep talk…</p>
      )}
      {pep ? (
        <p className="text-ivory">“{pep}”</p>
      ) : null}
      {!hugged &&
      (view.control.type === "prompt" ||
        view.feed.some((e) => e.round === 12 && e.kind === "prompt.opened")) ? (
        <p className="text-sm text-cyan">Approval pending for the mystery move…</p>
      ) : null}
      {hugged ? (
        <p className="hug-moment text-gold" role="status">
          Ultimate move delivered: a hug.
        </p>
      ) : null}
    </div>
  );
}

export function RoundPresentation({ view, hugMoment = false }: Props) {
  const jobs = jobsMatchingRound(view.jobs, view.round);
  const inputs = (view.inputs ?? []).filter((i) => i.round === view.round);

  let body: ReactNode;
  switch (view.round) {
    case 1:
      body = <Round1Presentation feed={view.feed} />;
      break;
    case 2:
      body = <Round2Presentation feed={view.feed} />;
      break;
    case 3:
      body = <Round3Presentation feed={view.feed} />;
      break;
    case 4:
      body = (
        <Round4Presentation feed={view.feed} coachTip={view.coachTip} />
      );
      break;
    case 5:
      body = (
        <Round5Presentation
          feed={view.feed}
          controlLandsAt={
            view.control.type === "cancel" ? view.control.landsAt : undefined
          }
        />
      );
      break;
    case 6:
      body = <Round6Presentation jobs={jobs} />;
      break;
    case 7:
      body = (
        <Round7Presentation
          jobs={jobs}
          inputs={inputs}
          control={view.control}
        />
      );
      break;
    case 8:
      body = (
        <Round8Presentation inputs={inputs} jobs={jobs} feed={view.feed} />
      );
      break;
    case 9:
      body = <Round9Presentation jobs={jobs} />;
      break;
    case 10:
      body = <Round10Presentation jobs={jobs} feed={view.feed} />;
      break;
    case 11:
      body = (
        <Round11Presentation
          inputs={inputs}
          jobs={jobs}
          control={view.control}
        />
      );
      break;
    case 12:
      body = (
        <Round12Presentation view={view} hugMoment={hugMoment || false} />
      );
      break;
    default:
      body = null;
  }

  if (!body) return null;
  const lesson = lessonFor(view.round);

  return (
    <section
      className="panel round-panel"
      aria-label={`Round ${view.round} presentation`}
    >
      <h3 className="round-panel__title lesson__title">
        <span className="led led-live" aria-hidden />
        <span>
          Lesson {view.round} of 12 · {primitiveLabel(view.round)}
        </span>
        {lesson ? <code className="lesson__api">{lesson.api}</code> : null}
      </h3>
      {lesson && !hugMoment ? (
        <div className="lesson" data-testid="lesson">
          <p className="lesson__definition">{lesson.definition}</p>
          <p className="lesson__watch">
            <b>Watch for</b> {lesson.watchFor}
          </p>
        </div>
      ) : null}
      {body}
    </section>
  );
}
