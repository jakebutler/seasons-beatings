# Demo and submission

## How long it takes

Measured on production on 2026-12-11 (Inngest Cloud), hands-off, from pressing *Watch it throw itself* to the receipt:

| Pace | To the receipt | Round 4 begins | Round 8 begins | Round 12 begins |
|---|---|---|---|---|
| Relaxed (the default), one fight running | 3:28 | 0:56 | 2:08 | 3:20 |
| Brisk, a second fight running at the same time | 2:50 | 0:47 | 1:39 | 2:40 |

The other fight of the Brisk pair took 3:10: with two fights at once, one of them waited about six seconds longer in each of rounds 6 and 7 and about nine in round 10. Expect more of that if several viewers start together. The local Dev Server gave 3:26 and 2:48.

Those numbers predate the lessons rework of 2026-12-23 (`m5-lessons`), whose rounds 3 and 6 do more. On the local Dev Server it takes 3:47 on Relaxed and 2:56 on Brisk, so expect production to run ten to twenty seconds over the table. Measure again after the deploy.

Relaxed waits at each corner for 2.6 seconds plus 35 ms per character of the coach's line, between 4 and 8 seconds. Brisk waits 3 seconds. Neither changes what the workflow does; the pace only decides when the browser sends the bell.

The demo is always a real run. Nothing is pre-recorded unless the app is at capacity, in which case the replay is labelled as one.

## They drive

The likely case: a judge opens the URL and presses a button with nobody presenting. This is what they see on the default pace.

| By | On screen |
|---|---|
| 0:00 | The title: Mike trading blows with four opponents in a loop, the pitch, and *Throw the punch* above the fold. They press *Watch it throw itself* |
| 0:15 | Round 1 is over. Frank is down, the bar is empty and the runtime panel shows the retried step with its run id |
| 0:30 | Round 2. Cole throws the banned punch out after one attempt and stays standing: "Contained" |
| 1:00 | Round 3 has cleared with the tip secured from Don's office, and round 4 is opening on Flurry |
| 2:00 | Dasher has just gone down in round 7. Behind it: the wait for an event, the cancelled haymaker and the Twins. Round 8, the Kraken, is next |
| 3:00 | Round 10 has ended and round 11, Cassidy's batch, is opening |
| 3:20 | Round 12, S.A.N.T.A. and the ultimate move |
| 3:28 | The receipt: twelve primitives, each with what was observed and its run ids, and the question that becomes a score |

A judge who switches to **Brisk** on the bell (it is on screen from the first corner) reaches the receipt at about 2:50. A link ending in `?pace=brisk` starts that way without changing what their browser remembers.

If the app is at capacity they get the featured replay instead, headed "Replay of a real run from" and its date. It plays at the same reading pace with 1× and 2× buttons and *Skip to end*, which jumps straight to the receipt.

## I drive

For presenting it yourself in a slot of about four minutes. Start on *Watch it throw itself* and switch to Brisk at the first corner, then use the two buttons on the bell: **Hold here** stops the countdown while you talk (opening the corner reading does the same), and **Ring now** moves on.

| Where | Do | Say |
|---|---|---|
| Title | Press *Watch it throw itself* | "Throwing a punch is simple. Unless the North Pole adopted enterprise architecture." |
| Round 1, Frank | Hold at the corner after the K.O. | "One button started one workflow. The punch landed, the follow-through failed and was retried, and Frank was only hit once. That is a step." |
| Round 2, Cole | Hold | "Cole has every punch on his Permanent Record. Retrying would be pointless, so the move fails fast, once, and the fight goes on. He is still standing." |
| Round 3, Don | Hold | "Don's office loses the message four times. That is every attempt Mike has. The corner is its own function with its own retries, so it gets the answer on the fifth, and Mike only asked once." |
| Round 4 | Ring now | One line: "Flurry is a wait for an event." |
| Round 5, Snooze | Hold | "Snooze has a haymaker scheduled six seconds out. We ring the alarm, and the sleeping run really is cancelled before it wakes." |
| Round 6 | Ring now | |
| Round 7, Dasher | Hold | "Six jabs sent at once. The throttle lets them through one at a time; watch the bar." |
| Rounds 8 to 11 | Ring now through each | "Debounce, fan-out with one retry, a priority queue, a batch of five." |
| Round 12 | Let it play | "S.A.N.T.A. is an agent eval. An experiment picks the coach's pep talk, and the ultimate move is..." |
| Receipt | Scroll the twelve rows | "Twelve primitives, twelve sets of real run ids. Tell us if you loved it, and that becomes a score in the experiment." |

Budget: Brisk with no holds is about 2:50, so six holds of about ten seconds each land near 3:50. This script has not been rehearsed by a person; run it once with a stopwatch and cut holds to fit the slot.

If there is time for one round by hand, use round 8 from *Throw the punch*: the Kraken punishes mashing in a way anyone understands in five seconds.

## Submission form

Fields on the event page: name, email, company, LinkedIn profile, deployed URL, GitHub repo URL, the pitch, and a confirmation that the workflow uses all twelve primitives.

### Pitch: "Why is it weird, and why does it work?"

> Season's Beatings is a boxing game where throwing one punch takes one Inngest workflow, twelve functions and twelve opponents. Each opponent is a production incident wearing gloves, and each one opens with the complaint from its door on your calendar. Don Delegato's office loses the message until Mike's own retries would be gone, so Mike sends his corner instead (invoke). The Mutex Twins have one greedy head and one quiet one, so each head gets its own line (concurrency keys). Mash Kraken starts over every time you poke her, so Mike waits for quiet (debounce). After all that engineering the punch lands as a hug, and whether you liked the hug is scored in a live experiment (agent evals).
>
> It works because nothing is simulated. Every retry, cancellation, queue and score on screen is a real run. A board on the front of the ring draws each one as it happens, and the receipt says what would have gone wrong without it, with the run IDs to prove what went right.

Revise the numbers in the pitch to match what ships.

### Public line

Season's Beatings: Inngest's Most Difficult Holiday Punch. The North Pole has adopted enterprise software architecture. Help Mike Retry deliver one ridiculously overengineered holiday punch through twelve workflow challenges. No punch left behind. Independent hackathon entry, not an official Inngest product.

The demo video shows the hug and is public before the stream (owner, 2026-12-23). See [VIDEO_SCRIPT](VIDEO_SCRIPT.md).
