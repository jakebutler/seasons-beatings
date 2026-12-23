# Character roster

Prepend the master prompt in [ART_DIRECTION](ART_DIRECTION.md) to each look below. Generate the canonical sheet first and use it as the reference image for every pose.

Three names changed on 2026-12-09. Fatal Frank became Cole Hardstop, because two Franks in a row confused the roster. Frosty the Listener became Flurry the Listener and Turbo Rudy became Turbo Dasher, to keep clear of existing holiday characters.

## Opponents

| # | Name | Primitive | Look | Taunt |
|---|---|---|---|---|
| 1 | Frank N. Checkpoint | Durable steps | Patchwork bronze and evergreen mechanical nutcracker, memory cartridges slotted into his back, repaired seams | "Go on, hit me again. From the top." |
| 2 | Cole Hardstop | Fail fast | Huge charcoal coal golem, glowing cranberry cracks, a warning emblem on his chest | "You've been permanently naughty." |
| 3 | Don Delegato | Invoke | Corporate elf executive in a purple pinstripe robe, with several tiny assistant arms doing his work | "I'll circle back with my elves." |
| 4 | Flurry the Listener | Wait for event | Tall, patient snowman with a teal scarf, ivory gloves and an hourglass motif | "I'm listening. Take your time." |
| 5 | Snooze Bruise | Sleep and cancel | Sleepy polar bear in lavender pajamas with pillow gloves and a large alarm clock | "Wake me up after the holidays." |
| 6 | Mutex Twins | Concurrency keys | Two gingerbread heads sharing one body, one iced red and one green, a padlock on the chest | "It's my turn on the worker!" |
| 7 | Turbo Dasher | Throttling | Reindeer racer in goggles with a rocket cooling backpack and lime gloves | "Same-day delivery. Eventually." |
| 8 | Mash Kraken | Debounce | Magenta octopus tangled in holiday lights that will not turn on, blue gloves, frantic eyes | "WHY WON'T THEY TURN ON?!" |
| 9 | Copycat Carl | Fan-out | Icy cyan enchanted toy soldier with a branching emblem and faint duplicate outlines | "Some assembly required. In parallel." |
| 10 | King Queue | Priority | Pompous mouse king in a burgundy robe and gold crown with jewelled gloves | "Take a number. My court got here first." |
| 11 | Batch Cassidy | Batching | Rust-orange gift-wrapping robot cowboy with a transparent energy chamber and hydraulic gloves | "Minimum order quantity: five." |
| 12 | S.A.N.T.A. | Agent evals | White ceramic robotic Santa with obsidian joints, violet circuits, an expressive visor and a championship belt | "Your holiday spirit score is statistically insignificant." |

## The frame: their edge, your answer

Agreed with the owner on 2026-12-11 (see [DECISIONS](DECISIONS.md)). One rule for all twelve: **the opponent is the hazard on the other side of the workflow, and the primitive is always Mike's answer to it, never the opponent's power.** In the code this is already true: in every round the primitive is applied to Mike's own work.

The dossier and the corner show two fields, **Their edge** and **Your answer**, and **The catch** where the technique costs the player something they will feel. These replace "Weakness". The wording below is the source for `tape.edge`, `tape.answer` and `tape.catch` in `src/ui/lessons.ts`; every other line about an opponent (coach lines, "in the ring", "your move", the bio) has to agree with it.

| # | Opponent | The hazard, in plain words | Their edge | Your answer | The catch |
|---|---|---|---|---|---|
| 1 | Frank N. Checkpoint | A job that dies halfway and starts again from the top | Falls apart mid-fight and makes you start over. Without a save, the punch you already landed would be thrown again | Durable steps, `step.run()`: the wind-up is saved the moment it lands. Only the follow-through is retried, so the hit counts once | |
| 2 | Cole Hardstop | An error no retry can fix | Every punch is already on his Permanent Record. Throw it four times and it is refused four times; trying again only wears you out | `NonRetriableError` and `onFailure`: call a lost cause after one attempt, let the cleanup run once, and keep the tournament going | You do not win this one. You lose it quickly |
| 3 | Don Delegato | Somebody else's flaky service | Nothing reaches him except through his office, and his office loses the message four times before it answers. Mike has four attempts in all, so asking directly would end the fight | `step.invoke()`: hand the question to your corner as its own function with its own, larger retry budget. You ask once and get one clean answer | You wait while it retries |
| 4 | Flurry the Listener | Waiting on a person | Telegraphs, then waits you out. Whoever keeps checking burns out first | `step.waitForEvent()`: the workflow stops and uses no compute while it waits. Only an answer to this exact prompt wakes it | |
| 5 | Snooze Bruise | Scheduled work that is no longer wanted | A haymaker that is already scheduled: it lands in six seconds whether you still want it or not | `step.sleepUntil()` and `cancelOn`: the haymaker is scheduled for a date, and one event calls off the run while it is asleep | |
| 6 | Mutex Twins | One busy customer making everyone else wait | Two heads on one body, and the left one hogs the fight: five punches are queued for it before the right head gets one. In a single line the right head's punch would wait behind all five | A concurrency key, `concurrency: { key, limit }`: each head is its own line. One punch at a time for each head, both heads at once | |
| 7 | Turbo Dasher | A rate-limited API | Takes one hit a second and no more. A faster flurry would bounce off him | Throttle, `throttle: { limit, period }`: every tap is accepted and lined up, then thrown at the pace he can take | You cannot make it faster |
| 8 | Mash Kraken | A storm of events about one thing | Every poke makes her start over. Keep poking and nothing ever finishes | Debounce, `debounce: { key, period }`: go quiet for two seconds and one release fires, carrying your last count | Nothing happens until you stop |
| 9 | Copycat Carl | One big job where a single failure redoes everything | Never alone: four of him at once. Fought as one job, a single miss would mean starting all four again | Fan-out, `step.sendEvent()`: one punch for each clone, each its own run with its own retries | |
| 10 | King Queue | Urgent work stuck behind background work | His court got in line first: three courtiers ahead of you and one already in the ring | Priority, `priority: { run }`: the express entrance moves you to the front of the line | It never removes whoever is already in the ring |
| 11 | Batch Cassidy | A service that is costly per call | Charges by the delivery and sends back anything short of a five-pack. One punch at a time would cost you five trips | Batching, `batchEvents: { maxSize, timeout }`: five punches arrive as one order, one run and one write | You wait for the order to fill |
| 12 | S.A.N.T.A. | A judge | Has scored every child on Earth. No single move is known to work on him | Classified until the round | |

### What the player presses, what the run proves, how the round ends

| # | The player presses | The bell reads | The evidence proves | Finish |
|---|---|---|---|---|
| 1 | Only the bell | Ring the bell · throw the punch | `wind-up` ran once across two attempts of `follow-through`; one hit | K.O. |
| 2 | One of two punches (both are on the Permanent Record) | Ring the bell | One attempt although three retries were configured; `onFailure` ran; the parent carried on | Contained: "move thrown out, fight goes on". Cole stays standing |
| 3 | Only the bell | Ring the bell · send the question | Five attempts in the corner's run, one more than the parent has; the parent's invoke ran once | Cleared: "tip secured" |
| 4 | Block or dodge, as the tip said | Ring the bell | What woke the wait, and how long it waited | Cleared: "read him" |
| 5 | The alarm | Ring the bell | A cancelled run ID, and no damage from it | Cleared: "called off" |
| 6 | Only the bell | Ring the bell · throw six | No overlap inside a lane; the last punch sent started while the busy lane still had punches queued | K.O. |
| 7 | JAB, as fast as they like | Ring the bell | Every accepted jab started, at the throttled pace | K.O. |
| 8 | CHARGE, then nothing | Ring the bell | Several events, one run, carrying the last count | K.O. |
| 9 | Only the bell | Ring the bell · split the punch | Four run IDs, one with a second attempt, four results | K.O. |
| 10 | Standard or express. Standard waits behind the whole court and costs the attempt | Ring the bell | The order the runs really started in, with Mike ahead of runs queued before his | K.O. (Mike's entrance finishing is his punch arriving) |
| 11 | PUNCH, five times | Ring the bell | Five events, one run, one write | K.O. |
| 12 | Approve the mystery move, then rate the ending | Ring the bell | The experiment's variant and each score sent | Not named before the round |

### Rules for every line of copy

- An edge that describes what would happen without the technique says "would". Nothing is drawn or claimed that the run does not do: the throttle never drops a tap, and Inngest itself delivers a short batch at the timeout (it is the game that sends a short order back).
- Round 2: the player picks a punch, not a foul. Both choices are already banned. Coach never tells Mike to break a rule.
- Round 3: the four failures belong to Don's office losing the message. The function that retries is still Mike's corner (`coach-corner`); that is the point of invoking it.
- No line before round 12 gives the ending away.
- The one-line pitch is "each of them a production incident wearing gloves", replacing "a workflow primitive wearing gloves".

## Player and support

| Name | Role | Look | Line |
|---|---|---|---|
| Mike Retry | Player | Short, scrappy rookie who boxes in his winter woollies: a bobble hat in blue Fair Isle knit with a turned-up cream brim and a big cream pom, a ginger tuft at the nape, a cranberry scarf with two gold-striped tails down his back, a cream cable-knit jumper, cranberry mittens with a retry arrow on each, and trunks in the same blue Fair Isle as the hat. Seen from behind in the ring; from the front the retry arrow is knitted into the jumper. | "Never give up." |
| Coach Orch | Coach, and the voice of the round 12 experiment | A snowy owl with steel brow tufts that sweep past the head in a V, gold eyes, a dispatcher's headset with the microphone at the beak, a quilted teal vest and a workflow clipboard under one wing. (Until 2026-12-11 an elderly human trainer; the owner approved the owl the same day.) | "Kid, watch your throughput." |
| Ref Scheduler | Referee; throws out banned punches and grants mercy passes | Striped robot referee with a digital clock face and amber accents | "Execution terminated." |

## Coach pep talks for round 12

Two fixed variants, chosen by the experiment. Both end in the same mystery move.

- **classic:** "This is it, kid. Everything you've got. One move. Make it count."
- **warm:** "Look at him, kid. Nobody's hugged that robot in years. You know what to do."

## Per-round lines to write in M2

Each round needs an intro line from the opponent (the taunt), a coach line that hints at the primitive, and a line for the outcome. Draft them alongside the round's presentation work and keep them in one file, `src/ui/lines.ts`.
