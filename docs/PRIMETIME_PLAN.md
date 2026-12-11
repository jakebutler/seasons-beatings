# Primetime plan: closing the weak spots

Written 2026-12-11 against `main` at `3703b3f`. This is the design and implementation plan for every item in [WEAK_SPOTS](WEAK_SPOTS.md). It is a proposal: nothing here is implemented, and nothing is a decision until the owner accepts it and it is recorded in [DECISIONS](DECISIONS.md).

Item numbers match WEAK_SPOTS. Where this plan disagrees with the fix WEAK_SPOTS recommends, it says so and says why. Five problems that WEAK_SPOTS does not list were found while reading the code; they are items A to E.

How to read the claims below:

- **Read in code** means I opened the file and the behaviour is there.
- **Estimate** means arithmetic from the CSS or from step counts. Nothing in this plan was run, measured in a browser or tried against Inngest.
- **Docs** means Inngest's public documentation as fetched on 2026-12-11.

## 1. Where this plan differs from WEAK_SPOTS

| Item | WEAK_SPOTS recommends | Verdict | This plan |
|---|---|---|---|
| 1 | Drop sprites to 2× below about 820 px of height | Too blunt | Both laptop targets (720 and 760 px tall) would lose a third of the art's size. By estimate the action bar fits at 3× on both once it is compact. Use 2× only below about 700 px |
| 1 | Dock "a compact copy" of the action bar | Wrong mechanism | Dock the bar itself. A copy means two buttons, two key handlers and two test ids for one action |
| 1 | Try the scorecard overlaid on the arena first | Do not | It covers the knockout pose, the one moment the `defeated` drawings are seen, and needs a second layout at 375 px |
| 1 | Playwright spec drives a live campaign to each state | Will be flaky | The alarm lasts six seconds and the jab window four. Build a fixture harness and run the spec in CI |
| 2 | Opponent is the hazard, primitive is Mike's answer | Agree, incomplete | The frame is contradicted by five things the list does not name: two taunts, round 3's fault text, round 2's prompt, and the pitch line. Some of that copy lives in the workflow, so this is a backend deploy, not a UI change |
| 3 | Set the cap from measured cost | Agree, not enough | Cut the cost first (21 to 24 executions a campaign are avoidable), set the cap from a slow player's cost, fix the cap's off switch (item B), and make the cap changeable without a deploy |
| 3 | Prepare a fresh Inngest account as fallback | Weak fallback | A swap on stream day is a redeploy with live runs in flight. Ask Inngest for headroom first; the capacity screen with a labelled replay is the designed fallback |
| 4 | Change the rule to "no more than N starts in any one period" | Does not fix it | The failed run had three starts in 680 ms. With the default burst the documented ceiling is one start a period, so the new rule would fail that run too, and would be stricter than today's. The fault is the clock, not the rule |
| 5 | GitHub Action that calls `PUT /api/inngest` | Agree, incomplete | A 200 from the sync does not show the deploy works. Add a zero-cost smoke check and a one-click, counted campaign check |
| 6 | Write `health` into each event from each mutation | Wrong place | Stamp it once, where every event is appended. And the "done when" cannot be met: five rounds have no punch, so their bar should not move |
| 7 | Hidden `?pace=stream` option | Wrong audience | The judges will open the public URL themselves. Fix the default pace and put the control on screen |
| 8 | Open an abandoned token from the dev deployment | Fragile | Use the same fixture harness as item 1 |
| 11 | Time the taunt out in JavaScript | Simpler fix exists | Keep the CSS timer under reduced motion; a timed disappearance is not motion |
| 13 | P2 | Wrong tier | It is a prerequisite of item 6. Do them together |

Items 9, 10, 12 and 14 are accepted as written, with small additions in section 4.

## 2. Found while reading (not in WEAK_SPOTS)

### A. A replayed round cannot repair its evidence (P0)

**Read in code.** `convex/evidence.ts` makes the evidence write idempotent on the key `evidence:r{n}`, with no attempt in it. The first write for a primitive wins for the whole campaign. Rounds 5 to 10 write `missing` when the round's jobs do not finish inside the wait, then return `"retry"`. The replayed attempt can succeed, but its evidence write is a no-op, so the receipt keeps `missing`. Rounds 11 and 12 know this and avoid writing before a retry (see the comments at `11-cassidy.ts:259` and `12-santa.ts:158`); the other six do not.

**Why it matters.** This is the same failure as item 4 (an 11-of-12 receipt on stream) by a different route: one slow child run under load, and the round is unproven however well the replay goes.

**Fix.** Key the write by attempt (`evidence:r{n}:a{attempt}`). A retried step is still a no-op; a later attempt replaces the row. Never replace `observed` with `missing`. Add a convex-test: attempt 1 writes `missing`, attempt 2 writes `observed`, the row reads `observed` and the feed holds both events. The UI already treats only `observed` as cleared.

### B. `DAILY_CAMPAIGN_CAP=0` means 40, not closed (P0)

**Read in code.** `parsePositiveInt` in `app/api/punch/route.ts` returns the fallback for any value that is not above zero, so `0` becomes `40`. `limits.consumeStart` also throws when a limit is below 1. The release gate in [TEST_PLAN](TEST_PLAN.md) ("the capacity screen works when the cap is set to zero") cannot pass, and the emergency brake for the quota does not exist.

**Fix.** Treat 0 as closed: return 429 `capacity` before touching the counters. Unit-test 0, a missing value and a non-number. Fold into item 3.

### C. The spirit bar never moves (P1)

**Read in code.** `spirit` is set to 100 when the campaign is created and is only changed at completion (`min(100, spirit + 20)`), so it reads 100 for the whole fight. It is as much decoration as the health bar. Fold into item 6.

### D. Five concurrent steps for the whole account (P1)

**Docs.** The free plan runs five steps at once across the account. [IMPLEMENTATION_PLAN](IMPLEMENTATION_PLAN.md) accepts this as "simultaneous players are slow". The larger risk is evidence: round 6 is only `observed` if the two lanes overlap, and round 9 fans out four runs. Three players in those rounds at once can serialise the lanes and produce an honest `missing`. Stream viewers will click the link together.

**Fix.** Measure once (two production campaigns started together, about 300 executions, counted against the budget in section 6). If either receipt drops below 12 of 12, add a gate on campaigns active at once, with the capacity screen saying "the ring is full, next bell soon" and offering the replay. Do not loosen the evidence rules.

### E. Mike's block and dodge drawings are never used in the fight (P2)

**Read in code.** `block` and `dodge` are drawn and used by the title loop only. `FighterPose` has no such pose. Round 4 asks the player to block or dodge and then shows neither. Fold into item 6.

## 3. Decisions the owner has to make

These block work. Each has a recommendation so work can start on the default.

1. **Item 2, the frame.** Accept "opponent is the hazard, primitive is Mike's answer" with the corrections in section 4.2, including the pitch line. Recommended: yes.
2. **Item 2, round 2.** Mike does not beat Cole; the round ends "Contained" with Cole standing. This rewrites the "topples over" gag in [PRODUCT_SPEC](PRODUCT_SPEC.md). Recommended: yes.
3. **Item 6, rounds with no punch.** In rounds 2, 3, 4, 5 and 12 nothing lands on the opponent. Either the bar stays full and the finish says how the round ended (recommended), or a real counter-punch step is added to rounds 3, 4 and 5 at one execution each.
4. **Item 3, spend.** If the measured budget is short: ask Inngest for headroom, or pay for one month of the next plan. The second needs approval under AGENTS.md.
5. **Item 12, Mike's look.** Section 4.12 recommends doing the change, not only looking.
6. **Item 14, the score name.** Rename it in the function now. Recommended: yes, this week, because the experiment's history restarts under the new name.

## 4. Design and implementation by item

### 4.1 Item 1: the primary action above the fold

**Layout budget (estimate, from `app/styles/fight.css`).** At 3×, on a window at least 1024 px wide: page padding 16, HUD about 48, gap 12, autoplay tag 24 plus gap 12, stage 396 (384 plus its 6 px frame), gap 12. The action bar starts at about 484 px in play mode and 520 px in autoplay.

| Viewport | Scale | Bar between rounds ends at | Tallest in-round control ends at | Fits |
|---|---|---|---|---|
| 1440×760 | 3× | about 556 (592 autoplay) | about 632 (668) | Yes |
| 1280×720 | 3× | about 556 (592) | about 632 (668) | Yes, with about 50 px spare |
| 1024×600 | 3× | about 556 (592) | about 632 (668) | No |
| 1024×600 | 2× | about 428 (464) | about 504 (540) | Yes |
| 375×667 | 2× (already) | about 456 | about 532 | Yes |

So the rule is `--px: 3` only when the window is at least 640 px wide **and** about 700 px tall. The exact height comes from the layout spec below, not from this table. Moving the autoplay tag into the HUD's round badge buys back 36 px and is worth doing regardless.

**Design.**

1. **One action bar, one slot.** A new `ActionBar` is the first thing under the stage in every state. It replaces three things: the corner's bell block, the `panel controls` wrapper and the receipt's reaction buttons.

   | State | Bar holds |
   |---|---|
   | Between rounds, play | `Next: round 2 · Cole Hardstop · Fail fast`, **Ring the bell** with a `Space` keycap, the wait line |
   | Between rounds, autoplay | The same line, **Ring now**, **Hold here**, the countdown |
   | Prompt | Hint, the option buttons with `1` and `2` keycaps |
   | Mash window | Count and time left, the mash button, `Space` |
   | Alarm | Seconds left, **Ring the alarm**, `Space` |
   | Nothing to press | The watch line |
   | After the hug | "Did you love the hug?" and the two answers |

   The slot has a fixed minimum height per breakpoint (the tallest control at that size), so the page below it does not jump when the state changes.

2. **The corner becomes reading under the bar.** Always shown: the verdict (`Round 1 · Durable steps ✓ observed`) and the takeaway. Behind a "Read the corner" disclosure: "What this run did", the next opponent's edge and answer (item 2), the API and the definition. It opens by default only when it fits in the window with the bar; the player's choice is kept in `localStorage`.

3. **Dock the bar, not a copy.** A zero-height sentinel sits where the bar belongs. An `IntersectionObserver` watches it. While an action is pending and the sentinel is off screen, the bar itself becomes `position: fixed` at the bottom of the viewport, and a placeholder of the same height keeps the layout still. It is one DOM node, so focus, the key handler and `data-testid="ring-bell"` are never duplicated. The docked bar carries a small "Back to the ring" link.

4. **No automatic scrolling.** Delete `src/ui/useRingInView.ts` and the `scrollIntoView` effect in `Corner.tsx`. Keep `focus({ preventScroll: true })`.

5. **Copy diet.** As WEAK_SPOTS says: corner body text at 16 to 18 px, two short paragraphs a column at most. This also shortens autoplay (item 7).

6. **Not doing: the scorecard over the arena.** Reasons are in section 1. If the owner wants the verdict on the ring, put the one verdict line in the knockout label's small text, where the opponent's name already is.

**Files.** New `app/components/fight/ActionBar.tsx` and `src/ui/useDocked.ts`. `Corner.tsx` loses the bell block and its timers (the countdown and key handling move to the bar). `PunchView.tsx`, `ReplayView.tsx`, `Receipt.tsx`, `Arena.tsx`, `Hud.tsx` (autoplay tag), `app/styles/fight.css`, `app/globals.css` (`--px` rule).

**The fixture harness (shared with items 8, 9 and 11).** Split `PunchView` into a data hook and a presentational `FightScreen({ view, … })`. Add a development-only route, `app/dev/states/[state]/page.tsx`, that renders `FightScreen` or the status screens from canned `CampaignView` fixtures in `tests/ui/fixtures.ts`. It returns `notFound()` unless `NODE_ENV` is `development` (as built: the `E2E_FIXTURES=1` escape was removed in review, because set as a Vercel build variable it would have published the route), and every page is labelled "Fixture, not a run". The fixtures never reach production, so the honesty rule holds.

**Done when.**

- `e2e/layout.spec.ts` opens the harness in seven states (corner in play, corner in autoplay, prompt, mash, alarm, watch, receipt) at 1440×760, 1280×720, 1024×600 and 375×667, and asserts `toBeInViewport({ ratio: 1 })` on the primary control with `scrollY === 0`. It needs neither Convex nor Inngest, so it runs in CI.
- The same spec scrolls to the bottom in the corner and alarm states and asserts that the bar is docked and that exactly one `ring-bell` exists.
- The live autoplay spec asserts the ring button is in the viewport at each corner (its viewport is already 1280×720).
- Screenshots of all 28 are looked at. One full-speed recording of a real local campaign at 1440×760 is watched, per the standing rule on visual work.

### 4.2 Item 2: one story for twelve opponents

**The frame, accepted.** Each opponent is the thing on the other side of the workflow: a step that dies halfway, an error no retry can fix, somebody else's flaky service, a slow human, a scheduled job, a locked resource, a rate-limited API, an event storm, a long list, a busy queue, a bulk-only service, a judge. Each primitive is what Mike's workflow does about it. This matches the code: in every round the primitive is applied to Mike's own work.

**Where the WEAK_SPOTS draft still breaks, and the fix.**

| Round | Problem | Fix |
|---|---|---|
| 1 | The taunt "They don't make 'em durable like me anymore" gives the primitive to Frank | New taunt in which Frank is the crash, not the cure |
| 2 | The prompt hint is "Coach insists: pick an illegal move" and the options are "Low blow" and "Rabbit punch". Both are stored by the workflow, not the UI | The player picks a punch. Cole has had every punch banned in advance, so both are on his Permanent Record. Hint: "Pick your punch". The mechanism is unchanged |
| 3 | The draft says Don's people are flaky. In the code the flaky party is Mike's own corner: function `coach-corner`, faults "Coach dropped the playbook" | Keep the function id. Change the two fault messages so the failure is Don's office losing the message. Edge: nothing reaches him except through his office, and it takes three tries |
| 7 | "Mashing at him wastes punches" contradicts the honesty check two paragraphs later: the throttle never drops a tap | "A faster flurry would bounce off him (a rate limit: go over it and the calls are refused)". With "would" |
| 9 | "One miss means starting the whole lot again" describes what does not happen | Add "would" |
| 10 | The taunt "I paid for express shipping!" belongs to whoever jumps the queue, which is Mike | New taunt about his courtiers filling the queue |
| 11 | "Turns away anything that is not a five-pack (a service that charges per call)" pairs two different problems. Inngest also flushes a partial batch at the timeout; only the game sends it back | One problem: he charges per delivery, however small. Copy must not say Inngest rejects a partial batch |
| All | "each of them a workflow primitive wearing gloves" (README line 7, `FightCard.tsx:25`, the pitch in DEMO_SCRIPT) and "Each opponent stands for one thing a durable workflow can do" (`Corner.tsx`) state the old frame | Rewrite all four. The pitch line is the best line in the pitch, so the replacement needs the owner |

**Fields.** Replace `tape.weakness` with `tape.edge` and `tape.answer`, plus an optional `tape.catch`. A suggestion on labels: a tale of the tape reads better as Stance, Signature, Threat, Weakness, with the technique written as his weakness ("A punch that is saved the moment it lands · `step.run()`"). That keeps the boxing idiom and fixes the owner's complaint, which was that the weaknesses were not weaknesses. Owner's call; the field names stay `edge` and `answer` either way.

**Round 2, "Contained".** Add a `finish` per round to the round table: `ko`, `contained`, `cleared` or `hug`. The stage reads the label and the closing pose from it. For `contained` Cole stays standing and the label reads "Contained · move thrown out, fight goes on". This replaces the two-way `koLanded` switch in `Stage.tsx` and is shared with item 6.

**Rounds you only watch.** Do not add four prompts: eight more executions a campaign and four more stops in a run that is already too long (item 7). Give the press the player already makes a name instead: in rounds 1, 3, 6 and 9 the bell button reads "Ring the bell · throw the punch" (or "send the question", "split the punch"). The bell event really does start the round whose first step is that action. Copy only, no cost.

**Everywhere the frame appears.** WEAK_SPOTS lists the UI and three docs. Add: `README.md`; `app/components/title/FightCard.tsx`; the intro in `Corner.tsx`; `src/ui/evidenceCopy.ts`; the round panels in `RoundPresentation.tsx` (round 2's "Referee: illegal move"); and, on the backend, `ILLEGAL_MOVES` in `src/domain/roundState.ts`, the hints in `02-hardstop.ts` and `04-listener.ts`, and the fault messages in `03-delegato.ts`. The backend strings mean a Convex deploy and an Inngest sync. One trap: `choiceFromHint` in `src/ui/useAutoplay.ts` parses "Coach said: …" out of the hint text, so a reworded hint needs that parser and its test updated in the same change.

**Order of work.** The framing table goes into [CHARACTER_ROSTER](CHARACTER_ROSTER.md) first (opponent, holiday scheme, edge, answer, catch, what the player presses, what the evidence proves, finish). The owner approves it. Only then is copy rewritten.

**Done when.** As WEAK_SPOTS says, plus: a test that every round has a non-empty edge and answer and that the answer contains the round's API name; the dossier test's `weakness === "Classified"` moves to `answer`; a test that no rendered title or corner text contains "Weakness" unless the owner chose that label; the no-spoiler tests still pass; a grep for "primitive wearing gloves" returns nothing.

### 4.3 Item 3: the daily cap

**Cut the cost before measuring it.**

1. **Remove the `load` steps in the child functions (read in code).** Seven child functions open with `step.run("load", …)` only to learn the round attempt. The attempt is already in the event: `roundKey` is `<campaign>:r<n>:a<attempt>`. Parse it with a small tested helper in `src/domain/rounds.ts` and delete the step in `twin-punch`, `throttled-jab`, `clone-punch` and `ring-entrance`. That is 21 executions on a clean campaign. The three single-run functions also read a job id from round state. `release-charge` and `wrap-combo` receive the round key and can derive it the way their own fallbacks already do. `snooze-haymaker`'s event carries only a windup id, so check what that id encodes before removing its step. Estimate: about 145 becomes about 121 to 124. No event schema changes, so in-flight events survive the deploy.
2. **Considered and rejected: longer wait chunks.** The bell waits in nine 20-second chunks, and each chunk that times out costs a wait and a ledger read, so a player who reads for 45 seconds at every bell costs about 48 executions more than one who rings at once. One long chunk after the first would save most of that. But every chunk boundary reopens the gap in which a ring can arrive before the next wait registers, and a ring missed there would stall for the length of the next chunk: 160 seconds instead of 20. That is the wrong trade for a stream. Leave the chunks alone and price the slow reader into the cap instead.

**Then measure (owner).**

1. Note the usage figure **and the date the quota resets**. If the month does not reset before December 29, everything spent in development comes out of the stream's budget.
2. Confirm in Convex that no campaign is active, run one clean autoplay campaign on production, and read usage again. This also settles whether sleeps and waits are billed; the docs define an execution as "one function run or one step execution" and do not say.
3. Record both numbers in DECISIONS.

**Set the cap from a slow player, not a clean run.** `cap = (quota left − stream reserve) ÷ days left ÷ (measured clean cost × 1.5)`. Each morning, replace the 1.5 with the real ratio: executions used the day before divided by campaigns started that day (the `limits` table has the count).

**Make the cap an operational control.**

- Fix the off switch (item B).
- Store the cap in Convex (one settings row, read by `limits.consumeStart`), with the environment variable as the default. A Vercel environment variable only changes on a redeploy; a Convex value changes at once from the dashboard or `convex run`. The morning-of-stream raise and the emergency brake become one command, with no deploy on the day of the stream.

**Fallback, in order.**

1. Ask Inngest for headroom for the judging window. They run the event.
2. The capacity screen with the featured replay, which is the designed behaviour.
3. One month of the next plan, with the owner's approval.
4. A second account only if all three fail. It means new keys, a redeploy and a sync with live runs in flight.

**Done when.** As WEAK_SPOTS says, plus: the cost reductions are measured in the same before-and-after way; the cap is 0-safe and changeable without a deploy; DECISIONS records the reset date.

### 4.4 Item 4: round 7 can come back `missing`

**Why the recommended rule change does not work.** Docs: with `{ limit, period, burst }`, "at most `limit + burst` runs may start" in a period. M0 S10 measured the default as steady one-second gaps and `burst: 1` as paired starts, so the default behaves as burst 0 and the ceiling is one start a second. The failed run had three starts inside 680 ms. "No more than N starts in a period" with the honest N of 1 fails that run, and fails any run with a gap under a second, which today's 500 ms rule tolerates. Making N large enough to pass the failed run would be the loosening the item says it wants to avoid.

**The actual cause (read in code).** Throttle limits when a run starts. The evidence does not measure that. `startedAt` is taken by the Convex `startJob` mutation inside the function's **second** step, after `load`. Every jab's timestamp includes two SDK round trips and the app's own latency. When the Dev Server stalled for two seconds, three runs that Inngest had started a second apart reached the app together. The evidence was honest about the app's clock and wrong about the throttle.

**Fix, in order of value.**

1. **Take the timestamp in the run's first step.** Removing `load` (item 3) does this for free.
2. **Spike S11: read Inngest's own clock.** Docs: the v2 API has `GET /v2/runs/{runId}`, and its run object lists `queuedAt`, `startedAt` and `endedAt`. Auth is a bearer token, the signing key or an API key, and the Dev Server serves the API under `http://localhost:8288/api/v2`. I read the field names from a summary of the API spec, not from a response, so the spike confirms them first. If the spike shows `startedAt` is filled in when the round closes, on both the Dev Server and Cloud, read the six runs inside the existing `r7-a{n}-evidence` step (no new execution) and evaluate the rule on those times. The receipt can then say what throttle really did: "queued within 0.9 s, started 1.0 s apart, per Inngest's run records". Keep the app's times as a second fact. If the API call fails, fall back to the app's clock and record `clock: "app"` in the facts, so the step never fails the run.
3. **State the rule as the documented guarantee.** On Inngest's clock: every accepted jab started, and no window of one period holds more than `limit + burst` starts, with a tolerance stated in the code. On the app's clock (the fallback) keep today's 500 ms minimum gap, which is a fair bound for a measurement with a few hundred milliseconds of noise.
4. **Let the replay repair it (item A).** With evidence keyed by attempt, a round whose throttle was not observed returns `"retry"` when it is not the mercy attempt. The player mashes again and the second attempt is a second real measurement. Cost: about 20 executions, only when it happens.

**Tests.** Fixtures for the stalled burst (gaps 250 ms and 430 ms after 2 s) on each clock, pinning that it is `missing` on the app's clock and judged on Inngest's times when they exist; steady 1.05 s gaps; a single jab; the tolerance edge.

**Done when.** As WEAK_SPOTS says, plus: the facts name which clock was used, and DECISIONS records the S11 result for Dev Server and Cloud.

### 4.5 Item 5: nothing checks production after a deploy

**The Action, with corrections.**

- Trigger on `deployment_status`, filtered to `state == 'success'` and the production environment; Vercel also sends the event for previews.
- Call the production alias, not the deployment URL.
- Check the body, not only the status: the sync response, then `GET /api/inngest`, which should report cloud mode and the function count. Look at what the installed SDK returns there before writing the assertion. `src/inngest/index.ts` registers twelve functions today; pin that with a unit test on `functions.length` so the number cannot drift. (WORKFLOW_MATRIX and the pitch say thirteen, counting `lab-round`, which was never built. Correct both.)
- Note for DECISIONS: the docs fetched today list the dashboard, the Vercel integration and `POST /v2/apps/{id}/syncs` as sync methods, and do not describe a bare `PUT`. The `PUT` works today because `serve()` registers on it. If it stops working, the API call with a key in GitHub secrets is the documented replacement. The Vercel integration also syncs on every deploy, but it writes its own Inngest keys into Vercel; do not install it on a live production this close to judging.

**Add what the sync does not prove, at no cost.**

- After the sync, the same job loads `/` and `/replay/<featured token>` and asserts the receipt shows 12 of 12. That exercises Vercel and the Convex read path and uses no executions.
- A second workflow on `workflow_dispatch` runs `pnpm verify:campaign` against production and prints the campaign's run count. One click, counted, logged, and it replaces "someone runs it from a laptop". It needs `SERVICE_SECRET` and the Convex URL as GitHub secrets, which is the owner's call.

**Deploy discipline to write into IMPLEMENTATION_PLAN.** The build deploys Convex before Vercel promotes the new code, and the sync follows, so for up to a minute the three are on different versions. Keep schema changes additive (everything in this plan is), do not deploy while campaigns are active, and freeze production from December 27.

**Previews: skip.** A working preview needs a Convex preview deployment and an Inngest branch environment (the free plan allows two), and branch runs bill against the same account. With the fixture harness and local e2e there is no P0 that needs one.

**Done when.** A push to `main` syncs and smoke-checks production with nobody remembering to, and a failed check emails the owner.

### 4.6 Items 6, 13, C and E: meters that mean something

**Where to compute it.** WEAK_SPOTS has each recording mutation write `health` into its event. That spreads a presentation rule across about ten mutations and twelve round modules. Every runtime event already passes through one function, `appendRuntimeEvent` in `convex/service.ts`, and that function already patches the campaign (`seq`). Do it there:

- New pure module `src/domain/meters.ts`: `nextMeters(prev, event) → { health, spirit }`, driven by a per-round table.
- `appendRuntimeEvent` calls it and stamps optional `health` and `spirit` on the event row and on the campaign in the patch it already makes. No new mutation, no new step, no new execution.
- Every caller reaches `appendRuntimeEvent` only after its idempotency check, so a retried step cannot apply damage twice.
- The view returns the campaign's stored values. Replay slices read the last stamped event at or before the seq. Runs from before the change have no stamps and keep today's "not stored per event".
- Bump `RULES_VERSION`.

**Item 13 comes first.** `nextMeters` must know that a `job.finished` is a twin, a clone or Mike's entrance. Add `kind`, `lane` and `role` to the data of `job.started` and `job.finished` in `convex/jobs.ts`. The UI reads the event and falls back to the lookup for old runs.

**What lands, per round.** To go into [WORKFLOW_MATRIX](WORKFLOW_MATRIX.md) and be agreed before code.

| Round | Stored event that is contact | Opponent's bar | Finish |
|---|---|---|---|
| 1 | `step.completed` wind-up with `hits: 1` | One large drop. `fault.tripped` and the retry move nothing, which is the lesson | K.O. at evidence |
| 2 | None | Does not move | Contained |
| 3 | None | Does not move | Cleared: "Tip secured" |
| 4 | None on Flurry. A wrong answer (`step.failed`, `correct: false`) lands on Mike | Does not move; spirit drops on a wrong answer | Cleared: "Read him" |
| 5 | None on Snooze. `windup.landed` lands on Mike | Does not move; spirit drops if the haymaker lands | Cleared: "Called off" |
| 6 | Each `job.finished` of kind `twin` (six) | A sixth each | K.O. |
| 7 | Each `job.started` of kind `jab` | A sixth each | K.O. |
| 8 | `job.finished` of kind `charge-release` | One drop, carrying the count | K.O. |
| 9 | Each `job.finished` of kind `clone` (four) | A quarter each | K.O. |
| 10 | `job.finished` of kind `entrance` with role `mike` (new: his punch arriving is the entrance finishing) | One drop | K.O. |
| 11 | `job.finished` of kind `combo-batch` | One drop: five punches, one hit | K.O. |
| 12 | None | Does not move. "Damage from the hug: zero" becomes visible | Hug |

On a K.O. finish the `observed` evidence event takes the bar to zero. Health resets to 100 at `round.begun`.

**Spirit.** Down on `windup.landed` and on a wrong answer in round 4; unchanged otherwise; the existing bonus at completion stays. A clean run keeps 100, which is true.

**Round 4 poses (item E).** Add `block` and `dodge` to `FighterPose`. A correct answer shows the pose the player chose, read from the stored choice. A wrong answer raises the existing Mike-hit cue.

**On the "done when" in WEAK_SPOTS.** "The bar falls with each stored hit in every round" cannot be met honestly: in five rounds nothing hits the opponent, and the receipt's best line depends on that being true in round 12. Replace it with: in rounds 1 and 6 to 11 the bar falls on each stored hit and reaches zero on the clearing event; in rounds 2, 3, 4, 5 and 12 it does not move and the finish label says how the round ended; the replay of the same run shows the same values at the same events. If the owner wants every bar to empty, the honest way is a real counter-punch step in rounds 3, 4 and 5 (one execution each), not a drawn one.

**Tests.** Unit tests over the per-round table with real event shapes; convex-test that a keyed mutation called twice changes health once; a replay-slice test that reads the stamps; `stageDirector` tests for the entrance impact and the round 4 poses.

### 4.7 Item 7: autoplay takes four and a half minutes

**Who is watching.** [PRODUCT_SPEC](PRODUCT_SPEC.md) says winners are picked live on a stream. The likely case is a judge opening the submitted URL and pressing a button, not the owner presenting. A query parameter only the owner knows does nothing for that judge.

**Fix.**

1. **Shorten the default.** After the copy diet in item 1 the always-visible corner is two lines. Set the autoplay countdown from what is on screen, the way `promptReadMs` does for prompts: a base plus a rate per character, between about 4 and 8 seconds. Estimate: twelve corners fall from 120 s to about 60 s and the run to about 3:20.
2. **Put the pace on screen.** A two-way control on the autoplay bar, "Relaxed" and "Brisk", remembered in `localStorage`. Brisk is a 3-second countdown. It only changes when the client sends the bell, so it stays honest. `?pace=brisk` can set the same value for a shared link.
3. **Two scripts in DEMO_SCRIPT.** "They drive" (what a judge sees by 0:30, 1:00 and 2:00 if they press *Watch it throw itself*, and what they see if they open the featured replay and skip to the end) and "I drive" (the hand-played version WEAK_SPOTS describes). Time both in one rehearsal.
4. **Correct the docs.** PRODUCT_SPEC says autoplay takes about 90 seconds and DEMO_SCRIPT plans a two-minute demo. Neither has been true since the bell.

**Done when.** As WEAK_SPOTS says, plus the measured default and brisk times are recorded and the two documents agree with them.

### 4.8 Item 8: screens never checked in a browser

Use the harness from item 1. Add fixtures for abandoned (idle and outage), connection lost, input rejected, capacity and rate limit, and render each at 1280 and 375. The title's capacity and rate states still get one stubbed-response test each (`page.route` on `/api/punch`), since that path is the real code. The abandoned screen then needs no token from the dev deployment and can run in CI. Review the ten screenshots and commit them to `docs/screenshots/`.

### 4.9 Item 9: the hero loop and title screen

Accepted as written. Record with Playwright's `recordVideo` at 1280×720 and 375×812 so the recording is repeatable, and watch both at normal speed before and after the redraws. The four drawing fixes belong to the art track (section 5).

### 4.10 Item 10: sprites and the arena

Accepted. Build the validator rule (no opaque pixel in the outer row or column) first, so the four offenders are found by the pipeline and stay fixed. Skip the two extra arenas.

### 4.11 Item 11: the taunt under reduced motion

The reduced-motion block in `fight.css` sets `animation: none !important` on `.stage__taunt`, which removes the delay that hides it. Hiding after four seconds is a timer, not motion. In that block, give the taunt back only `bubble-leave 1ms steps(1) 4s forwards`. No state, no JavaScript timer, and the harness can assert it with `emulateMedia({ reducedMotion: 'reduce' })`.

> **As built.** The taunt stays one second for every 12 characters, four seconds at least, and stays while a prompt it opened under is still waiting for the player. Before this plan it never left under reduced motion, so a fixed four seconds would have taken reading time away.

### 4.12 Item 12: Mike's look

WEAK_SPOTS leaves this as "owner to look and decide" at P2. Recommendation: do it, at P1. The risk is not one drawing; it is the stack: a rookie named Mike, seen from behind, with an elderly trainer, against a roster of gimmick opponents. Each is fine alone; together they point at one well-known boxing game, and the entry will be shown on a company's stream. The mechanics, characters and art are the project's own, so the fix is small: change Mike's silhouette and colour (hair, trunks, glove shape, the scarf already helps), and check Coach Orch against the same question. The camera can stay. Art track.

### 4.13 Item 14: the score named `recipient-loved-it`

Rename it in `12-santa.ts` and `src/inngest/config.ts` to a name that does not give the ending away, and do it in the first backend deploy of this plan. Old scores stay under the old name in Inngest Cloud, so the sooner the better. Not a UI-only rename, as WEAK_SPOTS says.

## 5. Order of work

Dates assume submission on December 22 and judging on December 29. Each package is one branch and one pull request.

| # | Package | Items | Needs the owner | Deploys |
|---|---|---|---|---|
| 1 | Framing table and meter table as documents | 2, 6 (tables only) | Yes: approve both | None |
| 2 | Fixture harness, action bar, layout spec | 1, 8, 11 | No | UI |
| 3 | Backend correctness and cost | A, B, 3 (cost cuts, cap in Convex), 4, 13, 14 | S11 spike result | Convex, Inngest, UI |
| 4 | Deploy check | 5 | Secrets for the dispatch job | CI only |
| 5 | Measure and set the cap | 3, D | Yes: dashboard | Cap value only |
| 6 | Copy rewrite | 2 | After package 1 is approved | Convex, Inngest, UI |
| 7 | Meters and finishes | 6, C, E | After package 1 is approved | Convex, UI |
| 8 | Pace and demo script | 7 | Rehearsal | UI |
| 9 | Art track | 9, 10, 12 | Item 12 look | Assets |

Packages 2, 3 and 4 touch different files and can run in parallel from today. Package 1 is the only thing that should reach the owner first, because 6 and 7 wait on it. Package 3 goes to production before package 5, so the cost that is measured is the cost that ships. Packages 6 and 7 both change `Stage.tsx` and the round table (`finish`); land 6 first.

Suggested dates: packages 1 to 4 by December 14; 5 on December 15; 6 and 7 by December 18; 8 and the rehearsal on December 19; art through December 20; December 21 and 22 for the release gate in [TEST_PLAN](TEST_PLAN.md) and submission; production frozen from December 27.

## 6. Production budget for this plan

Every production campaign is counted. Estimates at about 121 executions each after the cost cuts.

> **Corrected 2026-12-11.** A count of the code puts a clean campaign at 179 to 193 executions after the cuts, not 121 (see WORKFLOW_MATRIX, Execution budget). Seven campaigns are then roughly 1,250 to 1,350 executions, about 2.7% of a month. The owner approved the seven campaigns at this higher count on 2026-12-11.

| Use | Campaigns | Why |
|---|---|---|
| Cost measurement (item 3) | 1 | Also the first of item 4's two round 7 observations |
| Second round 7 observation, on a phone | 1 | Doubles as the manual phone play in the release gate |
| Two at once (item D) | 2 | Contention check |
| After packages 6 and 7 | 1 | The new meters and copy on Cloud |
| Rehearsal (item 7) | 2 | One hand-played, one autoplay |
| **Total** | **7** | About 850 executions, under 2% of a month |

WEAK_SPOTS allowed "at most two campaigns against production" for one session; this is the budget for the whole plan and needs the owner's agreement.

## 7. Gates

Before each merge: `pnpm check`, the build with the placeholder Convex URL, `pnpm e2e` locally including the layout spec, and a watched recording of any screen that changed, at 1440×760 and 375×667.

Before submission: the release gate in TEST_PLAN, with two changes. "The capacity screen works when the cap is set to zero" becomes testable (item B). Add: two production receipts in a row at 12 of 12, one of them from a phone.
