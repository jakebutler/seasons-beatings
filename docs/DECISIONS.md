# Decision log

Newest first. Each entry says what was decided, why, and what it replaced. Add spike answers and measurements here as they come in.

## 2026-12-23: The demo video shows the hug

The owner chose one full version of the demo video for the entry and for social, hug included. This replaces "Keep the hug out of public posts before the stream" in [DEMO_SCRIPT](DEMO_SCRIPT.md). The rule that nothing in the game before round 12 gives the ending away is unchanged.

## 2026-12-23: Lessons in the ring, and twelve arenas

The owner asked for a full playthrough, an audit against the lessons on the [event page](https://www.inngest.com/12-days-of-workflows), and the visuals taken from "an 8 to a 10". The audit played whole campaigns by autoplay and by hand on the local stack and read each round against that day's door and the course code at `636d9b5`. Rules version `m5-lessons`. Built on a branch; nothing is deployed until the owner merges.

### What the audit found in the workflow

| Round | What it showed before | What the lesson needs | Now |
|---|---|---|---|
| 3, Invoke | Two failures, which the parent's own three retries would also have survived. The invoke proved nothing | The flaky dependency must not spend the caller's retry budget | `CORNER_FAILURES` equals the parent's attempts (4), `coach-corner` has ten retries, and the answer comes on attempt 5. Evidence needs the corner to have used more attempts than the parent has, and one invoke |
| 5, Sleep and cancel | `step.sleep(6s)` | Day 5 is about a job scheduled for a date | `step.sleepUntil(landsAt)`; the time is in the event and the board counts down to it |
| 6, Concurrency keys | Three punches a head, sent alternately | "One customer sent 20 cards and now everyone else is waiting": a busy key must not block a quiet one | Five to the left head, then one to the right. Evidence needs the right head's punch to have started while the left still had punches queued |
| 10, Priority | Express and standard both cleared, and Mike was not last in line | Priority has to be what got him in early | Mike is created last. Standard waits behind the whole court and costs the attempt; the mercy attempt uses the express lane |
| 1, 3, 9 | A fault reported attempt 1 every time when a step had several scripted faults | The feed has to show the attempt that failed | `tripFault` stores the step's own execution count |

Rounds 2, 4, 7, 8, 11 and 12 already taught the right thing; only their wording changed.

### What the player sees

| Decision | Why | Replaced |
|---|---|---|
| A board bolted to the front of the ring draws each round's mechanic from stored events: attempts, lanes, queues, orders, and one number. `src/ui/ringBoard.ts` is a pure function of the view | The lesson was in prose beside the feed while the fight showed only punches | `RoundPresentation` and `QueueStrip`, a different panel for each round, below the controls |
| When a round clears the board says two things: what would have happened without the primitive, and what this run did (`src/ui/comparison.ts`) | The value of a primitive is the difference it makes. The first line always says "would"; the second is built from the stored evidence | A coach line |
| Each round opens with a card carrying that day's complaint, word for word from its door on the event page (`door` in `src/ui/lessons.ts`) | It ties each fight to the course | No introduction in the ring |
| The runtime panel and the dossier print the config as code with the lines that matter lit | The same values as before, imported from `src/inngest/config.ts`; easier to read than JSON | Raw JSON |
| The receipt gives each primitive its without/with pair, with facts and run IDs behind "Proof", under four totals counted from the stored events | A judge reads twelve short comparisons, then opens the one they doubt | Twelve rows of facts |
| Twelve arenas in two layers with a moving crowd, snow, embers and bubbles between and in front | One arena for twelve fights was the plainest thing on screen. Replaces the M3 decision that one arena was enough | One flat arena |
| Bigger impacts, confetti on a clear, a damage trail on the health bar, faces in the HUD, a 4× ring on large screens | | |
| The hug gets the largest word in the game, and hearts | It is the joke the whole fight sets up | A one-line caption |
| Drawings for the next round are held as image objects | `<link rel="preload">` for an image shown minutes later filled the console with warnings | `preload()` |
| The ring, the board and the action share one screen, without docking, at every size `e2e/layout.spec.ts` holds | The board is a new row between the ring and the button. The stage gives up rafters on short screens (122, 116 or 108 rows of 128; 112 on a phone), the phone HUD is one line shorter, and the phone's bell sits beside its caption | |
| A social card and icons, drawn by `scripts/social.ts` | A shared link showed no image and the tab showed the scaffold's icon | |
| The receipt waits for round 12's own evidence | It opened on "11 of 12 primitives observed" for a moment and then corrected itself | Showing it as soon as the hug was stored |

### Cost

Round 3 runs two more attempts than before, so the counted reference path goes from 193 to 195 operations and runs. No other round changed its count.

## 2026-12-11: Primetime deployed to production

The owner cleared the merge. Pull request #3 was merged to `main` as `79926fe` with CI green and no campaign in flight on production (the latest was 17 hours old). The Vercel preview build on the pull request failed, as it did on #1 and #2: previews have no Convex deploy key.

| What | Result |
|---|---|
| Vercel production build, which runs `convex deploy` | Passed. `/api/version` reports `79926fe` |
| Post-deploy check, its first real run | Passed: the production alias served the commit, Inngest re-synced, the endpoint refused an unsigned request with 401, and the title smoke test passed. The featured replay test was skipped because `FEATURED_REPLAY_TOKEN` is not set in the repository |
| Production campaign 1 of 7: hands-off autoplay, 1440×760, Relaxed, recorded and watched | Completed, rules `m4-primetime`, 12 of 12 observed, receipt at 3:28 |
| Production campaigns 2 and 3 of 7, started together: hands-off autoplay on Brisk at 1280×720 and at an emulated 375×667 | Both completed, 12 of 12 observed each, receipts at 2:50 and 3:10. Rounds 6 and 9 were observed in both, which was the evidence risk two fights at once carried |
| What two at once cost | One fight waited longer than the other: about 6 s in round 6, 6 s in round 7 and 9 s in round 10, 20 s in all. Nothing was lost |
| The bell | Inside the viewport in every sample of all three recordings (199, 107 and 114) |
| Meters and finishes on Cloud | As on the local stack: knockouts at 0 in rounds 1 and 6 to 11, full bars with "Contained" or "Cleared" in rounds 2 to 5 and 12 |

Not measured: the execution count per campaign. That needs the Inngest usage page, which only the owner can open; the daily cap should be set from it. Four of the seven approved production campaigns remain: a hand-played run on a real phone, the two rehearsals and one spare. The three runs above used the hourly limit of three starts for one address, which resets on the hour.

## 2026-12-11: Primetime plan accepted

The owner read [PRIMETIME_PLAN](PRIMETIME_PLAN.md) and accepted all six decisions it asked for. Work is on the `primetime` branch; nothing reaches `main` (and so production) without the owner's word.

| Decision | Detail | Replaces |
|---|---|---|
| The frame for all twelve opponents | The opponent is the hazard on the other side of the workflow; the primitive is always Mike's answer, never the opponent's power. Accepted with the corrections in PRIMETIME_PLAN 4.2 (taunts for rounds 1 and 10, round 2's prompt, round 3's fault text, rounds 7, 9 and 11, the pitch line) | "Each opponent is a workflow primitive wearing gloves" |
| Round 2 ends "Contained" | Mike does not beat Cole. The move is thrown out after one attempt, Cole stays standing and the fight goes on | "Cole had braced for three more and topples over" |
| Rounds with no punch keep a full bar | In rounds 2, 3, 4, 5 and 12 nothing lands on the opponent, so the health bar does not move and the finish label says how the round ended. No counter-punch steps are added | WEAK_SPOTS item 6 "the bar falls with each stored hit in every round" |
| Production budget for the plan | Seven counted campaigns, about 850 executions (PRIMETIME_PLAN section 6) | "At most two campaigns against production" per session |
| Mike's look | Change his silhouette and colour, and check Coach Orch against the same question; the camera stays. P1, art track | "Owner to look and decide", P2 |
| The round 12 score name | `recipient-loved-it` is renamed in the function itself, in the first backend deploy of the plan | Leaving it |
| The merge to `main` | The owner cleared it on 2026-12-11: "you are clear to merge to main when everything is green" | Stopping at the pull request |
| Who does the work | Implementation by Codex models (Sol 6.1, Astra 6.2, Terra 6.1, Luna 6), chosen by task; code review by Opus 5.5 | |
| One integration branch | Packages are built on their own branches and merged into `primetime` after review; one pull request to `main` | PRIMETIME_PLAN section 5, "one pull request per package" |

### The fight screen layout (items 1, 8, 11)

Built by Codex Astra 6.2 (`ba9ff97`, `fae4b7e`), reviewed by Opus 5.5 (no blockers, six fixes), fixes by a second Astra 6.2 run. Verified by the layout spec on static fixtures and a production build. Not yet watched in a live fight.

| Decision | Why | Replaced |
|---|---|---|
| One `ActionBar` directly under the ring holds every primary action: the bell, a prompt, a mash button, the alarm, the reaction at the end | The action had to be scrolled to, and the controls existed in two places | Controls in the corner panel and under the feed |
| The same bar docks to the bottom of the screen when a pending action scrolls out of view. It is one instance, not a copy | A second copy would have its own timers and focus | |
| Sprites are drawn at 3× only when the viewport is at least 640 px wide and 672 px tall, otherwise 2× | At 3× the ring and the action do not fit a 600 px tall laptop screen | Width only |
| The page scrolls on its own once: back to the ring when a round begins and the ring is out of view | Review finding: after ringing the bell from the docked bar the round began off screen. Nothing else scrolls the page except the player's "Back to the ring" | "Only the player's click scrolls the page" |
| The corner reading opens by default when it fits, and remembers the player's choice once they open or close it | | Always open |
| `/dev/states/[state]` renders the real fight, receipt and status screens from labelled static fixtures, in development only | Item 8: six status screens had never been looked at. Review finding: an `E2E_FIXTURES` variable could have published the route from a Vercel build, so the gate is `NODE_ENV === "development"` alone | Checking layouts by running campaigns |
| A pending action docks when any part of its bar is outside the viewport; "Back to the ring" shows only once the reader has scrolled past the bar | Review finding: only the bar's top edge was watched, so a bar cut off at the bottom never docked, and a bar below the fold on a landscape phone docked over the ring | Top edge only |
| The docked bar keeps its column's left edge and width | Review finding: it re-centred on the viewport and slid over the runtime panel at 1024 px and wider | Centred on the viewport |
| Under reduced motion a taunt stays one second per 12 characters, four seconds at least | Before the plan it never left under reduced motion; a flat four seconds would have cut reading time | PRIMETIME_PLAN 4.11, a flat four seconds |
| Fixture screens carry a fixed "Fixture, not a run" badge, a mark inside the ring, and run ids that keep the word `fixture` when shortened | A screenshot cropped below the old top label looked like a real run | One small label at the top |
| `pnpm e2e:layout` is its own Playwright config; the live `pnpm e2e` ignores the layout spec | Run against a dev server, the live run would have overwritten the committed screenshots | |

### Art (items 10 and 12)

Drawn by Fable 5.2 (`fa0f412`, `6d13135`, `277fc26`, `9e8e033`), code reviewed by Opus 5.5 (no blockers), review fixes in `bc73c7a`. Checked as stills only; nothing has been watched in motion.

| Decision | Why | Replaced |
|---|---|---|
| The build refuses a fighter pose or hug frame with a drawn pixel in the outermost row or column of its cell. Portraits may run off the bottom only. The arena and title art are not checked | A sprite that touches its cell edge is cut off when the stage slides or shakes. The rule caught six sprites, not the four WEAK_SPOTS item 10 lists: Cole `hit`, Snooze `hit`, Carl `clones`, King Queue `decree`, S.A.N.T.A. `hit` and the referee's portrait | Looking |
| A build that rejects a sprite writes no manifest | Review finding: it rewrote the manifest around the previous image with a default anchor, 5 px off | |
| Mike's look: blue Fair Isle bobble hat with a cream pom, cranberry scarf with two tails down his back, cream cable-knit jumper, cranberry mittens, Fair Isle trunks | Owner decision 5: from behind he read as a generic boxer. The hat is blue because a cranberry hat merged with the mittens at 2× | Bare back, brown hair, navy shorts |
| Coach Orch is now a snowy owl with a headset, a teal vest and the clipboard | The artist's call: the old portrait (flat cap, grey moustache) read as the other half of a famous pairing. The owner approved the owl on 2026-12-11 ("i like the snowy owl replacement") | An elderly human trainer |
| The arena's lamp moved to x = 128 | At its old position it was outside the part of the arena a fight shows. On phones narrower than about 360 px it still loses its left few pixels | |
| Not done: an edge check on scaled (non pixel-perfect) sources | Scaling fills the cell width, so the check would refuse every such source. Every current sprite is pixel-perfect | |

### Autoplay pace (item 7)

Built by Codex Astra 6.2 (`5e74cfc`), reviewed by Opus 5.5 (no blockers, three fixes in `43d97be`).

| Decision | Why | Replaced |
|---|---|---|
| Relaxed, the default, waits at each corner for 2.6 s plus 35 ms per character of the coach's line, clamped to 4 to 8 s. Brisk waits 3 s | The wait follows what there is to read, as prompts already do | A flat 10 s at every corner |
| The pace is a two-way control on the bell, on screen whenever autoplay is counting down, and remembered in `localStorage` | The likely viewer is a judge with nobody presenting; a hidden parameter does nothing for them | |
| `?pace=brisk` on a shared link is carried in the fight's URL and never written to storage | Review finding: opening someone's link overwrote the visitor's own choice | Writing it to storage |
| Opening the corner reading holds autoplay, as "Hold here" does | A reader who opens the lesson should not have the bell rung under them | |
| A bell request that fails re-arms after two seconds; the button reads "Bell sent…" meanwhile and "Hold here" is disabled | Review finding: one failed request left autoplay stuck behind a dead button | |
| The pace only decides when the browser sends `game/bell.rung` | Nothing in the workflow is skipped or shortened, so every run id on the receipt is still real | |
| Not done: a radiogroup for the pace control (it is two `aria-pressed` buttons); switching to Brisk after three seconds have passed rings at once | Nits from review, left | |

### First live run of the branch, local stack, 2026-12-11

The dev Convex deployment, `next dev` and the Inngest Dev Server. Production was not touched.

| What | Result |
|---|---|
| `pnpm e2e` | 2 passed: autoplay reaches 12 of 12 observed; a refresh mid-run restores the fight |
| Hands-off autoplay, 1440×760, Relaxed, recorded and watched | Receipt at 3:26. The bell was inside the viewport in all 200 samples |
| Hands-off autoplay, 375×667, Brisk, recorded and watched, at the same time as the run above | Receipt at 2:48. The bell was inside the viewport in all 110 samples |
| Meters in both runs | Knockout rounds 1 and 6 to 11 end at 0 and "K.O."; rounds 2 to 5 and 12 stay at 100 with "Contained" or "Cleared"; partial health was visible in rounds 6, 7 and 10 |
| Title loop, 1280×720 and 375×812, recorded and watched | Plays cleanly. The primary button's bottom edge is at 709 of 720 and 647 of 812, with no scrolling |
| Seen and left | For a moment as the hug appears the receipt reads "11 of 12 primitives observed", until round 12's evidence event is shown. It is true to the paced feed. The sub-labels under a finish banner are small on a phone |
| Spike S11: can the Dev Server supply a throttled run's start time? | No. Its `runs` query returns `startedAt` equal to `queuedAt` for every `throttled-jab` run, to the microsecond. Round 7 keeps the clock each run records in its own step |

The pull request's first CI run failed in the `layout` job: `ubuntu-latest` is now Ubuntu 26.04, and Playwright 1.57 refuses to install Chromium there. The two jobs that install a browser (`layout` in CI and the post-deploy check, which would have failed the same way on its first run) are pinned to `ubuntu-24.04`.

Not verified by this run: anything on Inngest Cloud or the production Convex deployment, the post-deploy workflow, and two fights at once in production. Those wait for the merge and the owner's seven approved campaigns.

### The HUD and how a round ends (item 6, screen half)

Built by Codex Astra 6.2 (`a52d3c7`), reviewed by Opus 5.5 (no blockers, two fixes). Verified on labelled fixtures, unit tests and a production build; not yet in a live fight.

| Decision | Why | Replaced |
|---|---|---|
| The HUD draws the stored health and spirit with no override | The server's numbers are already right: the bar falls on each stored hit, reaches zero only on a knockout's clearing evidence and does not move in rounds 2, 3, 4, 5 and 12 | "Down" whenever the round's evidence was observed |
| The end of a round comes from `ROUND_TABLE.finish` and observed evidence: "K.O." (opponent down), "Contained · Move thrown out. The fight goes on." (Cole standing), "Cleared" with the round's label (opponent standing). Missing evidence shows none | Owner decisions 2 and 3 | One generic "cleared" banner, every opponent knocked down; the `koLanded` switch is gone |
| Round 4 cleared on a mercy pass after a wrong answer reads "Mercy pass", not "Read him" | Review finding: the round's evidence is `observed` on a mercy pass even when the stored answer was wrong, so the label claimed something that did not happen. "Mercy pass" is the HUD's existing word for it | |
| For a campaign stored before meters, the HUD empties the bar on the clearing evidence only in knockout rounds | Review finding: it said "down" beside an opponent the stage now shows standing | |
| Round 4 shows Mike's `block` or `dodge` from the stored resolved answer; a wrong answer raises the Mike-hit cue. Round 10's impact comes only from Mike's own entrance finishing | Item E; the poses existed and were never used | |
| The bell reads "Ring the bell · throw the punch" (rounds 1, 3, 6, 9 have a named action); the corner shows their edge, your answer and the catch for the next opponent | PRIMETIME_PLAN 4.2 | |
| The dossier has one scroll area that the keyboard can reach; previous and next are arrows with full names for screen readers on a phone | The tape rows are three times as long as "Weakness" was | |
| Noted, not changed: the warm pep talk in round 12 says "Nobody's hugged that robot in years" before the move is approved | It is the approved roster line, spoken inside round 12 itself. A stricter reading of "no spoilers" would mean rewording `WARM_PEP`; owner's call | |

### Copy and the frame (item 2)

Written by Codex Terra 6.1 (`6dd65f6`, `1bb52e5`), reviewed by Opus 5.5 (one blocker: the title pitch read "a workflow production incident wearing gloves"), fixes in `14337b6`.

| Decision | Why | Replaced |
|---|---|---|
| `tape.weakness` is replaced by `tape.edge`, `tape.answer` and an optional `tape.catch`, worded from the framing table in CHARACTER_ROSTER. The dossier shows "Their edge", "Your answer" and "The catch" (the owner chose "Their edge" over "His edge" on 2026-12-11, so the label fits every opponent) | Owner decision 1 | "Weakness" |
| Round 2's two options are ordinary punches, ids `left-hook` and `right-cross`, and the hint is "Pick your punch." The function id `throw-illegal-move` and the step `check-naughty-list` stay | The player picks a punch, not a foul; Cole banned both in advance. The ids are stored on events and shown in the feed, so they change with the labels. Renaming the function would register a new function in Inngest | `low-blow`, `rabbit-punch`, "Coach insists: pick an illegal move." |
| Round 3's two fault messages are Don's office losing the message. The function id `coach-corner` stays | The retries are still Mike's corner's: that is what invoking it demonstrates | "Coach dropped the playbook" |
| Round 4's hint is unchanged | It already fits the frame, and autoplay reads "Coach said: …" from it. The parser is now one function, `src/ui/hint.ts`, used by the app and the headless player | Two copies of the parser |
| Round 12's answer stays "Classified", and is excepted from the test that each answer names its API | No spoilers before round 12 | |
| The pitch is "each of them a production incident wearing gloves", and the app registers twelve functions | Roster rule; DEMO_SCRIPT said thirteen | "a workflow primitive wearing gloves", "thirteen functions" |
| Still to do in the fight screen: the "Contained" finish label for round 2, the bell's named action ("Ring the bell · throw the punch"), edge and answer in the corner, and a look at the dossier's height at 1280×720 | These are in fight-screen files that the layout fixes were touching; they go with the HUD package | |

### Meters stored with the events (item 6, backend half)

Built by Codex Sol 6.1 (`b6d1e3f`), reviewed by Opus 5.5 (no blockers). Verified by unit and convex-test only (386 pass). The HUD and the finish labels are a later package.

| Decision | Why | Replaced |
|---|---|---|
| Health and spirit are computed in `appendRuntimeEvent` by a pure table (`src/domain/meters.ts`) and stamped on each event and on the campaign | One place instead of ten mutations; no new step, so no new execution; every caller reaches it after its idempotency check, so a retried step cannot land a hit twice | Health derived from the round number; spirit never changing |
| The numbers | Six contacts take 16 each, four take 24 each, a single contact takes 80. Contact alone never goes below 4; observed evidence takes the bar to 0, in exactly the K.O. rounds (1 and 6 to 11). A wrong answer in round 4 and a landed haymaker in round 5 each cost Mike 20 spirit | |
| The hug no longer resets spirit to 100 | A reset would hide the spirit Mike really lost. The completion bonus (+20, capped at 100) stays. Campaigns under older rules keep the reset | Spirit set to 100 at the hug |
| Round 12's finish label before the ending is "Final bell" | Nothing before the round may name the ending | |
| One rules version, `m4-primetime`, covers evidence replay and meters | They ship in one deploy and no campaign has been created under `m4-primetime` on any deployment. Raised in review: if they shipped separately, a campaign in flight would be stamped from halfway | A second version bump |
| The replay and the paced screen read the meters from the newest event on screen | Otherwise the bar would show the live value, ahead of the hits being shown | Live campaign values; "not stored per event" in replays (kept for older campaigns) |
| `applyComboBatch` checks its event key | Found by the builder: it relied on round state that a later step replaces | |
| Left alone: `applyComboBatch` has no round guard | From before the plan. A first call arriving after round 12 has begun could overwrite round 12's state. Not seen; the batch closes well inside round 11 | |

### Backend correctness and cost (items A, B, 3, 4, 13, 14)

Built by Codex Sol 6.1 (`c4c2730`, `e7d199d`, `7d45c9c`), reviewed by Opus 5.5 (no blockers), review fixes in `cf9f674`. Verified by unit tests only (344 pass). Not yet run against the Dev Server or production.

| Decision | Why | Replaced |
|---|---|---|
| Evidence is keyed by round attempt. A later attempt may turn `missing` into `observed`; `observed` is never downgraded; a retried step of the same attempt is a no-op | A round that failed to show its primitive on attempt 1 could never be repaired: the first write won | First write wins per round |
| The replay and the paced fight screen rebuild each evidence row from the latest evidence event on screen | With two evidence events for a round, the campaign's final row can be newer than the moment being shown. Showing it early would show a result before it happened | Any visible evidence event revealed the final row |
| A daily cap of 0 closes new starts and changes no counter. Running campaigns carry on | `DAILY_CAMPAIGN_CAP=0` used to become 40 | 0 fell back to the default |
| The cap can be overridden in Convex without a deploy: `convex run limits:setDailyCap`. It is an internal mutation, with no secret argument | The cap has to move during judging without a Vercel redeploy. Internal, because `convex run` already needs deploy credentials and a secret on a command line ends up in shell history | The plan's "secret-protected mutation" |
| `DAILY_CAMPAIGN_CAP` accepts plain digits only; anything else logs a warning and means 40 | `Number()` also reads `0x10` and `1e2` | |
| All seven child `load` steps are removed. Each child reads the attempt from the event's round key; `snooze-haymaker`, `release-charge` and `wrap-combo` derive their job ids the way their parents do | 24 step executions a campaign, and a late child can no longer read a newer live attempt. Event payloads are unchanged | One `load` step per child run |
| Round 7 replays when a completed attempt did not show throttling, before mercy. One jab cannot show throttling, so a mercy pass may still end with an honest `missing` | Item 4: round 7 could finish `missing` and never get a second chance | Attempt 1 always cleared |
| That replay applies only to campaigns from rules version `m4-primetime` on, read from the stored close-window result | Found in review: a run that had cleared round 7 under the old code would, on resuming after the deploy, replay into the new branch and be sent back to round 7 while its later steps stayed memoized. It now takes the branch it took the first time | |
| Round 7 facts say `clock: "app"` | The start times are the app's, taken in each jab's first step. Whether to use Inngest's own run start times waits on spike S11 | |
| Job start and finish feed events carry the job's kind, lane and role | Item 13: the screen had to look the job up, and could not for a job it had not loaded | Lookup only; kept as the fallback for stored events |
| The round 12 score is `player-loved-the-ending` | Item 14, owner decision 6. Scores already stored under the old name stay as they are | `recipient-loved-it` |
| Cost per campaign is not about 121 executions | A count of the code gives 163 step operations and 30 function runs on a clean reference path (179 to 193 in all), after the 24 saved. The earlier "about 145" left operations out. Neither is a bill: the cap is set from the Inngest usage page around one real campaign | PRIMETIME_PLAN 4.3 and section 6 estimates |
| The seven production campaigns are approved at the higher count | At 179 to 193 each they come to roughly 1,250 to 1,350 executions. The owner approved this on 2026-12-11 ("i approve the runs with the higher ingest counts"), replacing the "about 850" approved earlier that day. The count stays seven | About 850 executions |
| Deploy with no campaign in flight | The removed `load` steps and the evidence key are safe for a run in flight, and round 7 is guarded, but this has not been tried against a real resumed run. Convex deploys before Vercel promotes, which is also the order the zero cap needs | |
| Left alone: `on-haymaker-cancelled` still reads the live attempt | It was like this before the plan; the windup id of a run started under older code may not carry the round key | |

### Post-deploy check (WEAK_SPOTS item 5)

Built by Codex Terra 6.1 (`d821c13`), reviewed by Opus 5.5, corrected in `453b3df`. Not yet run: it can only fire after a deploy from `main`.

| Decision | Why | Replaced |
|---|---|---|
| The workflow runs on Vercel's commit status (context `Vercel`, state `success`, commit on `main`) | Checked with the GitHub API: Vercel creates no GitHub Deployment on this repository, only commit statuses, so a `deployment_status` trigger never fires. The `deployment_status` trigger is kept as a second path in case the Vercel project is later set to send it | `deployment_status` only |
| It waits for the production alias to serve the commit before syncing | The status can arrive before the alias moves; syncing then would register the previous build. `GET /api/version` returns the build's commit | Syncing as soon as the event arrives |
| Cloud mode is checked by expecting 401 on an unsigned `GET /api/inngest` | The SDK refuses unsigned introspection in cloud mode, so the function count cannot be read from production without the signing key. The count (12 functions, 14 configurations) is pinned by `tests/inngest/functions.test.ts` instead | Asserting `function_count` from production |
| Sync stays `PUT /api/inngest` | It has worked on every deploy so far. Inngest does not document it as a sync method; the documented call is `POST /v2/apps/{id}/syncs` with an API key. If the bare `PUT` stops working, the workflow fails loudly and that is the replacement | |
| A failure opens an issue assigned to the owner | The run is triggered by Vercel's bot, so GitHub's failure email may not reach a person | Relying on the failure email |
| The production campaign workflow runs only from `main`, one at a time | It spends executions | |

## 2026-12-10: M3 shipped to production

| Fact or decision | Detail |
|---|---|
| Merge | PR #1 merged to `main` as `13110d1` on the owner's instruction ("do what you need to get production updated and shipped") |
| Deploy | Vercel production build passed; it ran `convex deploy`, so Convex `dynamic-dove-684` has the bell code |
| Inngest Cloud | `PUT /api/inngest` returned 200 `{"message":"Successfully registered","modified":true}` |
| Check | `PLAYWRIGHT_BASE_URL=https://seasons-beatings-eta.vercel.app pnpm exec playwright test -g "reaches 12 of 12"`: passed in 2.5 min, 12 of 12 observed, bells rung between rounds. One deployed campaign used; the refresh test was not run against production |
| `DAILY_CAMPAIGN_CAP` | Still 40. Not changed: no Vercel token on this machine, and the right value needs a measured executions-per-campaign figure from the Inngest usage page. See `docs/WEAK_SPOTS.md` item 3 |
| What is still weak | `docs/WEAK_SPOTS.md`, with a fix for each item |

## 2026-12-10: M3 round two (owner feedback: the bell, pacing, lessons, title screen)

The owner reviewed the first M3 pass and scored it 7 of 10: the detail was there, the arc was not. Five points: do not give the ending away on the landing page; animate the hero; make the opponent cards open a dossier; the fight moves too fast to read; say plainly what each opponent teaches. Done on the `visuals` branch. The fight-screen work and the title-screen work ran as two agents in one checkout, each committing only its own files.

### The bell (backend change, approved by the owner)

The earlier rule that M3 leaves `convex/`, `src/inngest/` and the API routes alone was lifted for this one change.

| Decision | Why | Replaced |
|---|---|---|
| Before every round the parent run opens a bell and waits on `step.waitForEvent("game/bell.rung")`. `POST /api/input` accepts `kind: "bell"`. Code: `src/domain/bell.ts`, `convex/bells.ts`, `bell()` in `src/inngest/patterns.ts` | Pacing done only in the browser cannot hold a round back: the workflow would open the next prompt, mash window or six-second haymaker while the player was still reading. The wait has to be real, and it is one more honest use of `waitForEvent` | Rounds starting back to back with no pause |
| The wait is nine 20-second chunks (three minutes). A matched event returns at once with no ledger read; a chunk that times out reads the ledger, so a ring that was sent before the wait registered is still found | "Events wake, the ledger decides", at the lowest cost: a prompt reads the ledger after every wake, the bell only after a miss | |
| If nobody rings in three minutes, `closeBell` writes `bell.timeout` and the round starts anyway | A judge who pauses on stream should not lose the run. An empty tab is still caught by the next prompt's 90-second idle timeout | Abandoning the campaign at the bell |
| `bell.opened` is filed under the round just fought, so the campaign stays on that round (its opponent, its evidence) while it waits | The screen recaps round N−1 and introduces round N from the same stored state | |
| Cost: two executions per bell when rung in the first chunk (open step, wait step), 24 per campaign, about 20% on top of the old ~120 | Measured from step counts, not from a bill | |
| `RULES_VERSION` is `m3-bell`; the view query returns the latest 400 feed events (was 200) | A clean run with twelve bells is about 175 events; the old window would have cut the start of the run off the replay | |
| **Production needs a Convex deploy and an Inngest sync before the new UI works there**, and `DAILY_CAMPAIGN_CAP` should drop by about a fifth to keep the same monthly spend | The new UI rings a bell the deployed workflow does not have yet. Not done: deploying is the owner's call | |

### Reading pace

| Decision | Why |
|---|---|
| `FeedPacer` (`src/ui/pacing.ts`) holds the newest feed seq on screen and releases the next stored event only after the last one has had its beat: about 1.8 s for a failed attempt or a round starting, 2 s for a cleared round, half a second for a punch, a tenth for bookkeeping. `presentView` (`src/ui/sliceView.ts`) is the live view cut back to that seq, using the same slicing as the replay | A retry and its success could land in the same second. Nothing is invented, reordered or dropped: the screen is the stored feed, a beat or two late |
| A mash window or the alarm is shown the instant it opens, skipping whatever was queued before it. Prompts wait their turn | Those two run on the workflow's clock (4 to 10 s). A prompt waits 90 s |
| A queue longer than 8 events plays at double speed, longer than 16 at four times, and more than 60 is shown at once | The screen must not fall far behind, and a replay seek is not a stream |
| Autoplay acts on the paced view and waits before each answer (2.6 s plus 35 ms per character of the hint, at most 6.5 s); it rings round 5's alarm about 2.5 s in, never inside the last 3 s | Nothing is answered before a viewer could have read it. The inputs still go through `/api/input` |
| In autoplay the corner rings the bell after a visible 10-second countdown, with "Ring now" and "Hold here" | A watcher gets time to read and can take as long as they like. A hands-off autoplay run measured 264 s; two minutes of that are the twelve countdowns |
| Replays use the same pacer. Quiet stretches longer than 8 s (someone reading in the corner) are played as 8 s and the banner says "waits over 8s are shortened". The corner prints the wait that was really stored | A replay should not make a viewer sit through someone else's coffee break, and should say so when it skips |

### The corner and the lesson

| Decision | Why |
|---|---|
| While the bell waits, the mechanic panel and controls are replaced by the corner (`app/components/fight/Corner.tsx`): the last round's stored evidence in plain English, its one-line lesson, then the next opponent, what it teaches, the API name, a one-sentence definition and what the player will do | This is the link the owner asked for between what happened and what it means. The evidence line is `evidencePlainEnglish` over the stored facts; only the lesson and the definition are fixed copy |
| The corner says the run is paused on `step.waitForEvent("game/bell.rung")` and when it will start by itself | The pause is the primitive, so it is labelled as one |
| During a round the mechanic panel opens with "Lesson N of 12", the API, the definition and "Watch for" | The owner circled this panel: it named the primitive but never said what it was |
| Lesson copy is in `src/ui/lessons.ts`, written from WORKFLOW_MATRIX and the function configs. A test fails if any of it mentions the ending | One source for the fight screen and the title dossiers |
| A cleared opponent stays down, with the K.O. label and an empty bar reading "down", until the next opponent walks on. This comes from the round's stored evidence, not from a timer | With the bell the campaign sits on the finished round; without this the opponent stood back up after 1.5 s |
| Round 12's coach line no longer says the mystery move is a hug | Same reason as the landing page |
| The controls and the corner sit directly under the ring, ahead of the coach and the mechanic panel. The corner scrolls itself into view when it opens, and the ring comes back when the round starts | A recording at 1280×800 showed the corner and the answer buttons below the fold. Checked again at 1280×720 and 375×812 |
| When there is nothing to press, the slot under the ring names the primitive on show and prints the lesson's "watch for" line | "Watching the workflow…" told a viewer nothing about what the character was demonstrating |

### Title screen

| Decision | Why |
|---|---|
| Pitch: "One durable workflow. Twelve real primitives. Find out what it really takes to stop the baddies trying to spoil the holidays." The page metadata matches | The owner's wording. A test fails if "hug" or "embrace" appears in title markup or dossier data |
| The hero plays a looping exchange between Mike and Frank, Turbo Dasher, Mash Kraken and Batch Cassidy: attacks, blocks, dodges, hits and knockdowns. It carries a "Demo" chip and shows no K.O. text, round, number or timing | Those four rounds really are won with punches. It is a drawing of the game, not a run, and is labelled so |
| `attractSceneAt(tMs)` in `src/ui/attractLoop.ts` is a pure timeline; the component sets one timer per beat. All 20 sprites stay mounted and the loop starts only after every one decodes; a failure, or reduced motion, leaves the still key art | No blank frames, no layout shift |
| Twelve new drawings: Mike's `block` and `dodge`, `attack` for the four loop opponents, and a signature frame for Cole, Don, Flurry, the Twins, King Queue and S.A.N.T.A. Snooze reuses `asleep`, Carl reuses `clones` | Every card has a drawn move on hover; none is CSS-only |
| Each card is a button that opens a native `<dialog>`, "Tale of the tape": the fighter on the arena, taunt, stance, signature, weakness, the primitive's definition, what it is used for, how the round stages it, and the function config the round really runs with | The owner asked for dossiers that say what the skill is and what it is for |
| S.A.N.T.A.'s dossier shows his real config, including the score names | Hiding them would mean showing a config that is not the real one |

### Verification

| Check | Result |
|---|---|
| Deployed campaigns | None. 0 of the 2 allowed have been used; production does not have the bell yet |
| Checks | `pnpm check` (222 tests in 32 files), the production build with the placeholder Convex URL, and `pnpm e2e` (2 passed) on the final code. The e2e run leaves the first bell to autoplay's countdown and rings the other eleven itself |
| Recordings reviewed as frame strips | A hands-off autoplay run at 1280×720 (264 s, 12 of 12 observed, every sprite loaded before it was shown), its replay at 375×812 (201 s), and five rounds played by hand at 375×812 with one corner left open for 14 s to confirm nothing moves until the bell. I read strips of frames, one every one to six seconds; I did not watch the videos at full frame rate |
| Screenshots | `docs/screenshots/m3/round2/` |
| Round 7 can come back `missing` on a loaded dev machine | Seen once in an e2e run while two agents and a recording shared the laptop: the Dev Server started the first three jabs 250 ms and 430 ms apart after a two-second stall, so `startsSpread` was false and the evidence said so. The six taps were all accepted in time. Not a UI fault; autoplay's taps were tightened anyway so the last one lands a second before the window closes |

## 2026-12-10: M3 visuals (art, UI restyle, Coach and Ref)

Done overnight on the `visuals` branch by Claude Fable 5.2 with the owner away. Nothing under `convex/`, `src/inngest/` or `app/api/` changed.

### Art: method and style

| Decision | Why | Replaces |
|---|---|---|
| Claude Fable 5.2 draws all production art in code: one TypeScript file per character under `art/src/`, regenerated with `pnpm art` | The owner asked for it. Code is the only way a text model produces exact pixels, and it makes every asset reproducible and diffable | The owner generating images with Nano Banana |
| A small procedural renderer ("pixel sculpting"): shapes filled with a material, each material a five-tone ramp, every pixel's tone chosen from its surface normal against one shared light. No anti-aliasing | Hand-typed pixel grids drift between characters. With one light and one set of passes the warm key, cool rim, navy shadow and outline are the same on every sprite by construction | Image generation, then background removal, downscale and quantize |
| Shared passes: cool rim on right-facing silhouette edges, selective outline (ink below and right, the neighbour's deep shadow above and left), then a 32-colour budget that folds the rarest colour into its nearest | ART_DIRECTION asks for a cool right rim, selective outlines and 16 to 32 colours | |
| Fighter cell is **96×96** with feet on row 90 and the anchor at (48, 91); arena **384×128**; hug frames **128×128**; portraits 40×40; title art 384×112 | Tested at game size: at 3× a 96 cell is 288 px, which fills the stage beside the runtime panel at 1280 px; at 2× the 375 px layout shows 171 logical pixels of arena, enough for both fighters. A 128 cell needed 1× or 1.5× on phones | 128 cell, 512×288 arena, 256 hug frames (M3 prep) |
| Sprites show at **2× below 640 px and 3× from 640 px** (`--px`), always an integer | Integer scale is required for crisp pixels; two breakpoints cover 375 px to desktop | |
| Mike stands 16 logical pixels lower on the stage than the opponent | He is seen from behind at three-quarters, so he is nearer the camera. ART_DIRECTION's "shared baseline" is kept among the opponents, who all stand on the same row. Deviation from the doc, on purpose | One baseline for both sides |
| Opponents are drawn facing the viewer and are not mirrored in CSS | Asymmetric details (Frank's cartridges, the Twins' glove colours, key lights) must not flip, or the light would come from the wrong side | CSS `scaleX(-1)` on front-facing sprites (M3 prep) |
| Style lock first: Mike, Frank, S.A.N.T.A. and the arena composed together at desktop and phone size before the other eleven opponents were drawn | The brief and ART_DIRECTION both require it; it is where the 96 cell and the scale were chosen | |
| Stretch art drawn after the floor: a defeated pose for the eleven opponents who are knocked out, Carl's four clones, the Twins' heads hit separately, Snooze asleep | The fight screen uses each of them, chosen from stored data (see UI) | CSS-rotated idle sprite for knockouts |
| S.A.N.T.A. has no defeated pose | He is hugged, never knocked out | |
| The title key art relights the eleven other opponents as navy silhouettes that keep their rim light and glowing parts | Twelve fully lit characters in 384 pixels was unreadable; this keeps S.A.N.T.A. and Mike as the subject | |
| The two extra arenas were not drawn | Stretch, last in order, and one consistent arena was worth more than three thin ones | |

### Art pipeline

| Decision | Why |
|---|---|
| A sidecar may set `pixelPerfect: true`. The pipeline then copies the file byte for byte and only validates it: hard alpha, square fighter cell, colour budget | The old path removed the background, rescaled and re-quantized every file, which would have moved and recoloured finished pixels. The pipeline was fixed, not bypassed; unflagged files still take the old path |
| The copy writes PNG with `palette: false` | sharp's `effort` option silently turns on palette quantization and changed pixels. A test now compares every output pixel with its source |
| Hug frames get a 64-colour budget; fighters and portraits 32; arena and title art none | A hug frame holds two characters, each within its own 32 |
| The manifest records each file's real size and the sidecar's anchor, and has a `title` entry | The UI positions sprites from the manifest instead of assuming one cell size |
| Sidecars carry `method` as well as `prompt`; PROVENANCE's last column is "Method or prompt" | Code-drawn art has no prompt |
| `pnpm art:build`, `pnpm art:process`, `pnpm art` | One command regenerates everything |
| Tests: `tests/art/pixelPerfect.test.ts` (8 cases) | The brief asked for a test with any pipeline fix |

### UI

| Decision | Why |
|---|---|
| Three typefaces, all SIL Open Font License 1.1, self-hosted through `next/font`: **Press Start 2P** (display), **Jersey 20** (body and controls), **IBM Plex Mono** (runtime data) | Open-licensed and self-hosted, as required. The mono face keeps run ids, step ids and timings easy to read at small sizes |
| Jersey 20 has one weight, so `font-synthesis-weight: none` and `font-size-adjust: 0.52` are set on the body | Pixelify Sans closed its capital C at 600 and 700 ("Cole" read as "Oole"); DotGothic16 left a gap after a lower-case l. A browser-synthesised bold smears a pixel face |
| The wordmark is sized in multiples of 8 px with shadow steps of 0.125em | Press Start 2P is drawn on an 8-pixel grid; other sizes put the stepped shadow between font pixels and stripe the letters |
| Stage feedback is driven only by feed events that Convex has committed. A `StageDirector` turns each new event into a short cue (impact, Mike hit, RETRY chip, K.O., hug); events already present at page load are a baseline and are not animated | Nothing is simulated: no cue exists without a stored event, and a refresh does not replay hits that the viewer did not see happen |
| The RETRY chip shows the attempt number and the step name from the event's own data, and is dropped when its round clears or the round changes | Never a retry that did not happen. The step name matters because not every retry is Mike's own (round 3's are the coach's helper function, round 9's a clone) |
| A round-cleared label holds for 1.5 s on the outgoing opponent when that round's `evidence.written` arrives with status `observed`. Evidence written as `missing` (a round that timed out) shows nothing | The round's end is a real event; the hold lets it register before the next opponent enters. The independent review caught that the first version cleared on any evidence event |
| The label reads **K.O.** only when the feed holds a punch that landed in that round; otherwise it reads **Cleared** | Rounds 2, 3, 4, 5 and 10 clear without any landed punch (a disqualification, a wait, a cancelled sleep). Calling those knockouts would show a hit that did not happen |
| Round-specific drawings are picked from stored data: Snooze is asleep from `windup.opened` until the wind-up is cancelled or lands; the Twins' hit head is the lane of the job whose `job.finished` just arrived; Carl is his four clones while any clone job is `running` | The art existed and each state is already in the feed or the job ledger, so it works live and in replay |
| In replay, spirit and health for past moments read "not stored per event" | See backend gaps; the alternative was inventing values |
| The receipt is a paper receipt in ivory on the dark page; every figure on it is the stored evidence, unchanged | Matches the art's palette; the content and the `receipt-observed` hooks did not change |
| Coach Orch has a fixed commentary slot under the stage with his portrait; Ref Scheduler appears beside him when a referee line exists, and on the status screens | Lines come from `src/ui/lines.ts`; no new copy was written for them |
| All motion is disabled under `prefers-reduced-motion`; final states (K.O. label, hug's last frame) still show | Accessibility |
| Text colours `--text-dim` `#a9bccf` and `--text-faint` `#8ea4bc` replace steel `#4B627D` for text | Steel on the panel colour fails WCAG AA contrast; it stays for borders and tracks |

### Backend data gaps found (not changed; UI shows only what exists)

| Gap | Effect on the UI |
|---|---|
| Opponent health is `round(100 − (round − 1) × 100 / 12)`, computed in `convex/campaigns.ts` from the round number | The health bar shows campaign progress, not damage. It does not move when a punch lands and never reaches zero inside a round. The bar is shown as stored; the K.O. comes from the round-end event |
| No feed event stores spirit or health | Replay cannot show the meters at a past moment; it says so |
| `job.started` and `job.finished` events carry a job id but not the job kind | The UI looks the kind up in `view.jobs` by id. It works, but replay depends on the job list as well as the feed |
| Rounds 2, 3, 4, 5, 10 and 12 have no event that means "a punch landed" | Those rounds go from idle to K.O. (or to the hug) with no impact animation, because there is nothing real to hang one on |

### Verification

| Check | Result |
|---|---|
| Deployed campaigns | None run. The budget was two; preview deployments are not configured (no Convex deploy key), and production still serves the old UI, so a deployed run would not have shown this work. All screenshots are from real local campaigns against the Dev Server |
| Screenshots | `scripts/screenshots.ts` plays one real autoplay campaign per viewport and captures as it goes; before and after sets are in `docs/screenshots/m3/` |
| Independent review | A fresh reviewer saw only the diff and the screenshots. It found one blocker (a K.O. could show for a round whose evidence was `missing`) and four smaller points; all are fixed above, with tests built on the real event shape (`{ status, facts }`). One point needed no change: the runtime panel is already sticky beside the receipt, and only a full-page screenshot shows the column empty |
| Removed | A stage branch that showed a knockout when health reached zero. Health never reaches zero (see below), so it could not run |
| Video pass (after the PR opened) | A full live autoplay campaign was recorded at 1280px, and its replay at 375px, with a log of every sprite the stage put on screen. Every sprite rendered at an exact integer scale (3× and 2×) with `image-rendering: pixelated`. The pass found two defects the stills had hidden, both fixed: (1) a pose's PNG was only fetched when first shown, so a 480ms hit could be late or missed on a real network; the stage now preloads both fighters, the next opponent and, from round 11, the hug frames. (2) In round 9 the first clone finishes within a few frames of the round change, so Mike punched while Carl was still walking on; the walk-on now ends the moment a punch lands |
| Drawings an autoplay run never shows | The `hit` drawings of Cole, Don, Flurry, Snooze, King Queue and S.A.N.T.A. (no punch lands in rounds 2, 3, 4, 5, 10 or 12, and the stage does not invent one), the twins' combined `hit` (the per-head drawings are used), Snooze's `idle` (he is asleep for the whole wait), and Mike's single `hug` pose (the three hug frames are used). They stay in the manifest as fallbacks |
| Local daily cap | The dev deployment shares the 40-starts-per-UTC-day cap. A long local session hits it (`POST /api/punch` returns 429 `capacity`); start the dev server with `DAILY_CAMPAIGN_CAP=500 pnpm dev` to keep working. Nothing in the app or its env files was changed for this |

## 2026-12-10: M3 prep (art pipeline)

| Decision | Why |
|---|---|
| Logical fighter cell defaults to **128×128**; arena **512×288**; hug frames processed at **256×256** | ART_DIRECTION starts at 128; arena is a wide stage behind the pair; hug needs both characters in frame |
| Background removal samples the four corners and clears pixels within `--tolerance` (default 28) Euclidean RGB distance | Flat export backgrounds; configurable without re-coding |
| Feet baseline: content bottom aligned to `cell - baselinePad` (default 4px) after trim | Shared ground line across the roster |
| Quantize fighters/hug to ≤32 colours with `sharp` palette + `dither: 0`; arena is nearest-neighbour resize only | Matches the art floor; arena keeps soft gradients from the generator |
| Mike file stem `punch` maps from pose `attack`; other missing poses fall back to `idle` then `FighterPlaceholder` | ART_DIRECTION Mike set is idle/punch/hug; placeholders remain when art is absent |
| Front-facing sprites are CSS `scaleX(-1)` so the right-side opponent faces Mike; rear (Mike) is unflipped | Ring layout is Mike left / opponent right; art is authored without a left/right facing pair |
| Sprites use plain `<img>` + `image-rendering: pixelated`, not `next/image` | next/image resampling softens pixel clusters; integer CSS scale keeps crisp edges |
| Empty `art/raw` → `pnpm art:process` prints `nothing to process` and writes nothing | Game stays on the committed empty manifest / placeholders |
| `sharp` pinned at **0.34.5** (devDependency) | Deterministic CLI; avoid floating majors mid-hackathon |

## 2026-12-10: M2 gate in production

| Check | Result |
|---|---|
| `pnpm e2e` against https://seasons-beatings-eta.vercel.app | 2 passed: autoplay from the title screen to a 12-of-12 receipt (1.1 min), and refresh mid-run restores the fight screen |
| `pnpm verify:campaign` against production | Passed; about 91s of campaign time with the deliberate replays |
| Capacity screen replay | `FEATURED_REPLAY_TOKEN` set in Vercel production to a completed verify campaign, so "Watch a real run" opens `/replay/<token>` |
| Review fixes on merge | "Approval pending" no longer shows after the hug; the hug box no longer prints its own "Damage: 0" (the receipt states it from the recorded hug); run ids sit under each receipt line instead of squeezing the text column |
| Not yet done | A first-time player completing a run by hand without instructions (needs a human); billed executions per campaign (needs the Inngest usage page) |

## 2026-12-10: M2b (presentation + replay)

| Decision | Why |
|---|---|
| `campaigns.view` exposes read-only `jobs`, `inputs`, `createdAt`, `huggedAt` | Queue strips, clone lanes, charge superseded state, and replay date need ledger data the feed alone does not carry (job.started has no lane; supersedeCharges does not append feed rows) |
| Per-round presentation is a separate panel under the arena, driven only from view feed/jobs/inputs/evidence | Keeps ControlArea as the server `view.control` surface; presentations never invent outcomes with local timers (countdown only mirrors `landsAt` / closesAt already on the control) |
| Receipt lines are plain English; fact keys stay under `<details>` | Judges/non-engineers get the DEMO_SCRIPT story; engineers still see raw facts |
| Completed runtime panel: campaign evidence summary + steps from the latest round with step events | Fixes "No step events yet" on the receipt when `view.round` is 12 and step kinds used different step names earlier |
| `/replay/[token]` plays the stored feed at 1×/2× by advancing a cursor through event `at` timestamps; jobs/inputs are gated by that cursor | Honesty: nothing re-runs; capacity "Watch a real run" links to `/replay/<FEATURED_REPLAY_TOKEN>` |
| Feed live region is off during mash; round/outcome announcements use a separate polite `sr-only` region | A11y: avoid flooding AT during jab/charge mash |
| Playwright Chromium-only via `pnpm e2e`; not wired into CI | Needs live Convex + Inngest + Next; CI stays `check` + `build` |
| Hug snow is CSS-only with `prefers-reduced-motion` disabling the fall animation | M2b scope excludes art assets |
| Browser `useAutoplay` polls on an interval via view/submit refs | Depending on `view` in the effect cancelled in-flight `enabledAt` sleeps on every feed update; combined with `if (busy) return` that dropped the next schedule, round 2 idled out. Headless `scripts/autoplay.ts` was unaffected |

## 2026-12-10: M2a (limits + screens)

| Decision | Why |
|---|---|
| Per-IP limit defaults to **1000**/hour when `NODE_ENV=development` or `INNGEST_DEV=1`; production default remains **3**. Override with `PER_IP_CAMPAIGN_LIMIT` | `verify:campaign` and repeated local autoplay share one IP; a hard 3/hour would break the M1 gate scripts during M2 UI work |
| IP is hashed with `sha256(secret:ip)` before writing `limits` keys (`ip:<hash>`); daily key is `daily:YYYY-MM-DD` UTC day floor | TECHNICAL_DESIGN: never store raw IPs; fixed windows on the `limits` table |
| `limits.consumeStart` checks both caps then bumps both, or rejects without bumping either | Avoid burning daily budget when the IP is already rate-limited, and vice versa |
| Capacity / rate UI lives on the title screen after a 429; featured replay links to `/replay/<FEATURED_REPLAY_TOKEN>` (M2b) | WIREFRAMES capacity copy; superseded the interim `/punch/…` link from M2a |
| Browser autoplay is happy-path (correct answers, timely cancel, full mash, express, loved); headless `scripts/autoplay.ts` still exercises deliberate failures | Showcase for judges vs verification coverage |
| Feed ordered **newest first**, capped at 40 in the panel (full view still returns 200) | WIREFRAMES consistency; long mashes must not flood the panel |
| Hug `commitHug` records `damage: 0` on the `hug.committed` event; receipt shows "Damage dealt by the final move: 0" only when that fact is present | Honesty rule — never invent a zero |
| `campaigns.reactionTally` scans completed campaigns with variant+reaction; returns aggregate counts only | Hackathon scale; no tokens/seeds/run ids in the public query |
| Display font: Press Start 2P; body: Source Sans 3; palette as CSS variables from ART_DIRECTION | Pixel arcade headings without art assets |
| Mobile runtime is a drawer below the arena (`lg` breakpoint ~1024); WIREFRAMES said ~768 — drawer still stacks under the fight column | Tailwind `lg` matched the two-column fight layout cleanly; document the deviation |
| Input caps (6/12/5 and 100/campaign) already enforced in `inputs.accept`; mash control surfaces accepted/cap/closesAt from `view.control` | No duplicate client-side caps |

## 2026-12-10: M1 gate in production

| Fact or decision | Detail |
|---|---|
| Result | `pnpm verify:campaign --url https://seasons-beatings-eta.vercel.app` passed twice in a row against production (Inngest Cloud free plan, Convex `dynamic-dove-684`): campaign completed, all twelve evidence rows `observed`, deferred reaction score recorded |
| Duration | About 82s of campaign time per autoplay run (97s wall clock including setup), with one deliberate wrong answer in round 4, a missed cancel in round 5 and a partial batch in round 11 |
| Round 7 in production | Six throttled starts with gaps of 1.2 to 1.6s (Dev Server: about 1.05s) |
| Round 10 in production | Express started straight after the blocker, ahead of all three queued courtiers |
| Round 6 in production | Observed under the free plan's five-concurrent-step cap |
| Cost | About 30 distinct function runs per campaign. Billed step executions are not yet measured: the owner reads the Inngest usage page before and after a known number of campaigns, and the daily cap is set from that |
| Production build fix | Next 16 refused to prerender `/punch/[token]` because `useParams()` ran outside `<Suspense>`; local typecheck and tests did not catch it. CI (GitHub Actions) now runs `pnpm check` and `pnpm build` on every push |
| Ops note | After each production deploy, `PUT /api/inngest` re-syncs the app with Inngest Cloud |

## 2026-12-10: M1c (input windows + rounds 7, 8, 11, 12)

| Decision | Why |
|---|---|
| Mash window lives on `roundState.window` (`openWindow` / `closeWindow`); `inputs.accept` checks kind, `closed`, `closesAt`, and cap | Matches WORKFLOW_MATRIX "Input windows"; caps 6 / 12 / 5 from TECHNICAL_DESIGN |
| Jab accept inserts the job row in the same mutation as the input | Parent does not pre-create N jobs; each tap is one job + one `jab.thrown` |
| Charge / combo pre-create one release / batch job; child finishes it | Debounce and batch each produce one run; the ledger join still works |
| Throttle `{ limit: 1, period: "1s" }` keyed by `campaignId` (S10); debounce keyed by `roundKey`; batch keyed by `roundKey` with optional campaign concurrency | Spike-proven settings; players do not share lanes |
| Batch evidence ignores event-array order; `applyComboBatch` is idempotent by `roundKey` | S6: Dev Server batch order is unordered |
| Scores (`cleared-without-mercy`, `recipient-loved-it`) are also written to `campaigns.scores` | Dev Server UI does not show experiments/scores; verify:campaign asserts from Convex |
| Scorer reads Convex before `waitForEvent` for `finale.reacted` | Matrix / S8: a reaction before the wait would otherwise be lost |
| `react` requires `huggedAt` set (not only `status === completed`) | Spec: accepted once, only after the hug |
| Evidence is not written on retry paths (r11 partial, r12 hesitate) | `evidence:rN` is idempotent; a premature `missing` row would lock out the clearing write |
| Autoplay underfills combo to 2 on attempt 1, then waits for attempt 2 | Exercises the partial-batch → retry → mercy/full path without topping up early |
| Charge window 10s / combo window 8s / jab window 4s | Jab matches the four-second mash; charge/combo need room for debounce/batch timeout after taps |
| `rulesVersion` bumped to `m1c` | Distinguishes M1c campaigns |
| ROUNDS is 1–12 in order | M1c completes the twelve-primitive workflow |
| M1c Dev Server `verify:campaign` (r4 wrong once + r5 miss-then-cancel + r11 partial once + express + react loved): ≈81–84s; twelve observed evidence rows; ≈30 distinct function run ids per campaign; round 7 gaps ≈998–1137ms; round 8: 5 events / 1 run; round 11: 5 events / 1 write / 1 run; round 12 variant + both scores recorded in Convex. Full Inngest step-execution counts were not exported from the Dev Server API — counted distinct run ids from evidence+feed instead | Remeasure step-level executions on Cloud at the M1 gate |

## 2026-12-10: M1b (job ledger + rounds 5, 6, 9, 10)

| Decision | Why |
|---|---|
| `waitForRound` chunks like `prompt` (default 10s × 3 = 30s) and reads `closeRound` after every chunk | Same "events wake, ledger decides" race as prompts; a single 30s wait would stall a whole attempt on an early wake miss |
| Round completion is keyed `round-complete:${roundKey}` on `runtimeEvents`; the finishing `jobId` is stored in the event data | Exactly one caller (and its retries) get `roundComplete: true`; other jobs in the same round get false |
| Twin concurrency key is a server-assigned `concurrencyKey` on the event (`${campaignId}:${lane}`), not a CEL concat | Avoid relying on CEL string concatenation; matches the priority pattern of server-owned fields |
| Clone 3 always fails once (not `failingClone(seed)`) | WORKFLOW_MATRIX / task specify clone 3; seed helper stays for later if we want variety |
| `queue.entry.requested` carries server-assigned `priority` and `role`; `priority.run` is `event.data.express == true ? 100 : 0` (S7 spike form). The numeric `priority` field remains for the UI/receipt. | Browser never supplies priority; a bare `event.data.priority` expression did not reorder on the first Dev Server run |
| Autoplay misses cancel on attempt 1 then cancels on attempt 2 (same campaign) | One run covers both TEST_PLAN cases: damage applied once + cancelled run with no damage |
| When land loses the Convex race it still `finishJob`s as `cancelled` | If cancelOn is late and the child completes after a skipped land, the join would otherwise hang |
| `rulesVersion` bumped to `m1b` | Distinguishes M1b campaigns from M1a |
| ROUNDS order is 1–6, 9, 10 | Task requirement so 7, 8, 11, 12 slot in later without renumbering evidence primitives |
| Free-plan note: Dev Server does not enforce the account-wide 5 concurrent steps; rounds 6/9/10 may serialize more under Cloud | Recorded so Cloud verification is not surprised |
| M1b Dev Server autoplay (r4 wrong once + r5 miss-then-cancel + express): ~47s; all eight evidence rows observed; express jumped after priority expression matched S7; ~20 distinct function run ids per campaign; Convex execution-log rows ≈34 (miss-cancel) / ≈33 (timely cancel). Full Inngest step executions (waits/sleeps/sendEvent included) were not exported from the Dev Server API in this pass | Remeasure step-level Inngest executions at the M1 gate; Cloud may serialize concurrency differently under the free-plan 5-step cap |

## 2026-12-10: M1a (rounds 1–4) implementer choices

| Decision | Why |
|---|---|
| `PROMPT_IDLE_CHUNKS` env var (default 9 × 10s = 90s) shortens idle abandonment for local verification | Task allows shortening the 90s idle limit for the idle test only; production leaves it unset |
| `campaigns.coachTip` optional field carries round 3 → round 4 tip | `roundState` is replaced per attempt; tip must survive into round 4 |
| `campaigns.view` adds `opponent.name`, `coachTip`, `runId` — not `seed` | Autoplay and UI answer from the visible tip/hint; seed must stay server-only so clients cannot compute the right answer |
| Append-only `executions` table + `record` / `summarize`; evidence counts come from the log | Hard-coded facts would still say "observed" if a retry stopped; measured counts go `missing` instead |
| `StepMeta.attempt` is the execution attempt; `roundAttempt` is the round replay (1–3) | The runtime feed needs both; they used to be conflated |
| Round 4 evidence includes `wokeBy: "event" \| "ledger"`; `matchedEventId` only when the event woke the wait | Distinguishes a real `waitForEvent` match from ledger recovery after timeout |
| `DISABLE_ROUND1_FAULT=1` (Inngest/Next process only) skips the round-1 scripted fault for negative evidence checks | Local verification that follow-through×1 yields `missing`; leave unset in normal play |
| Child functions use `invoke(staticSchema<…>())` triggers (course Day 3) | Empty `triggers: []` is not the typed invoke-only pattern |
| Job / window mutations deferred to M1b | Rounds 1–4 only need prompts, faults, evidence, and campaign lifecycle |
| `rulesVersion` bumped to `m1a` | Distinguishes M1a campaigns from M0 hello-workflow rows |
| Round 3 scripted faults use two `tripFault` keys inside `consult-playbook`, not function `attempt` | `RetryAfterError` from a step retries that step in place; function-level `attempt` stays 0, so `if (attempt < 2)` never fails twice |
| Round 2 evidence `childRunId` is `event.data.run_id` from `onFailure` (the failed child), not the failure-handler run id | Handler `runId` is the `*-failure` function; TEST_PLAN wants the child that threw |
| M1a Dev Server measurement (autoplay with one round-4 replay): ≈48 executions across parent + illegal-move + onFailure + coach-corner | Higher than the matrix's clean ~22 because of the deliberate wrong answer and settle sleep; remeasure a clean run at M1 gate |

## 2026-12-10: M0 review of the spikes

| Decision | Why |
|---|---|
| Waits for player input are chunked: `waitForEvent` with a 10s timeout, then read the ledger, repeated until the answer is found or 90s pass | S5 shows events sent before the wait registers are missed. The ledger read after a timeout recovers the answer, but with one 90s wait a missed event would stall the round for up to 90s. Chunking bounds a miss to 10s and costs two extra executions per 10s only while a player is idle. |
| The 800ms delay before prompt buttons enable stays | S5 caught every event sent after the preceding step was observable locally, but production latency is untested (S9 on Vercel). |
| Spike functions and the `/api/inngest-spikes` route were deleted after merge | A public route serving test functions should not ship. |
| S9 on Vercel and S8 dashboard visibility are measured in M1 | The M1 cloud run times production steps; the owner checks the experiment view then. |

## 2026-12-10: M0 spike answers

Measured on the Inngest Dev Server (local) and, where noted, on Inngest Cloud via `connect()` under app id `seasons-beatings-spikes` (laptop worker; no Vercel deploy). Spike code was removed after review so it cannot ship or be synced; it is in git history at the merge of `m0-spikes`. Rough Cloud executions used for this work: about 250–400 (under the 1,500 budget).

### S1 — `RetryAfterError(1000)` retry timing

| | |
|---|---|
| Question | Does `RetryAfterError` with 1000ms retry in about a second, locally and on Cloud? |
| Local | **Run.** Retry happened. Gap threw→ok ≈ **150ms**. SDK stores `retryAfter: "1"` (ms ceiled to whole seconds). |
| Cloud | **Run.** Retry happened. Gap ≈ **302ms**. |
| Consequence | Keep 1000ms. Retries are fast enough for rounds 1/3/9; no need to raise the delay. Measured gaps were shorter than one wall-clock second on both targets — report that, do not assume a full second of visible pause. |

### S2 — `step.invoke` + `NonRetriableError` + `onFailure`

| | |
|---|---|
| Question | Is a failed `step.invoke` of a child that threw `NonRetriableError` catchable in the parent, and does the child's `onFailure` run? |
| Local | **Run.** Parent catch: yes. Error shape: `{ name: "NonRetriableError", message: "…", constructor: "StepError", stepId: "invoke-child" }`. Child `onFailure`: yes (sync payload included `function_id`, `run_id`, nested original invoke event). |
| Cloud | **Not run** (local answer is enough for the catch/`onFailure` contract; Cloud not required by the spike table). |
| Consequence | Keep `step.invoke` + try/catch for round 2. Do not fall back to `sendEvent` + ledger. |

### S3 — `cancelOn` → `inngest/function.cancelled`

| | |
|---|---|
| Question | Does `inngest/function.cancelled` fire for a run cancelled by `cancelOn`, carry the original event, and accept a filter on function ID? |
| Local | **Run.** Event name: `inngest/function.cancelled`. Sleeping run status: `CANCELLED`. Original triggering event is under **`event.data.event`** (also `event.data.events[]`). `function_id` is app-prefixed: `seasons-beatings-spikes-spike-s3-sleeping`. Listener `if` on that id fired. |
| Cloud | **Not run** (shape is a platform event; local confirms). |
| Consequence | Keep the round-5 listener. Filter with the **app-prefixed** function id (`seasons-beatings-snooze-haymaker`). Read windup ids from `event.data.event.data`. SDK `CancelledEventPayload` types omit `data.event`; trust the runtime shape. |

### S4 — `waitForEvent` `if` with a string literal

| | |
|---|---|
| Question | Does `waitForEvent` accept an `if` expression comparing `async.data` to a literal? |
| Local | **Run.** `if: async.data.promptId == "<literal>"` matched. Wrong promptId did not wake the wait; the later correct event did. |
| Cloud | **Not applicable** / not required. |
| Consequence | Keep the literal `if` pattern in the design. |

### S5 — wait registration gap

| | |
|---|---|
| Question | How long after the preceding step completes is a wait registered? |
| Local | **Run.** Protocol A (send after mark sync, delays 0–1200ms, 20 trials each): **catch rate 100% at every delay**, including 0. Protocol B (send N ms after the *trigger*, 10 trials): catch 0/10 at 0–10ms, 2/10 at 25–50ms, 5/10 at 100ms, 7/10 at 200ms. |
| Cloud | **Not run** (race is the same class of bug locally). |
| Consequence | Keep the ~800ms UI enable delay; it is conservative vs local registration. The dangerous window is between trigger and wait registration, not after the mark step is observable. Events wake / ledger decides stays mandatory. |

### S6 — debounce + batch, Dev Server vs Cloud

| | |
|---|---|
| Question | Do `debounce` with `key`+`timeout` and `batchEvents` with `key` behave the same on Dev Server and Cloud? |
| Local | **Run.** Debounce: 5 rapid events → one run with last `n=5`. Batch: 5 events → one run count 5; partial (2) flushed on 5s timeout. |
| Cloud | **Run.** Same: debounce last `n=5`; batch count 5; partial count 2 on timeout. Batch event order was stable 1…5 on Cloud; local order was unordered in the array (still count 5). |
| Consequence | No fallback. Prefer not to rely on batch member order; sort/apply by a field we control if order matters. |

### S7 — priority under concurrency limit 1

| | |
|---|---|
| Question | Does `priority` reorder queued runs under a keyed `concurrency` limit of 1 on the free plan? |
| Local | **Run.** 10/10 keyed and 10/10 unkeyed: express started immediately after the blocker, before queued standards. |
| Cloud | **Run** (connect / free plan). **10/10 keyed, 10/10 unkeyed** — same ordering. |
| Consequence | Keep keyed concurrency + priority for round 10. The course note that key-queue scheduling needs Enterprise did **not** hold for this measurement; do not force the unkeyed fallback. |

### S8 — experiments / scores / defer on free plan

| | |
|---|---|
| Question | Do `group.experiment`, `step.score`, `defer`, `createScorer` work on the free plan, and does a pending deferred score delay or disturb the parent? |
| Local | **Run.** Experiment selected a variant; immediate score; defer started scorer; parent status stayed `COMPLETED` before and after the deferred score finished. |
| Cloud | **Run.** Same. Parent `COMPLETED` while scorer was pending and after it finished. API returned experimentRef and scores via function output / sync. **Owner must confirm** experiment and score rows in the Cloud dashboard UI (not visible to this agent). |
| Consequence | Keep the Day-12 API as designed. No fallback to “score only after reaction in a follow-up function” unless the dashboard shows missing scores. |

### S9 — per-step latency / checkpointing / `maxRuntime`

| | |
|---|---|
| Question | What is the per-step latency on Vercel with checkpointing on, and is `maxRuntime` needed? |
| Local | **Run.** Checkpointing on: mean gap ≈ **2ms** (steps batched in one execution). Plain: mean gap ≈ **150ms**. |
| Cloud | **Run** via connect on this laptop (not Vercel): checkpoint mean ≈ **133ms**, plain ≈ **150ms**. |
| Vercel | **Not run** (task forbids deploying spikes to Vercel). |
| Consequence | `maxRuntime` not indicated from these numbers. Prefer checkpointing where the trace still needs separate steps; Vercel latency remains unknown until a production punch is timed. |

### S10 — throttle pacing for six jabs

| | |
|---|---|
| Question | What throttle setting gives a visible, steady pace for six jabs? |
| Local | **Run.** `{ limit: 1, period: "1s" }` (default burst): gaps ≈ **1048–1054ms**, six starts over ~5.5s — steady. `burst: 3`: first ~4 near-instant then 1s gaps. `burst: 1` and `limit: 2, period: "2s"`: paired starts. |
| Cloud | **Not run** (pacing is Dev Server–visible; Cloud not required). |
| Consequence | Use `{ limit: 1, period: "1s" }` without raising burst for round 7. |

---

## 2026-12-09: M0 foundation scaffold

| Decision | Why | Replaces |
|---|---|---|
| Pin `typescript` 5.9.3 instead of the design's 7.0.2 | `typescript-eslint` (via `eslint-config-next`) hard-fails on TS 7.0; peer range is `<6.1.0`. `noEmit` stays on, which is what the course needed for scoring middleware types. | typescript 7.0.2 |
| Pin `eslint` 9.39.2 instead of the scaffold's 10.x | `eslint-config-next` plugins still peer on eslint 9 | eslint 10 from create-next-app |
| Add `@edge-runtime/vm` 5.0.0 | Required peer for Vitest `environment: "edge-runtime"` with `convex-test` | — |
| Skip `@playwright/test` in M0 | Disk was nearly full at the time; add it in M2 | IMPLEMENTATION_PLAN task 2 listing |
| Idempotency keys live on `runtimeEvents.key` with index `by_campaign_key` (changed in review) | `roundState` is replaced as rounds advance, which would have erased the keys | The implementer's first version, keys in `campaigns.roundState.recordedKeys` |
| `campaigns.create` requires the service secret (review) | Otherwise anyone can create campaigns through the public Convex endpoint and bypass the route's limits | An open mutation |
| `store.ts` is documented server-only without the `server-only` package | Avoid an extra install on a nearly-full disk; only Inngest/API import it | `import "server-only"` |

## 2026-12-09: first production deploy (M0 task 5)

| Fact or decision | Detail |
|---|---|
| Production URL | https://seasons-beatings-eta.vercel.app |
| Convex | Project `jake-butler/seasons-beatings`: dev `posh-penguin-67`, production `dynamic-dove-684` |
| Vercel build command | `pnpm exec convex deploy --cmd 'pnpm build'`, which deploys Convex functions and sets `NEXT_PUBLIC_CONVEX_URL` for the build. Node 24.x. |
| Vercel env (production) | `INNGEST_EVENT_KEY`, `INNGEST_SIGNING_KEY`, `SERVICE_SECRET`, `CONVEX_DEPLOY_KEY`, `DAILY_CAMPAIGN_CAP=40` |
| Separate service secrets | Production `SERVICE_SECRET` differs from the dev one. Local copies of production values live in the gitignored `.env.cloud`. |
| Preview deployments | Not configured: they have no Convex deploy key, so preview builds will fail. Accepted; only production is used. |
| Inngest Cloud sync | `PUT /api/inngest` registers the app. `GET /api/inngest` returns Unauthorized in cloud mode, which is expected. |
| Evidence | A punch on production produced run `01M9FCAZGEBS3DZSNQHX4KNWGZ` with `start` and `hello` read back from production Convex. |

## Open, to be settled in M0

Spikes S1–S10 are answered above. Still open:

- ~~Whether the agent or the owner runs art generation.~~ Settled 2026-12-10: the agent draws it in code (see M3 visuals).
- The submission cutoff timezone. Unstated by Inngest; we submit on Dec 22 regardless.

## 2026-12-09: design audit and restructure

Decided with the owner after an audit of packet v0.2 against the event page, the course repo and the Inngest docs.

| Decision | Why | Replaces |
|---|---|---|
| Twelve short rounds inside one workflow run. The campaign and the judge showcase are the same thing; autoplay is the showcase. | The rules ask for one workflow doing one simple thing. The old plan built twelve multi-turn fights first and the integrated workflow third, with a separate showcase implementation. | A 30-turn HP and stamina combat system, rematch scaling, a separate showcase DAG with decoy stages |
| One parent function, `holiday-punch`, walks the rounds and uses child functions for flow control. | The trace reads as one workflow. Waits are bounded, so the run is bounded. | An event-driven stage coordinator across many runs |
| No LLM anywhere. Coach lines are fixed text. | The app can be public without abuse or runaway cost. Day 12 does not need a model. | A real-model coach with token budgets and output validation |
| Round 12 uses the course's actual Day 12 API: `group.experiment`, `step.score`, `defer`, `createScorer`. The experiment is which pep talk players rate higher. | The old plan assumed an offline eval suite and did not know the API. | "Official Agent Evals experiment comparing coach prompts", API unspecified |
| Stay on Inngest's free plan. Develop on the Dev Server, cap campaigns per day, show a capacity screen with a replay. If production quota runs low before judging, deploy against a fresh Inngest account. | Owner's choice. The free plan pauses execution at 50,000 a month. | Unbudgeted per-turn workflow runs |
| Routes write to Convex and then send to Inngest. Idempotent inputs and deterministic event IDs; a lost send is recovered when the wait times out. | Simple, and Convex's cloud backend cannot reach a local Dev Server. | Transactional outbox with leases, a recovery cron and dead-letter state |
| The campaign token in the URL is the only credential. Service mutations check a shared secret. | No accounts and no personal data; the threat is someone guessing a 256-bit token. | Hashed session cookies and short-lived identity tokens |
| Six Convex tables. | The round ledger and feed cover everything. | Fourteen tables |
| A knockout is not an error. `NonRetriableError` is used for an illegal move, with `onFailure`, as the course teaches it. | Honest use of the primitive. | Throwing `NonRetriableError` on every lost fight |
| Scripted faults throw `RetryAfterError` with a one-second delay. The README says so. | Default backoff is 35s, 55s, 75s and up; the course measured it and made the same choice. | Unspecified fault injection |
| Events wake, the ledger decides: every awaited fact is written to Convex first and read after the wait. | `waitForEvent` misses events sent before it registers; the course hit this on Days 4 and 12. | Readiness instrumentation and reconciliation jobs |
| Deploy to production in M0, not at the end. | Cloud-only behaviour (experiments, plan limits, serverless timing) must be found on day one. | Deployment in the last milestone |
| One agent builds M0 and M1 in sequence. | The rounds share patterns and a schema; parallel agents would produce merge work. | Six agents with split ownership |
| Art is made by the owner with Nano Banana 3 or 2. Floor of 34 static images; motion in CSS. | Owner's choice of tool; static poses fit the schedule. | Full pose sheets for fifteen characters and three arenas |
| Renamed Fatal Frank to Cole Hardstop, Frosty the Listener to Flurry the Listener, Turbo Rudy to Turbo Dasher. | Two Franks in a row; the other two sat close to existing holiday characters. Easy to revert before art is generated. | |
| A fixed twelve-door strip in CSS for the runtime panel. | The pipeline is static; a graph library adds nothing. | React Flow |

## Standing decisions carried over from v0.2

Title "Season's Beatings"; modern retro pixel art; absurd engineering satire; arena beside a live runtime panel; the holiday hug ending; placeholder-first; Next.js, Convex, Inngest and Vercel in a single repo.

## Verified facts the design relies on

| Fact | Source |
|---|---|
| The course repo has all twelve days' code at commit `636d9b5`; it uses `inngest` ^4.8.0, locked at 4.26.1 | Course repo, cloned 2026-12-09 |
| v4 function shape: `createFunction({ id, triggers: [...] }, handler)`, events via `eventType()` | Course code |
| Batching cannot be combined with debounce, priority, cancellation events, rate limiting or idempotency; it can with concurrency | Batching docs |
| Concurrency counts steps executing code; throttle limits run starts; priority reorders only queued runs, range -600 to 600 | Flow-control docs |
| Free plan: 50,000 executions a month with a hard pause, 5 concurrent steps, batches of 5 with a 30s timeout, 24 hours of trace history, 10,000 scores a month | Pricing and limits pages |
| Experiments need SDK 4.8.0 or later; scoring is beta; results show only in Inngest Cloud | Agent-evals docs and course Day 12 README |
| Default retry backoff on the Dev Server is about 35s, 55s, 75s, 140s, 300s; `RetryAfterError` brings a fast retry (M0 S1 measured ~150ms local / ~302ms Cloud for a 1000ms request; SDK ceils ms to whole seconds) | Course build log; M0 S1 |
