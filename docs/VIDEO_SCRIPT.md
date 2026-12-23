# Demo video script

Final, 2026-12-23. The owner approved the 1:52 video cut from this script. Estimated at 1:54 and 290 words, for a cut under 2:00. The lines live in `scripts/video/script.json`, which the tools read; change them there and here together.

Seconds are estimates: 2.75 words a second plus a pause for each line. Clip lengths will follow the real read.

| At | Sec | Clip | Say | On screen |
|---|---|---|---|---|
| 0:00 | 10.0 | Title screen, Mike trading blows | "Throwing a punch is simple. Unless the North Pole has adopted enterprise architecture. Follow along as our protagonist, Mike, fights through twelve rounds of Season's Beatings." | Slow push in on the ring. A name tag lands on Mike; the logo lands on "Season's Beatings" |
| 0:09 | 5.6 | Fast cuts of four opponents | "One punch, one Inngest workflow, twelve opponents. Each is a production incident wearing gloves." | One opponent per beat; count-up "1 punch · 1 workflow · 12 opponents" |
| 0:15 | 8.0 | Round 1, Frank: hit, failure, retry, K.O. | "Frank falls apart halfway through. The punch is already saved, so only the follow-through is retried, and Frank gets hit once." | Tag: DURABLE STEPS. Zoom to the board as step 2 fails, then runs again |
| 0:23 | 6.6 | Round 2, Cole: one attempt, thrown out | "Cole has banned every punch. Retrying is pointless, so we fail fast, and the fight goes on." | Tag: FAIL FAST. Ring the three skipped attempts |
| 0:30 | 10.6 | Round 3, Don: four lost messages, then the answer | "Don's office loses the message four times. That's every attempt Mike has. So his corner asks instead, on its own retries, and gets the answer on try five." | Tag: INVOKE. Zoom to the board, tries counted 1 to 5; hold on "Mike asked once" |
| 0:40 | 5.4 | Round 4, Flurry: the wait, then the answer | "Flurry waits you out. So the workflow waits too, until an answer wakes it." | Tag: WAIT FOR EVENT |
| 0:46 | 6.5 | Round 5, Snooze: countdown, alarm, cancelled | "Snooze has a haymaker scheduled. Ring the alarm, and the sleeping run is cancelled before it wakes." | Tag: SLEEP + CANCEL. Zoom to the countdown as it stops |
| 0:52 | 7.6 | Round 6, Twins: the quiet head's punch starts | "Five punches for the greedy twin, one for the quiet one. Separate lines, so the quiet one goes straight in." | Tag: CONCURRENCY KEYS. Highlight the right-hand lane |
| 1:00 | 5.8 | Round 7, Dasher: jabs land in rhythm | "Dasher takes one hit a second. Mash six jabs, and the throttle spaces them out." | Tag: THROTTLING. Hits tick along the board |
| 1:05 | 5.0 | Round 8, Kraken: mash, quiet, one release | "Every poke makes the Kraken start over. Go quiet, and one punch fires." | Tag: DEBOUNCE |
| 1:10 | 4.7 | Round 9, Carl: four punches, one thrown again | "Four Carls, four punches. One misses, and only that one goes again." | Tag: FAN-OUT. Ring the one that is retried |
| 1:15 | 4.3 | Round 10, King Queue: Mike goes in ahead | "Mike joins King Queue's line last. With priority, he's next in." | Tag: PRIORITY. Arrow from the back of the line to the front |
| 1:19 | 3.9 | Round 11, Cassidy: the order fills to five | "Cassidy only takes five-packs. Five punches, one delivery, one write." | Tag: BATCHING |
| 1:23 | 7.2 | Round 12, S.A.N.T.A.: the pep talk | "And S.A.N.T.A. is an agent eval. An experiment picks Coach's pep talk, and the ultimate move is..." | Tag: AGENT EVALS. Music drops out; slow push in on Santa |
| 1:31 | 4.0 | The hug | "A hug. Zero damage. 100% holiday cheer." | No tag. Full frame, hearts, let it breathe |
| 1:35 | 7.7 | "Did you love the hug?" and the receipt | "Did you love it? Your answer becomes a score in the experiment. Twelve primitives, twelve sets of real run IDs." | Zoom to the question, then scroll the receipt |
| 1:42 | 12.2 | End card: logo, Mike, URL | "Season's Beatings. Go throw the punch... errr... give a hug. You really thought I'd make an app where throwing a punch was the ultimate lesson? Happy holidays, everyone." | "Go throw the punch" on the end card. On "errr" an animated strikethrough crosses out "throw the punch", and "give a hug." is handwritten in beside it. URL, and "Independent entry, not an official Inngest product" |

Say S.A.N.T.A. as "Santa".

## One version, hug included

The owner chose on 2026-12-23 to publish the full video everywhere, hug included, without waiting for the winners stream on December 29.

## Recording the voice

- One file, any format, a quiet room, the phone or microphone a hand's width away.
- Pause for two seconds between lines. After a mistake, stop, then say the whole line again; the last take is used.
- Leave the pause after "the ultimate move is..." to the edit.

## What the video may claim

- The source is one real run on the local Dev Server, recorded by `scripts/video/record.ts`. Time is cut out and clips are sped up; nothing is reordered within a round, and no result is redrawn.
- Overlays name the primitive or point at something already on screen. They do not add numbers the run did not store.
- Round 12 draws one of two pep talks, so the video shows whichever the recorded run drew.

## How the cut is made

`record.ts` captures the run, `voice.py` cleans and tightens the voice, and `compose.py` cuts the footage to the spoken words and writes a HyperFrames composition (zooms, spotlights, round panel, captions, end card). Clips play between 0.9x and 1.25x, except the receipt scroll at 2x. The footage, voice and rendered video are not in git.
