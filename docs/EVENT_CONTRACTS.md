# Event and command contracts

This is the contract to build from. Once `src/inngest/events.ts` and `convex/schema.ts` exist, the code is authoritative; update this file when they change or cut the tables that duplicate them.

## Conventions

- Events are defined with the SDK's `eventType()` and `staticSchema<T>()`, as the course does. HTTP bodies are validated with Zod.
- Event names use the `game/` namespace.
- Every event's data carries `campaignId`. The server derives everything else; nothing from the browser is copied into an event unchecked.
- Event IDs are deterministic, so a resend is dropped by Inngest. The pattern is `<name>:<stable key>`, for example `punch:<campaignId>` or `jab:<inputId>`.
- No secrets and no campaign token in event data.

```ts
// src/inngest/events.ts
import { eventType, staticSchema } from "inngest";

export const punchRequested = eventType("game/punch.requested", {
  schema: staticSchema<{ campaignId: string }>(),
});

export const promptAnswered = eventType("game/prompt.answered", {
  schema: staticSchema<{ campaignId: string; promptId: string; choice: string }>(),
});
```

## Event catalog

| Event | Data beyond `campaignId` | Sent by | Consumed by |
|---|---|---|---|
| `punch.requested` | | `/api/punch` | `holiday-punch` (trigger) |
| `prompt.answered` | `promptId`, `choice` | `/api/input` | parent waits, rounds 2, 4, 10, 12 |
| `bell.rung` | `bellId` | `/api/input` | parent waits, before every round |
| `round.resolved` | `roundKey` | the child that completes a round | parent waits, rounds 5 to 11 |
| `windup.requested` | `windupId`, `landsAt` (epoch ms, when the haymaker is due) | parent | `snooze-haymaker` (trigger) |
| `windup.cancelled` | `windupId` | `/api/input`, or the parent on a mercy pass | `snooze-haymaker` (`cancelOn`) |
| `twin.punch.requested` | `roundKey`, `jobId`, `lane`, `concurrencyKey` (`${campaignId}:${lane}`, server-assigned) | parent | `twin-punch` (trigger) |
| `jab.thrown` | `roundKey`, `jobId` | `/api/input` | `throttled-jab` (trigger) |
| `charge.requested` | `roundKey`, `count` | `/api/input` | `release-charge` (trigger, debounced) |
| `clone.requested` | `roundKey`, `jobId`, `cloneNo` | parent | `clone-punch` (trigger) |
| `queue.entry.requested` | `roundKey`, `jobId`, `express`, `priority` (server-assigned number), `role` (`blocker` \| `courtier` \| `mike`) | parent | `ring-entrance` (trigger) |
| `combo.punch` | `roundKey`, `inputId` | `/api/input` | `wrap-combo` (trigger, batched) |
| `finale.reacted` | `loved` | `/api/input` | `score-reaction` waits |
| `inngest/function.cancelled` | `function_id` (app-prefixed, e.g. `seasons-beatings-snooze-haymaker`), `run_id`, and the original trigger under `event` / `events` (M0 S3) | Inngest | `on-haymaker-cancelled` (trigger, `if` on the app-prefixed function id) |

`roundKey` is `<campaignId>:r<round>:a<attempt>`. `throw-illegal-move` and `coach-corner` are called with `step.invoke` and need no event of their own.

## Commands

### `POST /api/punch`

```ts
const StartBody = z.object({ mode: z.enum(["play", "autoplay"]) }).strict();
// 201 { token }
// 429 { reason: "rate" | "capacity" }
```

### `POST /api/input`

```ts
const InputBody = z
  .object({
    token: z.string().min(40),
    inputId: z.string().uuid(), // generated once by the browser, reused on retry
    kind: z.enum(["answer", "cancel", "jab", "charge", "combo", "react", "bell"]),
    choice: z.string().max(32).optional(), // for "answer" and "react"
  })
  .strict();
// 202 { status: "accepted" }   also returned for a repeat of the same inputId
// 409 { reason: "not-open" }   no prompt or window is open for this kind
// 422 { reason: "invalid" }    bad choice, or same inputId with a different payload
// 429 { reason: "cap" }        the window's or the campaign's input cap is reached
```

The browser never names a round, prompt, window or event. `inputs.accept` resolves the input against the campaign's current `roundState` and returns the events to send.

| Kind | Valid when | Result |
|---|---|---|
| `bell` | the bell is open (between rounds) | marks the bell rung, returns `bell.rung` |
| `answer` | a prompt is open | saves the answer on the prompt, returns `prompt.answered` |
| `cancel` | round 5, windup pending | marks the windup cancelled, returns `windup.cancelled` |
| `jab` | round 7 window open | adds a job, returns `jab.thrown` |
| `charge` | round 8 window open | increments the count, returns `charge.requested` |
| `combo` | round 11 window open | records the punch, returns `combo.punch` |
| `react` | campaign completed, no reaction yet | saves the reaction, returns `finale.reacted` |

## Read model

One reactive query, `campaigns.view({ token })`, returns everything the screen needs:

```ts
type CampaignView = {
  status: "active" | "completed" | "abandoned";
  abandonedReason?: "idle" | "outage";
  mode: "play" | "autoplay";
  round: number; // 1 to 12
  attempt: number; // 1 to 3
  mercy: boolean;
  spirit: number; // 0 to 100, stored runtime meter under primetime rules
  opponent: { id: string; name: string; health: number }; // health 0 to 100, stored under primetime rules
  control: // what the player can do right now
    | { type: "watch" }
    // the workflow is waiting for the bell; closesAt is when it stops waiting and starts the round itself
    | { type: "bell"; forRound: number; openedAt: number; enabledAt: number; closesAt: number }
    | { type: "prompt"; options: { id: string; label: string }[]; hint?: string; enabledAt: number }
    | { type: "mash"; kind: "jab" | "charge" | "combo"; accepted: number; cap: number; closesAt?: number }
    | { type: "cancel"; landsAt: number }
    | { type: "react" };
  feed: RuntimeEvent[]; // the latest 400, ordered by seq
  evidence: { primitive: number; status: "observed" | "missing"; facts: Record<string, unknown>; runIds: string[] }[];
  finale?: { variant: "classic" | "warm"; pepTalk: string; reaction?: "loved" | "humbug" };
  /** Scores recorded for the receipt (immediate + deferred). */
  scores?: Array<{ name: string; value: unknown; at: number }>;
  // M1a extras for autoplay / debugging (safe: no token, no secret, no seed)
  coachTip?: "block" | "dodge";
  runId?: string;
};

type RuntimeEvent = {
  seq: number;
  at: number;
  round: number;
  source: "app" | "inngest";
  kind: string; // e.g. "step.completed", "step.failed", "run.cancelled", "input.accepted"
  fn?: string;
  runId?: string;
  step?: string;
  attempt?: number; // execution attempt (log count or SDK)
  roundAttempt?: number; // round replay number (1–3)
  health?: number; // opponent meter immediately after this event
  spirit?: number; // Mike meter immediately after this event
  data?: Record<string, unknown>;
};
```

The view never includes the token of another campaign, the service secret or raw Inngest payloads.


## Primetime runtime feed compatibility

- `evidence.written` is idempotent on `evidence:r{primitive}:a{meta.roundAttempt}`. A later attempt can replace missing evidence with observed evidence; observed rows are never downgraded to missing. The feed retains the missing attempt and the repairing observation. Each event carries `status`, `facts` and `runIds`; old events can lack `runIds`. Readers of a feed slice must use the latest visible evidence event, not the campaign's final evidence row.
- `job.started` and `job.finished` include `kind`, optional `lane` and optional `role` from the job result (finish uses the result being stored). Old events lack these; readers fall back to the job ledger by `jobId`.
- Round 7 facts include `clock: "app"` alongside `starts`, `gaps` and `startsSpread`. The discriminator reserves `"inngest"` for future platform measurements. Only the app clock is implemented, with a 500 ms minimum consecutive gap and at least two starts. A single jab does not demonstrate throttling. Non-observed completed attempts retry before mercy; mercy preserves the honest missing status.
- The deferred scorer records `player-loved-the-ending`. Historical Cloud scores keep their original names; no data is migrated. Campaign score storage and reaction tallies are name-agnostic.
- Child trigger payloads are unchanged. Attempt and deterministic job ids are derived from existing event keys, without reading the campaign's newer live attempt.


## Meter snapshots and replay

`runtimeEvents.health?: number` and `runtimeEvents.spirit?: number` are top-level
fields (not `data`). They are added atomically with the event and campaign `seq`
by `appendRuntimeEvent`. The campaign gains optional `health`; its existing
required `spirit` stores Mike's current meter. The view exposes these as
`opponent.health`, `spirit`, and optional `feed[i].health` / `feed[i].spirit`.
A zero value is present and meaningful; use presence checks, never truthiness.

Only campaigns under `m4-primetime` or subsequent rules receive snapshots. Known
older versions (`m0`, `m1a`, `m1b`, `m1c`, `m3-bell`) never receive them, even when
new code resumes their workflow. No old history is backfilled. Before its first
event a new campaign has the default 100/100 meters; a campaign with no stored
health keeps the historical view fallback.

For replay at seq S, read the latest event at or before S with both snapshots;
those values describe the meters after that event, including round resets and
the completion bonus. Never use the campaign's final values, evidence rows or
job results for a historical slice. Before the first stamped event there is no
stored snapshot; keep the replay's existing unavailable-meter treatment. Legacy
feeds with no snapshots retain the existing "not stored per event" treatment.
The view still returns the latest 400 events; if a slice predates the first
retained snapshot, do not infer a value from later events.

The contact selectors, integer drops and finishes are in
[WORKFLOW_MATRIX](WORKFLOW_MATRIX.md#stored-health-and-spirit-primetime).
