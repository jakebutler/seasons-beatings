# What is still weak, and what to do about it

Written 2026-12-10, after M3 round two shipped to production (merge `13110d1`). This is the starting brief for the next session. Each item says what is weak, the evidence, why it matters for the judging on December 29, a recommended fix, and how to know the fix worked. Items are in priority order within each tier.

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

### 1. The daily cap is not set from a measured cost

**What is weak.** `DAILY_CAMPAIGN_CAP` is 40 in Vercel production. The bell added about 24 executions to each campaign, so a campaign is estimated at about 145. Forty campaigns a day is about 5,800 executions, which would use the month's 50,000 in under nine days. The per-campaign figure is an estimate from step counts ([WORKFLOW_MATRIX](WORKFLOW_MATRIX.md), "Execution budget"); billed executions have never been measured.

**Why it matters.** If the quota runs out, Inngest pauses execution and the game stops working, possibly on the day of the stream.

**Fix.**
1. Read the Inngest Cloud usage page, run exactly one campaign on production, read it again. Record the difference in DECISIONS.
2. Set the cap from `(quota left − reserve for the stream day) / days until Dec 29 / executions per campaign`. Keep a reserve of at least 3,000 executions (about 20 campaigns) for Dec 29.
3. On the morning of the stream, raise the cap if the quota allows ([IMPLEMENTATION_PLAN](IMPLEMENTATION_PLAN.md) step 6 already says so).
4. Decide with the owner whether to prepare the agreed fallback: a fresh Inngest account, its keys set in Vercel, ready to swap.

**Done when.** DECISIONS records the measured executions per campaign, the quota left, and the cap chosen from them.

**Needs.** The owner (Inngest dashboard and Vercel env). A Vercel token is not stored on this machine.

### 2. Round 7 can come back `missing`

**What is weak.** Turbo Dasher's evidence needs the throttled jab starts to be spread out (`startsSpread` in `src/domain/evidence.ts`). In one local e2e run the Dev Server, under load, started three jabs 250 ms and 430 ms apart after a two-second stall. The evidence honestly said the throttle was not observed, and the round shows as unproven on the receipt. Four later local runs were clean, and production measured gaps of 1.2 to 1.6 s in M1.

**Why it matters.** A 12-of-12 receipt is the payoff. An 11-of-12 on stream would need explaining.

**Fix.**
1. Watch round 7 in two or three production campaigns (the verification runs for item 1 can double as these). Record the gaps.
2. Read `startsAreSpread` in `src/inngest/rounds/07-dasher.ts` and check its threshold against what Inngest's throttle actually guarantees. Throttle smooths starts over the period but can release a backlog together after a stall; if the documented behaviour allows that, the evidence check should measure "no more than N starts in any one period" rather than "every gap is large". That is a more faithful test of throttle, not a looser one.
3. Whatever changes, add a unit test with the stalled-burst timings from the failed run (250 ms, 430 ms after a 2 s gap) so the decision is pinned.

**Done when.** The evidence rule matches Inngest's documented throttle semantics, it has a test for the burst case, and two production runs show round 7 observed.

### 3. Production has no automated check after a deploy

**What is weak.** Vercel builds `main` and deploys Convex in the same build, but the Inngest sync (`PUT /api/inngest`) is manual, and nothing runs a campaign afterwards. Preview deployments fail (no Convex deploy key), so there is no place to try a change before it is live. `pnpm e2e` is not in CI.

**Why it matters.** A deploy that forgets the sync leaves Inngest calling stale function definitions. The bell, for example, needs both halves.

**Fix.**
1. Add a GitHub Action on `deployment_status` (production, success) that calls `PUT https://seasons-beatings-eta.vercel.app/api/inngest` and fails loudly if it does not return 200. No secret is needed for the sync itself.
2. Do **not** run a campaign from CI on every deploy: it costs about 145 executions each time. Keep campaign checks manual and counted.
3. Optional, owner's call: give previews their own Convex preview deploy key so pull requests get a working preview. Previews would share the Inngest environment unless a branch environment is set up, so keep the cap low there.

**Done when.** A push to `main` syncs Inngest without anyone remembering to.

---

## P1

### 4. The health bar is campaign progress, not damage

**What is weak.** Opponent health is `round(100 − (round − 1) × 100 / 12)`, computed in `convex/campaigns.ts` from the round number. It does not move when a punch lands. Round two made it drop to 0 and read "down" once a round's evidence is stored, but during the round it sits still. Rounds 2, 3, 4, 5, 10 and 12 have no "punch landed" event at all, so they show no impact animation. No feed event stores spirit or health, so replay says "not stored per event".

**Why it matters.** It is the first thing a player looks at in a fighting game, and right now it is decoration.

**Fix (backend, then UI).**
1. Decide per round what really "lands" in that round's workflow. Most rounds already have a natural event: a step that succeeds after retries, a child run that returns, a cancelled wind-up, a batch that aggregates. Write the table into WORKFLOW_MATRIX first.
2. Have the step that records that event also write the opponent's health after it, in the same idempotent Convex mutation (`health` and `spirit` in the event's `data`). Health becomes a stored fact, so live and replay show the same value.
3. In the UI, drive the bar and the impact cue from those events. Remove the round-number formula.
4. Cost: no new steps if the value rides on mutations that already run. Check that.

**Done when.** In a recorded run the bar falls with each stored hit in every round, reaches 0 on the clearing event, and the replay of that run shows the same values at the same moments. Unit tests cover the per-round mapping; a convex-test covers idempotency on retry.

### 5. A hands-off autoplay run takes about four and a half minutes

**What is weak.** Measured 264 s in a local recording; two minutes of that are the twelve 10-second corner countdowns. On a live stream a judge will be watching the presenter's screen, not playing.

**Why it matters.** Attention on stream. Four and a half minutes is long for one segment; too fast was the original complaint, so the answer is control, not speed.

**Fix.**
1. Write the stream plan in [DEMO_SCRIPT](DEMO_SCRIPT.md): play rounds 1 to 3 by hand while explaining them, ring "Ring now" through the corners you do not need, linger on rounds 5, 7 and 12, and open the receipt.
2. Add a presenter option, for example `?pace=stream`, that shortens the autoplay countdown to 5 s and keeps every reading beat. It only changes when the client sends the bell, so it stays honest.
3. Rehearse once against production and time it.

**Done when.** DEMO_SCRIPT has a timed run-through that fits the slot, rehearsed once.

### 6. Auto-scroll can move someone who is reading something else

**What is weak.** The corner scrolls itself into view when it opens, and `useRingInView` scrolls the ring back when the round starts. On a phone, someone reading the runtime drawer at that moment is moved away from it.

**Fix.** Only auto-scroll when the user has not scrolled in the last few seconds, or when the corner or ring was on screen just before. If neither applies, show a small sticky "The bell is waiting ↓" / "Round N started ↑" chip that scrolls on tap. Respect reduced motion as now.

**Done when.** A recording at 375×812 that scrolls into the runtime drawer mid-round is not moved, and sees the chip instead.

### 7. Screens never checked in a browser

**What is weak.** Abandoned, connection lost, input rejected, capacity (429) and rate limit screens have code and copy but were never opened and looked at after the restyle.

**Fix.** Add a Playwright spec that drives each state with no campaign cost: stub the API response (429 `capacity`, 429 rate limit, 400 rejected input), take the Convex connection offline, and open a known abandoned token from the dev deployment. Screenshot each at 1280 and 375 and review them.

**Done when.** `docs/screenshots/` has the five screens at both widths and each was looked at.

### 8. The hero loop and the title screen were reviewed as frames, not watched

**What is weak.** The hero exchange was reviewed as frame strips, not played as video. Known drawing issues: Mike's `dodge` reads as a crouch; the lean in Frank's and Cassidy's `attack` is subtle; King Queue's `decree` crown touches the top of its cell; at 375 px the dossier's prev/next names truncate and the Demo chip is small. Not every 375 px title screenshot was opened.

**Fix.** Record the landing page for one full loop at 1280×720 and 375×812 and watch it at normal speed (see the memory note on verifying visual work by video). Then: redraw `dodge` as a sidestep with the head off the centre line; push the `attack` lean by 2 to 3 logical pixels; move the crown down one row or crop; on phones show only arrows with the names as `aria-label`; raise the Demo chip to the body size.

**Done when.** A full-speed recording at both sizes has been watched and the four drawing issues are fixed in `art/src/`, regenerated with `pnpm art`.

---

## P2

### 9. Weakest sprites and the arena

- Cole is dark against the arena. Lift his key tone one step or add a stronger rim.
- Carl's defeated pose turns to noise where the ghost outlines overlap. Draw fewer ghosts, offset further.
- The Kraken's defeated pose is a flat shape. Give it one readable tentacle silhouette.
- Four sprites touch the cell edge. Add a validator rule in the art pipeline (no opaque pixel in the outer row or column) so it is caught automatically, then fix the four.
- Arena: the key lamp is small, the garland reads as scattered pixels, the window tracery looks like cracks. Fewer, larger garland bulbs; straight tracery bars; a larger lamp.
- The two extra arenas (Winter Circuit, Workshop) were never drawn. Skip unless everything above is done: one good arena beats three thin ones.

### 10. Reduced motion keeps the taunt bubble up for the whole round

With `prefers-reduced-motion`, the bubble's timing animation is off, so it never leaves. Time it out in JavaScript (a state flag cleared after the same duration) instead of relying on the CSS animation.

### 11. Mike's look is the closest the set comes to an existing game

A boxer seen from behind in gloves follows ART_DIRECTION, and his design is his own, but the camera angle is the familiar one from a classic boxing game. Owner to look and decide. If it needs moving away, the cheapest change is colour and silhouette (hair, trunks, glove shape), not the camera.

### 12. Job events carry no job kind

`job.started` and `job.finished` have a job id but not its kind, so the UI looks the kind up in `view.jobs`. Replay therefore depends on the job list as well as the feed. Add `kind` to the event data in the mutation that writes them; the UI can then read it from the event and fall back to the lookup for old runs.

### 13. S.A.N.T.A.'s dossier shows a score named `recipient-loved-it`

It is his real config, so it is shown. A sharp-eyed viewer can guess the ending from it. Options: leave it (honest), or rename the score in the function itself to something that does not give the ending away, and re-run. Owner's call; do not hide or rename it only in the UI.

---

## Production state after this deploy

Recorded at the time of writing; update it as items above are done.

| Item | State |
|---|---|
| `main` | `13110d1` (Merge M3) |
| Convex production | `dynamic-dove-684`, deployed by the Vercel build |
| Inngest Cloud | Synced with `PUT /api/inngest` after the deploy |
| `DAILY_CAMPAIGN_CAP` | 40, unchanged (item 1) |
| Production check | One autoplay campaign (`pnpm e2e`, the 12-of-12 test only) passed in 2.5 min with all twelve rounds observed and the bell rung between rounds. 1 of the 2 allowed deployed campaigns used |

## Kickoff prompt for the next session

> Read `docs/WEAK_SPOTS.md` and `AGENTS.md`. Work on a new branch. Start with P0 items 2 and 3, which need no owner input. For item 1, prepare the measurement steps and stop for the owner. Then take P1 items in order. For every item, record the decision in `docs/DECISIONS.md`, add unit tests for new logic, and run `pnpm check`, the build with `NEXT_PUBLIC_CONVEX_URL=https://placeholder.convex.cloud`, and `pnpm e2e` locally before handing back. At most two campaigns against production, counted. Use pnpm, never npm.
