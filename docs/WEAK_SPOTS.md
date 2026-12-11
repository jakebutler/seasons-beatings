# What is still weak, and what to do about it

Written 2026-12-10, after M3 round two shipped to production (merge `13110d1`). Items 1 and 2 were added the same evening from the owner's review of the live site. This is the starting brief for the next session. Each item says what is weak, the evidence, why it matters for the judging on December 29, a recommended fix, and how to know the fix worked. Items are in priority order within each tier.

The rules in [AGENTS.md](../AGENTS.md) still hold. Two of them shape most fixes below:

- **Nothing simulated.** Any new meter, animation or number must come from an event Convex has stored. Several items below are weak *because* the honest data does not exist yet; the fix is to store it, not to draw it anyway.
- **Budget.** Production runs on Inngest's free plan (50,000 executions a month). Anything that adds steps adds cost; say how much.

## Tiers

| Tier | Meaning |
|---|---|
| P0 | Could embarrass the entry on stream or burn the quota before judging. Do first |
| P1 | A judge will notice. Worth a session each |
| P2 | Polish. Do if time remains before Dec 22 |

---

## P0

### 1. The primary action falls below the fold on a laptop

**What is weak.** The owner's screenshot on a 13-inch laptop, taken in the corner after round 1, shows the HUD, the arena, then the corner's two columns of prose. "Ring the bell" and the countdown are at the bottom of the corner, out of sight. The corner's body copy is large (Jersey 20 at about 22 px) and runs to four or five paragraphs a column. Round two moved the controls under the ring and made the corner scroll itself into view; that is not enough, and the auto-scroll moves people who are reading the runtime panel (this was a separate item; it is folded in here). The same risk applies inside a round on a short window: the prompt, mash and alarm controls sit under the ring, and the alarm gives six seconds.

**Why it matters.** The bell exists so the player sets the pace. If the button is hidden, the countdown rings it for them and the feature reads as autoplay. On stream, the presenter would be scrolling to find a button.

**Target viewports.** Call a 13-inch laptop **1280×720** and **1440×760** CSS px of page (a MacBook Air's default scaled resolution minus browser chrome and dock), plus **1024×600** for a window that is not maximised and **375×667** for a phone.

**Recommendation (UX and IA).**
1. **One rule:** the next thing the player can do is always visible without scrolling, in the same place every time: an action bar directly under the arena, with nothing between them. Between rounds it holds one line, `Next: round 2 · Cole Hardstop · Fail fast`, then **Ring the bell**, the countdown and **Hold here**. During a round it holds the prompt buttons, the mash control, the alarm or the watch line. Show the keyboard hint on the button (Space already rings).
2. **The corner becomes reading below the bar, in priority order.** Always shown: a one-line verdict (`Round 1 · Durable steps ✓ observed`) and the lesson's takeaway. Behind a "Read the corner" disclosure: "What this run did", the next opponent's definition and API. Open it by default only when it fits above the fold with the bar, and remember the player's choice.
3. **Try the arena as the corner first.** Between rounds the arena is idle (the opponent is down) and is about 280 px of screen showing only the K.O. A scorecard card overlaid on the arena puts the lesson on top of the fight it explains, and leaves the bar right below. This is the stronger layout if it reads at 375 px; fall back to step 2 if not.
4. **Choose sprite scale by height as well as width.** Scale is 2× below 640 px wide and 3× above. Add: 2× when the viewport is shorter than about 820 px. The arena goes from 384 to 256 px tall and stays at an integer scale.
5. **Replace auto-scroll with a docked bar.** If the action bar is off screen (IntersectionObserver) while an action is pending, dock a compact copy of it to the bottom of the viewport. Remove the corner's `scrollIntoView` and `useRingInView`; never move the page under the reader.
6. **Shorter corner copy.** Body text about 16 to 18 px, at most two short paragraphs a column.

**Done when.** A Playwright layout spec opens each state (corner, prompt, mash window, alarm, receipt) at the four viewports and asserts the primary control's bounding box is inside the viewport with no scrolling. Screenshots of each are reviewed, and one full-speed recording at 1440×760 is watched.

### 2. The opponents do not follow one story

**What is weak.** The owner's note: not every opponent's "Weakness" is a weakness. Some are strengths Mike has to work around ("Cannot be hit twice by the same punch"); some are rules that work against the player (Cole Hardstop). Reviewing the copy in `src/ui/lessons.ts` (`tape.weakness`, shown in the dossier as "Weakness"):

| Round | Opponent | "Weakness" today | What it really is |
|---|---|---|---|
| 1 | Frank N. Checkpoint | Cannot be hit twice by the same punch | A rule (exactly once), not an opening |
| 2 | Cole Hardstop | One illegal move and the Ref ends it on the spot | A rule against the player. And Coach tells Mike to foul on purpose, which makes no sense as a story |
| 3 | Don Delegato | Does nothing himself | A trait; Mike does not exploit it |
| 4 | Flurry the Listener | Will wait for the right answer, and only the right answer | A description of the primitive, not of him |
| 5 | Snooze Bruise | A loud alarm clock | A real weakness. Works |
| 6 | Mutex Twins | Each head can only do one thing at a time | The concurrency rule; unclear whether it helps Mike |
| 7 | Turbo Dasher | Can only take one jab a second, however fast you throw | The throttle is on **Mike's** jabs, so this is a limit on the player presented as the opponent's flaw |
| 8 | Mash Kraken | Only reacts once you stop | Debounce behaviour; borderline |
| 9 | Copycat Carl | Every copy has to be beaten separately, and can be | Threat and opening mixed in one line |
| 10 | King Queue | Anyone with a higher priority | Works |
| 11 | Batch Cassidy | Fill the order form and he has to take the lot | Works |
| 12 | S.A.N.T.A. | Classified | Deliberate (no spoiler) |

**My read of the cause.** The copy switches between three framings: the opponent *is* the primitive (Frank, Don, Flurry), the opponent is a rule that limits you (Cole, Dasher, the Twins), or the opponent has an opening that the primitive exploits (Snooze, King Queue, Cassidy). The code already supports a single framing: in almost every round the primitive is applied to **Mike's own work**. His punch is the durable step, his illegal move is the non-retriable failure, his jabs are throttled, his charges are debounced, his punch fans out to the clones, and his entrance gets priority.

**Recommendation: one rule for all twelve.** Each baddie is a way production goes wrong over the holidays (double charges, flaky vendors, rate limits, event storms, queues), and each primitive is the technique Mike learns to get around it. The opponent is the hazard; the primitive is never the opponent's power, always Mike's answer. Replace "Weakness" with two fields: **His edge** (what makes him dangerous, in story terms, with the engineering problem in plain words) and **Your answer** (the technique, named by its API). Add **The catch** where the technique costs the player something they will feel (throttle, debounce, batching).

A first draft to rewrite with the owner:

| Round | His edge (the hazard) | Your answer |
|---|---|---|
| 1 Frank | His patched-up parts break your follow-through, and a punch thrown twice counts twice (a job that crashes halfway and repeats work on retry) | Durable steps: the wind-up is saved, only the follow-through is retried, the hit lands once |
| 2 Cole | No second chances: one foul and you are out, however often you try again (an error no retry can fix) | NonRetriableError and onFailure: recognise a lost cause, stop at once, let the cleanup run, keep the tournament going |
| 3 Don | Never answers himself; his people take three tries to get back to you (a flaky dependency) | `step.invoke`: send the question to your corner, which spends its own retries; you ask once and get one clean answer |
| 4 Flurry | Telegraphs, then waits you out; whoever blinks first loses (waiting on a person by polling) | `waitForEvent`: the workflow pauses at no cost, and only the right answer wakes it |
| 5 Snooze | A six-second haymaker, already scheduled | `sleep` and `cancelOn`: call off work that is scheduled but has not happened. Keep as is |
| 6 Twins | Hit a head while it is busy and your punches collide (overlapping writes) | A concurrency key: one punch at a time per head, both heads at once |
| 7 Dasher | Only takes one hit a second, so mashing at him wastes punches (a rate-limited API) | Throttle: every tap is accepted and lined up, then thrown at the pace he can take. The catch: you cannot make it faster |
| 8 Kraken | Every poke makes her start over (a storm of events about one thing) | Debounce: go quiet and one release fires with your last count |
| 9 Carl | Hit one and three more march in, and one miss means starting the whole lot again (one big job where a single failure redoes everything) | Fan-out: one punch per clone, each with its own retries |
| 10 King Queue | Three courtiers queued ahead of you, a blocker in the ring (urgent work stuck behind background work) | Priority: the express entrance jumps the queue, but never shoves out whoever is already in |
| 11 Cassidy | Turns away anything that is not a five-pack (a service that charges per call) | Batching: five punches arrive as one order, one run, one write |
| 12 S.A.N.T.A. | Has scored every child on Earth; there is no single right move against him | Classified until the round |

**Two story fixes to settle with the owner.**
- **Round 2.** Mike should not foul on purpose. Cole baits the foul, or the Ref rules the move illegal because it is already on Cole's "Permanent Record". The mechanism stays the same: the naughty-list check throws `NonRetriableError`. Make this the one round Mike does not win: label it **Contained** rather than K.O. or Cleared, because the lesson is that losing quickly and cleanly is the skill. That needs a small change to the stage label logic and its tests.
- **Rounds you only watch.** Rounds 1, 3, 6 and 9 say "Nothing to press". Under "you use the technique", each could start with one real input: throw the punch, send the question to the corner, go, split the punch. Only do this if the input is a real event through `/api/input` that the workflow waits for (about two executions each). The bell already gives a press before every round, so this is optional; owner's call.

**Honesty check.** Edges are story; the evidence stays the stored facts. Do not draw anything that does not happen. For example, do not show Dasher bouncing punches: the throttle queues them, it never rejects one. Where an edge describes what *would* happen without the technique (the Twins' collision), the copy must say "would".

**Keep it consistent everywhere.** Change the framing in every place it appears: `tape` and `yourMove` in `src/ui/lessons.ts`, the dossier (`DossierDialog.tsx`, `src/ui/dossier.ts`), the corner's "teaches" line, the round header, the taunts and Coach lines in `src/ui/lines.ts`, `docs/CHARACTER_ROSTER.md` and the pitch in `docs/PRODUCT_SPEC.md` and `docs/DEMO_SCRIPT.md`.

**Done when.** `docs/CHARACTER_ROSTER.md` has the framing table (opponent, holiday scheme, edge, answer, catch, what the player presses, what the evidence proves), agreed with the owner. `tape.weakness` is replaced by `edge` and `answer`, and the dossier and corner show them. The no-spoiler tests still pass, and a new test checks that every round has a non-empty edge and answer and that the answer names the round's API.

### 3. The daily cap is not set from a measured cost

**What is weak.** `DAILY_CAMPAIGN_CAP` is 40 in Vercel production. The bell added about 24 executions to each campaign, so a campaign is estimated at about 145. Forty campaigns a day is about 5,800 executions, which would use the month's 50,000 in under nine days. The per-campaign figure is an estimate from step counts ([WORKFLOW_MATRIX](WORKFLOW_MATRIX.md), "Execution budget"); billed executions have never been measured.

**Why it matters.** If the quota runs out, Inngest pauses execution and the game stops working, possibly on the day of the stream.

**Fix.**
1. Read the Inngest Cloud usage page, run exactly one campaign on production, read it again. Record the difference in DECISIONS.
2. Set the cap from `(quota left − reserve for the stream day) / days until Dec 29 / executions per campaign`. Keep a reserve of at least 3,000 executions (about 20 campaigns) for Dec 29.
3. On the morning of the stream, raise the cap if the quota allows ([IMPLEMENTATION_PLAN](IMPLEMENTATION_PLAN.md) step 6 already says so).
4. Decide with the owner whether to prepare the agreed fallback: a fresh Inngest account, its keys set in Vercel, ready to swap.

**Done when.** DECISIONS records the measured executions per campaign, the quota left, and the cap chosen from them.

**Needs.** The owner (Inngest dashboard and Vercel env). A Vercel token is not stored on this machine.

### 4. Round 7 can come back `missing`

**What is weak.** Turbo Dasher's evidence needs the throttled jab starts to be spread out (`startsSpread` in `src/domain/evidence.ts`). In one local e2e run the Dev Server, under load, started three jabs 250 ms and 430 ms apart after a two-second stall. The evidence honestly said the throttle was not observed, and the round shows as unproven on the receipt. Four later local runs were clean, and production measured gaps of 1.2 to 1.6 s in M1.

**Why it matters.** A 12-of-12 receipt is the payoff. An 11-of-12 on stream would need explaining.

**Fix.**
1. Watch round 7 in two or three production campaigns (the verification runs for item 3 can double as these). Record the gaps.
2. Read `startsAreSpread` in `src/inngest/rounds/07-dasher.ts` and check its threshold against what Inngest's throttle actually guarantees. Throttle smooths starts over the period but can release a backlog together after a stall; if the documented behaviour allows that, the evidence check should measure "no more than N starts in any one period" rather than "every gap is large". That is a more faithful test of throttle, not a looser one.
3. Whatever changes, add a unit test with the stalled-burst timings from the failed run (250 ms, 430 ms after a 2 s gap) so the decision is pinned.

**Done when.** The evidence rule matches Inngest's documented throttle semantics, it has a test for the burst case, and two production runs show round 7 observed.

### 5. Production has no automated check after a deploy

**What is weak.** Vercel builds `main` and deploys Convex in the same build, but the Inngest sync (`PUT /api/inngest`) is manual, and nothing runs a campaign afterwards. Preview deployments fail (no Convex deploy key), so there is no place to try a change before it is live. `pnpm e2e` is not in CI.

**Why it matters.** A deploy that forgets the sync leaves Inngest calling stale function definitions. The bell, for example, needs both halves.

**Fix.**
1. Add a GitHub Action on `deployment_status` (production, success) that calls `PUT https://seasons-beatings-eta.vercel.app/api/inngest` and fails loudly if it does not return 200. No secret is needed for the sync itself.
2. Do **not** run a campaign from CI on every deploy: it costs about 145 executions each time. Keep campaign checks manual and counted.
3. Optional, owner's call: give previews their own Convex preview deploy key so pull requests get a working preview. Previews would share the Inngest environment unless a branch environment is set up, so keep the cap low there.

**Done when.** A push to `main` syncs Inngest without anyone remembering to.

---

## P1

### 6. The health bar is campaign progress, not damage

**What is weak.** Opponent health is `round(100 − (round − 1) × 100 / 12)`, computed in `convex/campaigns.ts` from the round number. It does not move when a punch lands. Round two made it drop to 0 and read "down" once a round's evidence is stored, but during the round it sits still. Rounds 2, 3, 4, 5, 10 and 12 have no "punch landed" event at all, so they show no impact animation. No feed event stores spirit or health, so replay says "not stored per event".

**Why it matters.** It is the first thing a player looks at in a fighting game, and right now it is decoration.

**Fix (backend, then UI).**
1. Decide per round what really "lands" in that round's workflow. Most rounds already have a natural event: a step that succeeds after retries, a child run that returns, a cancelled wind-up, a batch that aggregates. Write the table into WORKFLOW_MATRIX first.
2. Have the step that records that event also write the opponent's health after it, in the same idempotent Convex mutation (`health` and `spirit` in the event's `data`). Health becomes a stored fact, so live and replay show the same value.
3. In the UI, drive the bar and the impact cue from those events. Remove the round-number formula.
4. Cost: no new steps if the value rides on mutations that already run. Check that.

**Done when.** In a recorded run the bar falls with each stored hit in every round, reaches 0 on the clearing event, and the replay of that run shows the same values at the same moments. Unit tests cover the per-round mapping; a convex-test covers idempotency on retry.

### 7. A hands-off autoplay run takes about four and a half minutes

**What is weak.** Measured 264 s in a local recording; two minutes of that are the twelve 10-second corner countdowns. On a live stream a judge will be watching the presenter's screen, not playing.

**Why it matters.** Attention on stream. Four and a half minutes is long for one segment; too fast was the original complaint, so the answer is control, not speed.

**Fix.**
1. Write the stream plan in [DEMO_SCRIPT](DEMO_SCRIPT.md): play rounds 1 to 3 by hand while explaining them, ring "Ring now" through the corners you do not need, linger on rounds 5, 7 and 12, and open the receipt.
2. Add a presenter option, for example `?pace=stream`, that shortens the autoplay countdown to 5 s and keeps every reading beat. It only changes when the client sends the bell, so it stays honest.
3. Rehearse once against production and time it.

**Done when.** DEMO_SCRIPT has a timed run-through that fits the slot, rehearsed once.

### 8. Screens never checked in a browser

**What is weak.** Abandoned, connection lost, input rejected, capacity (429) and rate limit screens have code and copy but were never opened and looked at after the restyle.

**Fix.** Add a Playwright spec that drives each state with no campaign cost: stub the API response (429 `capacity`, 429 rate limit, 400 rejected input), take the Convex connection offline, and open a known abandoned token from the dev deployment. Screenshot each at 1280 and 375 and review them.

**Done when.** `docs/screenshots/` has the five screens at both widths and each was looked at.

### 9. The hero loop and the title screen were reviewed as frames, not watched

**What is weak.** The hero exchange was reviewed as frame strips, not played as video. Known drawing issues: Mike's `dodge` reads as a crouch; the lean in Frank's and Cassidy's `attack` is subtle; King Queue's `decree` crown touches the top of its cell; at 375 px the dossier's prev/next names truncate and the Demo chip is small. Not every 375 px title screenshot was opened.

**Fix.** Record the landing page for one full loop at 1280×720 and 375×812 and watch it at normal speed (see the memory note on verifying visual work by video). Then: redraw `dodge` as a sidestep with the head off the centre line; push the `attack` lean by 2 to 3 logical pixels; move the crown down one row or crop; on phones show only arrows with the names as `aria-label`; raise the Demo chip to the body size.

**Done when.** A full-speed recording at both sizes has been watched and the four drawing issues are fixed in `art/src/`, regenerated with `pnpm art`.

---

## P2

### 10. Weakest sprites and the arena

- Cole is dark against the arena. Lift his key tone one step or add a stronger rim.
- Carl's defeated pose turns to noise where the ghost outlines overlap. Draw fewer ghosts, offset further.
- The Kraken's defeated pose is a flat shape. Give it one readable tentacle silhouette.
- Four sprites touch the cell edge. Add a validator rule in the art pipeline (no opaque pixel in the outer row or column) so it is caught automatically, then fix the four.
- Arena: the key lamp is small, the garland reads as scattered pixels, the window tracery looks like cracks. Fewer, larger garland bulbs; straight tracery bars; a larger lamp.
- The two extra arenas (Winter Circuit, Workshop) were never drawn. Skip unless everything above is done: one good arena beats three thin ones.

### 11. Reduced motion keeps the taunt bubble up for the whole round

With `prefers-reduced-motion`, the bubble's timing animation is off, so it never leaves. Time it out in JavaScript (a state flag cleared after the same duration) instead of relying on the CSS animation.

### 12. Mike's look is the closest the set comes to an existing game

A boxer seen from behind in gloves follows ART_DIRECTION, and his design is his own, but the camera angle is the familiar one from a classic boxing game. Owner to look and decide. If it needs moving away, the cheapest change is colour and silhouette (hair, trunks, glove shape), not the camera.

### 13. Job events carry no job kind

`job.started` and `job.finished` have a job id but not its kind, so the UI looks the kind up in `view.jobs`. Replay therefore depends on the job list as well as the feed. Add `kind` to the event data in the mutation that writes them; the UI can then read it from the event and fall back to the lookup for old runs.

### 14. S.A.N.T.A.'s dossier shows a score named `recipient-loved-it`

It is his real config, so it is shown. A sharp-eyed viewer can guess the ending from it. Options: leave it (honest), or rename the score in the function itself to something that does not give the ending away, and re-run. Owner's call; do not hide or rename it only in the UI.

---

## Production state after this deploy

Recorded at the time of writing; update it as items above are done.

| Item | State |
|---|---|
| `main` | `13110d1` (Merge M3) |
| Convex production | `dynamic-dove-684`, deployed by the Vercel build |
| Inngest Cloud | Synced with `PUT /api/inngest` after the deploy |
| `DAILY_CAMPAIGN_CAP` | 40, unchanged (item 3) |
| Production check | One autoplay campaign (`pnpm e2e`, the 12-of-12 test only) passed in 2.5 min with all twelve rounds observed and the bell rung between rounds. 1 of the 2 allowed deployed campaigns used |

## Kickoff prompt for the next session

> Read `docs/WEAK_SPOTS.md` and `AGENTS.md`. Work on a new branch. Start with P0 items 1 and 2: the laptop layout and the opponent framing. For item 2, draft the framing table in `docs/CHARACTER_ROSTER.md` and show it to me before rewriting the copy across the app. Then items 4 and 5, which need no owner input. For item 3, prepare the measurement steps and stop for me. Then take P1 items in order. Record each decision in `docs/DECISIONS.md`, add unit tests for new logic, and run `pnpm check`, the build with `NEXT_PUBLIC_CONVEX_URL=https://placeholder.convex.cloud`, and `pnpm e2e` locally before handing back. Watch a full-speed recording of any screen you change, at 1440×760 and 375×667. At most two campaigns against production, counted. Use pnpm, never npm.
