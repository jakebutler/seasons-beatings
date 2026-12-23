# The workflow

One player request starts one run of one parent function, `holiday-punch`. That run walks twelve rounds in order. Each round uses its primitive for real, either directly in the parent or through a child function that carries the flow-control config. The parent's trace in Inngest is the whole story, top to bottom.

Code in this file is illustrative. The syntax follows the course repo at commit `636d9b5` (SDK 4.x) but nothing here has been compiled yet. Items marked **verify** are settled by the M0 spikes in [IMPLEMENTATION_PLAN](IMPLEMENTATION_PLAN.md).

## Parent function

```ts
// src/inngest/holiday-punch.ts
export const holidayPunch = inngest.createFunction(
  {
    id: "holiday-punch",
    triggers: [punchRequested],
    retries: 3,
    // The run failed for good: tell the player instead of leaving the screen hanging
    onFailure: async ({ event, step }) => {
      const { campaignId } = event.data.event.data;
      await step.run("mark-outage", () => store.abandon(campaignId, "outage"));
    },
  },
  async ({ event, step, group, defer, runId }) => {
    const ctx = { campaignId: event.data.campaignId, runId, step, group, defer };

    await step.run("start", () => store.startCampaign(ctx.campaignId, runId));

    for (const round of ROUNDS) {
      // The run waits here until the player rings the bell (or three minutes pass)
      await bell(ctx, round.n);
      const outcome = await playRound(ctx, round);
      if (outcome === "abandoned") return { status: "abandoned", round: round.n };
    }

    return { status: "hugged" };
  },
);

// A round that goes wrong is replayed. The third attempt is a mercy pass and always clears.
async function playRound(ctx: Ctx, round: Round) {
  for (let attempt = 1; attempt <= 3; attempt++) {
    const outcome = await round.play(ctx, { attempt, mercy: attempt === 3 });
    if (outcome !== "retry") return outcome; // "cleared" | "abandoned"
  }
  return "cleared";
}
```

Each round lives in `src/inngest/rounds/NN-name.ts` and exports a `play` helper plus any child functions it needs. The helper runs inline in the parent, so its steps appear in the parent's trace. Every step ID includes the round and attempt (`r4-a2-wait`), which keeps IDs unique across replays of a round.

## The twelve rounds

| # | Opponent | Primitive and functions | What happens | Evidence the round must record |
|---|---|---|---|---|
| 1 | Frank N. Checkpoint | `step.run` in the parent | `wind-up` commits the hit. `follow-through` throws once, then succeeds on retry. | `wind-up` body ran once across two attempts; Frank was hit once |
| 2 | Cole Hardstop | `NonRetriableError` and `onFailure` in child `throw-illegal-move` (`retries: 3`), called with `step.invoke` inside try/catch | Player picks one of two punches, both already on Cole's Permanent Record. The child's `check-naughty-list` step throws `NonRetriableError`. Its `onFailure` handler records that the punch was thrown out. The parent catches the error and carries on. | child run ID; one attempt made although three retries were configured; `onFailure` ran |
| 3 | Don Delegato | `step.invoke` of child `coach-corner` (`retries: 4`) with a 30s timeout | The coach's `consult-playbook` step fails twice on its own retry budget, then returns a tip that round 4 uses. | child run ID; three child attempts; parent step did not retry |
| 4 | Flurry the Listener | `step.waitForEvent` in the parent | The parent opens a prompt and waits up to 90s for `prompt.answered` with the matching prompt ID. Block or dodge is right or wrong according to the coach's tip. | prompt ID; matched event ID; wait duration; or a recorded timeout |
| 5 | Snooze Bruise | `step.sleep` and `cancelOn` in child `snooze-haymaker`; listener `on-haymaker-cancelled` | The child sleeps 6s, then lands the haymaker. Ringing the alarm sends `windup.cancelled`, which cancels the sleeping run. The listener hears Inngest's own cancellation event and resolves the round. | run ID of a cancelled run; no damage from it. If a haymaker landed on an earlier attempt: it applied exactly once |
| 6 | Mutex Twins | `concurrency: { key, limit: 1 }` on child `twin-punch` | Six jobs, three per head. Each job does about 600ms of real work inside one step. | per head, job intervals do not overlap; across heads they do |
| 7 | Turbo Dasher | `throttle` keyed by campaign on child `throttled-jab` | A four-second input window. Each tap becomes one event; runs start at the throttled pace. | taps accepted and when; run start times; observed gaps |
| 8 | Mash Kraken | `debounce: { key, period: "2s", timeout: "8s" }` on child `release-charge` | Each tap sends a charge event carrying the running count. One run fires after two quiet seconds with the last event. | N events accepted, one run; the run's event is the last tap |
| 9 | Copycat Carl | `step.sendEvent` fan-out to child `clone-punch` (`retries: 3`) | The parent sends four events in one step. Clone 3 fails once and retries alone. | four run IDs; one with a second attempt; four unique results |
| 10 | King Queue | `priority: { run }` with `concurrency: { limit: 1 }` on child `ring-entrance` | A blocker job starts, then three standard courtier jobs and Mike's punch are queued. With express, Mike's job carries a higher priority. | observed start order, reported as it happened; whether express started before the queued standard jobs |
| 11 | Batch Cassidy | `batchEvents: { maxSize: 5, timeout: "5s", key }` on child `wrap-combo` | Five taps become five events and one run that receives all five and applies them in one write. | event count in the batch; one run; one aggregate write |
| 12 | S.A.N.T.A. | `group.experiment`, `step.score`, `defer` and a `createScorer` function `score-reaction` | An experiment picks the coach's pep talk (`classic` or `warm`). The player approves the ultimate move. The hug is committed. One score is sent now and one is deferred until the player rates the ending. | experiment name; variant; each score sent with its value |

## Shared patterns

Four patterns cover every round. Build them once, in `src/inngest/patterns.ts`.

### Events wake, the ledger decides

`waitForEvent` only sees events that arrive after it starts waiting; the course build log records exactly this race on Day 4. So an event is never the only copy of a fact. Whatever the parent waits for is written to Convex first, and the parent reads Convex after the wait whether the event arrived or the wait timed out.

```ts
// A prompt: rounds 2, 4, 10 and 12
const promptId = `${ctx.campaignId}:r4:a${attempt}`;
await step.run(`r4-a${attempt}-telegraph`, () => store.openPrompt(promptId, options));

// Wait in 10s chunks. An event sent before the wait registers is missed (M0 S5), so the
// ledger is checked after every chunk; a miss then costs at most 10s, not the whole 90s.
let answer = null;
for (let chunk = 0; chunk < 9 && answer === null; chunk++) {
  await step.waitForEvent(`r4-a${attempt}-wait-${chunk}`, {
    event: promptAnswered,
    if: `async.data.promptId == "${promptId}"`, // M0 S4: literal match in an `if` expression works
    timeout: "10s",
  });
  // The route saved the answer before sending the event, so read it from Convex either way
  answer = await step.run(`r4-a${attempt}-read-${chunk}`, () => store.readAnswer(promptId));
}
if (answer === null) return "abandoned";
```

The UI enables a prompt's buttons about 800ms after the prompt appears, which covers the gap before the wait is registered in the normal case. M0 S5: once the preceding step's completion was observable, catch rate was 100% even at a 0ms send; sending from the *trigger* time still missed for ~100–200ms. Keep the 800ms enable delay.

### The bell between rounds

Before each round the parent waits for the player. `bell(ctx, n)` in `src/inngest/patterns.ts`:

1. `bell-r{n}-open`: a step calls `bells.openBell`, which stores the bell on the campaign and appends `bell.opened` (filed under the round just fought, so the campaign stays on it).
2. `bell-r{n}-wait-{chunk}`: `step.waitForEvent("game/bell.rung")`, 20 seconds a chunk, up to nine chunks. The event ID is `game/bell.rung:<bellId>`.
3. A matched event returns straight away. A chunk that times out runs `bell-r{n}-read-{chunk}` to read the ledger, which catches a ring sent before the wait registered.
4. After three minutes with no ring, `bell-r{n}-close` appends `bell.timeout` and the round starts anyway.

Rung in the first chunk, a bell costs two executions.

### Fan-out and join through the job ledger

Rounds 5, 6, 7, 9 and 10 start child runs that the parent must wait for. Each child commits its work to the `jobs` table. The commit mutation reports whether it completed the round, and that child sends the wake-up.

```ts
// In a child
const done = await step.run("land", () => store.finishJob(event.data.jobId, meta));
if (done.roundComplete) {
  await step.sendEvent("wake-parent", roundResolved.create({ roundKey: done.roundKey }));
}

// In the parent
await step.sendEvent(`r9-a${attempt}-fan-out`, jobs.map((job) => cloneRequested.create(job)));
await waitForRound(ctx, roundKey, "30s"); // waitForEvent on round.resolved
const summary = await step.run(`r9-a${attempt}-close`, () => store.closeRound(roundKey)); // reads the ledger, writes evidence
```

Convex mutations are serializable, so exactly one commit sees the set become complete. If a child crashes between commit and send, its retry gets the same answer and sends the same event with the same ID.

### Input windows

Rounds 7, 8 and 11 collect several inputs. The parent opens a window in Convex with a cap. `/api/input` accepts inputs only while the window is open and under its cap, and turns each into one event for the round's child function. Inputs beyond the cap are rejected, which also bounds cost.

### Evidence from the execution log

Evidence facts are computed from recorded executions and inputs, never asserted as constants in the workflow. Inside a step body, call `store.recordExecution` (append-only: a re-executed body counts again); at close, `store.summarizeExecutions` for that key supplies the counts and timestamps the receipt shows. If a retry silently stopped happening, the summary would be short and the row would be `missing`.

### Scripted faults

A fault is a real error from a real step. Convex decides whether to fail, once per key, so the decision survives replay and is recorded as it happens. Every `tripFault` call also appends to the execution log with a timestamp so the feed can show when each attempt happened.

```ts
await step.run(`r1-a${attempt}-follow-through`, async () => {
  if (await store.tripFault(`${ctx.campaignId}:r1:a${attempt}`)) {
    // Default backoff is 35s or more; ask for the retry in about a second so the round stays watchable
    throw new RetryAfterError("Frank short-circuited the bell", 1000);
  }
  return store.recordFollowThrough(ctx.campaignId);
});
```

## Round details that are easy to get wrong

- **Round 2.** A knockout is not an error. `NonRetriableError` is for a request that can never succeed, here a punch that is already on Cole's Permanent Record. The parent catches the failed invoke: M0 S2 confirmed a failed `step.invoke` is catchable in 4.x; the thrown value is a `StepError` whose `name` is `NonRetriableError` and which carries `stepId`. The child's `onFailure` also runs.
- **Round 3.** The corner must survive more failures than the parent could, or the invoke proves nothing. `CORNER_FAILURES` equals the parent's attempts (`PARENT_ATTEMPTS`, 4) and `coach-corner` has `retries: 10`, so the answer comes on attempt 5. The evidence is `observed` only if the corner used more attempts than the parent has and the parent's invoke ran once.
- **Round 5.** The haymaker is scheduled with `step.sleepUntil` for the `landsAt` date in its event, which is what a job set for a time looks like in the course. A cancelled run cannot report its own cancellation. The listener is triggered by `inngest/function.cancelled` (M0 S3). Filter on the **app-prefixed** function id (`seasons-beatings-snooze-haymaker`, not the bare `snooze-haymaker`). The original triggering event is at `event.data.event` (and mirrored in `event.data.events`). The cancel command marks the windup cancelled in Convex before sending the event, and the haymaker step applies damage only if the windup is still pending, so whichever write lands first wins.
- **Round 6.** Concurrency counts steps that are executing code. Sleeping or waiting runs hold no slot, so the job must do real awaited work inside `step.run`. The key includes the campaign ID so players do not share lanes. Five jobs go to the left lane and the one right-lane job is created last; `quietLaneSkippedQueue` is true when it started while left-lane jobs were still queued, and the evidence needs it.
- **Round 7.** Throttle limits run starts, not work. M0 S10: `{ limit: 1, period: "1s" }` (default burst) gave steady ~1s gaps for six jabs. Raising `burst` clusters the first starts; leave burst at default.
- **Round 8.** The debounced run can only see the last event, so each tap carries the running count. Earlier inputs are marked superseded in Convex.
- **Round 10.** Priority only reorders runs that are queued, and never interrupts a running one. The blocker is sent in its own step before the rest so a queue exists, and Mike's entrance is created last, so going in early can only come from priority. A standard entrance goes in last and the round is replayed; on the mercy attempt the Ref waves Mike through the express lane. M0 S7: on the free plan (Cloud via connect), priority **did** reorder under both keyed and unkeyed `concurrency: { limit: 1 }` (10/10 trials each). Keep the campaign-keyed limit so players do not share a lane.
- **Round 11.** Batching cannot be combined with debounce, priority, cancellation events, rate limiting or idempotency on the same function. It can be combined with concurrency. The free plan allows at most five events and a 30s timeout.
- **Round 12.** Experiments and scoring are beta and need `scoreMiddleware()` from `inngest/experimental` on the client. Results display only in Inngest Cloud. A deferred score makes the Dev Server show the finished parent as Running again; that is a known quirk, not a bug in our code. The scorer reads Convex for an existing reaction before it waits, because a reaction sent before the scorer is waiting would otherwise be lost.

```ts
// Round 12, in the parent
const { result: pep, variant, experimentRef } = await group.experiment("coach-pep-talk", {
  variants: {
    classic: () => step.run("pep-classic", () => store.pepTalk(ctx.campaignId, "classic")),
    warm: () => step.run("pep-warm", () => store.pepTalk(ctx.campaignId, "warm")),
  },
  select: experiment.weighted({ classic: 50, warm: 50 }),
});

// ...prompt for approval, then:
const hug = await step.run("hug", () => store.commitHug(ctx.campaignId)); // the durable hug commit

await step.score("score-mercy", { name: "cleared-without-mercy", value: hug.mercyPasses === 0 });

defer("score-reaction", {
  function: reactionScorer,
  data: { campaignId: ctx.campaignId },
  experiment: experimentRef,
});
```

## Mercy passes and idle runs

- On attempt 3 the round clears no matter what. Where the primitive needs an input the player did not give, the Ref supplies it through the same events (rings the alarm in round 5, tops the batch up to five in round 11), so the primitive is still exercised.
- A prompt or window that receives no input at all ends the run as abandoned. Mercy is for wrong answers, not for empty tabs.

## Function inventory

App ID `seasons-beatings`. Twelve functions: `holiday-punch`, `throw-illegal-move`, `coach-corner`, `snooze-haymaker`, `on-haymaker-cancelled`, `twin-punch`, `throttled-jab`, `release-charge`, `clone-punch`, `ring-entrance`, `wrap-combo` and `score-reaction`. Inngest lists fourteen, because it registers the `onFailure` handlers of `holiday-punch` and `throw-illegal-move` as entries of their own. The lab (`lab-round`, P1) was never built.

Each function's flow-control config is exported as a constant from `src/inngest/config.ts`. The function definition and the runtime panel both import it, so the config shown to the player is the config that ran.

## Execution budget

These are **manual source counts, not a bill or a measured Cloud cost**. Count each explicit `step.run`, `step.sleep`, `step.waitForEvent`, `step.sendEvent`, `step.invoke` and `step.score` call that executes, including the scripted retry bodies. Count function runs separately. `group.experiment` and `defer` also schedule work; this table does not claim how the SDK or provider bills that orchestration.

Reference path: one round attempt each; the first prompt chunk answers correctly; each bell matches in its first chunk; round 5 cancels during sleep and its listener wakes the parent; six accepted jabs, at least two charges, a five-event combo; one wake-parent send per joined round; every job join starts pending and completes after its first wait/read pair; the deferred scorer reads once, waits for a reaction, reads again and records it. Round begins and the four scripted retry bodies (one in round 1, four in round 3, one in round 9) are included. Round 2's onFailure handler is included.

| Rounds / shared work | Explicit step operations | Function runs (excluding parent until final row) | Sum of counted operations and runs |
|---|---:|---:|---:|
| 1 to 4 | 32 | 3 | 35 |
| 5 and 6 | 26 | 8 | 34 |
| 7 and 8 | 26 | 7 | 33 |
| 9 and 10 | 31 | 9 | 40 |
| 11 and 12, including deferred scorer | 24 | 2 | 26 |
| Twelve bells | 24 | 0 | 24 |
| Parent start, complete and run | 2 | 1 | 3 |
| **Total reference path** | **165** | **30** | **195** |

For audit: parent operations per round (including `begin`) are 5, 7, 5, 8, 9, 7, 8, 9, 7, 12, 9, 9 (95 total). Child/handler operations per round are 0, 2, 5, 0, 3, 7, 7, 2, 6, 6, 2, 4 (44 total). Bells and parent setup add 26. If all seven job joins are already complete at their first ledger read, subtract fourteen operations: 151 steps, 181 with runs. A reaction already present at the scorer's first read saves another two. More wait chunks, round replays, mercy steps or extra early completion sends increase counts.

Removing the seven child `load` steps saves **24 step operations** on either equivalent reference path: one haymaker, six twins, six jabs, one release, four clones, five entrances, one batch. All seven derive attempt from the event's immutable round key; Snooze strips `:windup` and derives `:haymaker`, while release and batch use `:release` and `:batch`, exactly as their parents do. This also prevents a late child from reading a newer live attempt. Event payloads are unchanged.

The previous “about 145” table was a rough estimate and omitted operations. Do not subtract 24 from it or use either table to set the daily cap. Measure account usage around an isolated real campaign, including the reset date, then allow for slow readers and retries as described in [TECHNICAL_DESIGN](TECHNICAL_DESIGN.md).


## Stored health and spirit (primetime)

`src/domain/meters.ts` exports `METER_TABLE` and the pure `nextMeters` reducer.
`appendRuntimeEvent` stores both meters on every event and the campaign in the
same transaction, only under `m4-primetime` and subsequent rules. Older campaigns
retain their original round-derived health and unstamped events. Every
`round.begun`, including a replayed attempt, resets health to 100; spirit carries
across rounds. No additional workflow execution is needed.

| Round | Stored event that is contact | Opponent bar | Finish (`ROUND_TABLE.finish`) |
|---|---|---|---|
| 1 | `step.completed`, `data.step: "wind-up"`, `hits: 1` | −80 once; faults and follow-through retries do nothing | `ko`: K.O. |
| 2 | None | Stays 100 | `contained`: Contained |
| 3 | None | Stays 100 | `cleared`: Tip secured |
| 4 | None on opponent; `step.failed`, `correct: false` hits Mike | Stays 100; spirit −20 | `cleared`: Read him |
| 5 | None on opponent; `windup.landed`, `damage: 1` hits Mike | Stays 100; spirit −20 | `cleared`: Called off |
| 6 | `job.finished`, `kind: "twin"`, `status: "done"` (six) | −16 each: 84, 68, 52, 36, 20, 4 | `ko`: K.O. |
| 7 | `job.started`, `kind: "jab"` (up to six) | −16 each: 84, 68, 52, 36, 20, 4 | `ko`: K.O. |
| 8 | `job.finished`, `kind: "charge-release"`, `status: "done"` | −80 once | `ko`: K.O. |
| 9 | `job.finished`, `kind: "clone"`, `status: "done"` (four) | −24 each: 76, 52, 28, 4 | `ko`: K.O. |
| 10 | `job.finished`, `kind: "entrance"`, `role: "mike"`, `status: "done"` | −80 once; blocker and courtiers do nothing | `ko`: K.O. |
| 11 | `job.finished`, `kind: "combo-batch"`, `status: "done"` | −80 once | `ko`: K.O. |
| 12 | None | Stays 100; hug damage is zero | `hug`: Final bell (neutral before the ending) |

Job selectors above are fields of `data`. Successful finishes carry `status:
"done"`; cancelled and failed finishes never deal contact damage. Jab starts
carry no status and are the real pacing ticks, so their contact is recorded at
start. Within a round attempt, contact alone never takes the bar below 4;
`evidence.written` with `data.status: "observed"` takes it to zero, in exactly
the K.O. rounds. Missing evidence leaves both meters unchanged, so after a
missing result the bar stays where the hits left it until the replayed
attempt's `round.begun` resets it to 100. Contact after a clear cannot refill the
bar. Non-K.O. observations do not change health.

Spirit never falls below zero. Correct answers, fault retries, skipped/cancelled
haymakers, mercy and the hug do not alter spirit under these rules. Completion
still adds the existing 20-point bonus capped at 100; its event stamps the result.
The old hug reset to 100 is preserved only for older campaigns.
