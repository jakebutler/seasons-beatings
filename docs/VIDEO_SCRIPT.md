# Demo video script

Draft 1, 2026-12-23. About 1:47 and 268 words, for a cut under 2:00. The lines live in `scripts/video/script.json`, which the tools read; change them there and here together.

Seconds are estimates: 2.75 words a second plus a pause for each line. Clip lengths will follow the real read.

| At | Sec | Clip | Say | On screen |
|---|---|---|---|---|
| 0:00 | 5.2 | Title screen, Mike trading blows | "Throwing a punch is simple. Unless the North Pole has adopted enterprise architecture." | Slow push in on the ring. The logo lands on "enterprise architecture" |
| 0:05 | 9.6 | Fast cuts of four opponents | "This is Season's Beatings: one punch, one Inngest workflow, twelve opponents. Each is a production incident wearing gloves, and every run you'll see is real." | One opponent per beat; count-up "1 punch · 1 workflow · 12 opponents" |
| 0:14 | 8.0 | Round 1, Frank: hit, failure, retry, K.O. | "Frank falls apart halfway through. The punch is already saved, so only the follow-through is retried, and Frank gets hit once." | Tag: DURABLE STEPS. Zoom to the board as step 2 fails, then runs again |
| 0:22 | 7.3 | Round 2, Cole: one attempt, thrown out | "Cole has already banned every punch. Retrying is pointless, so we fail fast, once, and the fight goes on." | Tag: FAIL FAST. Ring the three skipped attempts |
| 0:30 | 10.6 | Round 3, Don: four lost messages, then the answer | "Don's office loses the message four times. That's every attempt Mike has. So his corner asks instead, on its own retries, and gets the answer on try five." | Tag: INVOKE. Zoom to the board, tries counted 1 to 5; hold on "Mike asked once" |
| 0:40 | 5.4 | Round 4, Flurry: the wait, then the answer | "Flurry waits you out. So the workflow waits too, until an answer wakes it." | Tag: WAIT FOR EVENT |
| 0:46 | 7.6 | Round 5, Snooze: countdown, alarm, cancelled | "Snooze has a haymaker scheduled six seconds out. Ring the alarm, and the sleeping run is cancelled before it wakes." | Tag: SLEEP + CANCEL. Zoom to the countdown as it stops |
| 0:53 | 7.6 | Round 6, Twins: the quiet head's punch starts | "Five punches for the greedy twin, one for the quiet one. Separate lines, so the quiet one goes straight in." | Tag: CONCURRENCY KEYS. Highlight the right-hand lane |
| 1:01 | 5.8 | Round 7, Dasher: jabs land in rhythm | "Dasher takes one hit a second. Mash six jabs, and the throttle spaces them out." | Tag: THROTTLING. Hits tick along the board |
| 1:07 | 5.0 | Round 8, Kraken: mash, quiet, one release | "Every poke makes the Kraken start over. Go quiet, and one punch fires." | Tag: DEBOUNCE |
| 1:12 | 4.7 | Round 9, Carl: four punches, one thrown again | "Four Carls, four punches. One misses, and only that one goes again." | Tag: FAN-OUT. Ring the one that is retried |
| 1:16 | 4.3 | Round 10, King Queue: Mike goes in ahead | "Mike joins King Queue's line last. With priority, he's next in." | Tag: PRIORITY. Arrow from the back of the line to the front |
| 1:21 | 3.9 | Round 11, Cassidy: the order fills to five | "Cassidy only takes five-packs. Five punches, one delivery, one write." | Tag: BATCHING |
| 1:24 | 7.2 | Round 12, S.A.N.T.A.: the pep talk | "And S.A.N.T.A. is an agent eval. An experiment picks Coach's pep talk, and the ultimate move is..." | Tag: AGENT EVALS. Music drops out; slow push in on Santa |
| 1:32 | 3.5 | The hug | "A hug. Zero damage." | No tag. Full frame, hearts, let it breathe |
| 1:35 | 7.7 | "Did you love the hug?" and the receipt | "Did you love it? Your answer becomes a score in the experiment. Twelve primitives, twelve sets of real run IDs." | Zoom to the question, then scroll the receipt |
| 1:43 | 4.2 | End card: logo, Mike, URL | "Season's Beatings. Go throw the punch." | seasons-beatings-eta.vercel.app · independent entry, not an official Inngest product |

Say S.A.N.T.A. as "Santa".

## Ending without the hug

[DEMO_SCRIPT](DEMO_SCRIPT.md) keeps the hug out of public posts until the winners stream on December 29. For a public cut before then, the video follows the full version up to "the ultimate move is..." and then goes straight to the end card with:

> "...something you'll have to throw yourself. Season's Beatings."

It leaves out the hug, the question and the receipt, whose round 12 row gives the ending away. Recording this line in the same session gives both versions from one read. Undecided: which version goes where.

## Recording the voice

- One file, any format, a quiet room, the phone or microphone a hand's width away.
- Pause for two seconds between lines. After a mistake, stop, then say the whole line again; the last take is used.
- Leave the pause after "the ultimate move is..." to the edit.
- Read the alternate ending once at the end.

## What the video may claim

- The source is one real run on the local Dev Server, recorded by `scripts/video/record.ts`. Time is cut out and clips are sped up; nothing is reordered within a round, and no result is redrawn.
- Overlays name the primitive or point at something already on screen. They do not add numbers the run did not store.
- Round 12 draws one of two pep talks, so the video shows whichever the recorded run drew.
