# Character roster

Prepend the master prompt in [ART_DIRECTION](ART_DIRECTION.md) to each look below. Generate the canonical sheet first and use it as the reference image for every pose.

Three names changed on 2026-12-09. Fatal Frank became Cole Hardstop, because two Franks in a row confused the roster. Frosty the Listener became Flurry the Listener and Turbo Rudy became Turbo Dasher, to keep clear of existing holiday characters.

## Opponents

| # | Name | Primitive | Look | Taunt |
|---|---|---|---|---|
| 1 | Frank N. Checkpoint | Durable steps | Patchwork bronze and evergreen mechanical nutcracker, memory cartridges slotted into his back, repaired seams | "They don't make 'em durable like me anymore." |
| 2 | Cole Hardstop | Fail fast | Huge charcoal coal golem, glowing cranberry cracks, a warning emblem on his chest | "You've been permanently naughty." |
| 3 | Don Delegato | Invoke | Corporate elf executive in a purple pinstripe robe, with several tiny assistant arms doing his work | "I'll circle back with my elves." |
| 4 | Flurry the Listener | Wait for event | Tall, patient snowman with a teal scarf, ivory gloves and an hourglass motif | "I'm listening. Take your time." |
| 5 | Snooze Bruise | Sleep and cancel | Sleepy polar bear in lavender pajamas with pillow gloves and a large alarm clock | "Wake me up after the holidays." |
| 6 | Mutex Twins | Concurrency keys | Two gingerbread heads sharing one body, one iced red and one green, a padlock on the chest | "It's my turn on the worker!" |
| 7 | Turbo Dasher | Throttling | Reindeer racer in goggles with a rocket cooling backpack and lime gloves | "Same-day delivery. Eventually." |
| 8 | Mash Kraken | Debounce | Magenta octopus tangled in holiday lights that will not turn on, blue gloves, frantic eyes | "WHY WON'T THEY TURN ON?!" |
| 9 | Copycat Carl | Fan-out | Icy cyan enchanted toy soldier with a branching emblem and faint duplicate outlines | "Some assembly required. In parallel." |
| 10 | King Queue | Priority | Pompous mouse king in a burgundy robe and gold crown with jewelled gloves | "I paid for express shipping!" |
| 11 | Batch Cassidy | Batching | Rust-orange gift-wrapping robot cowboy with a transparent energy chamber and hydraulic gloves | "Minimum order quantity: five." |
| 12 | S.A.N.T.A. | Agent evals | White ceramic robotic Santa with obsidian joints, violet circuits, an expressive visor and a championship belt | "Your holiday spirit score is statistically insignificant." |

## Player and support

| Name | Role | Look | Line |
|---|---|---|---|
| Mike Retry | Player | Scrappy, short rookie with cranberry gloves marked with retry arrows, navy shorts and an ivory knitted scarf. Seen from behind in the ring. | "Never give up." |
| Coach Orch | Coach, and the voice of the round 12 experiment | Elderly trainer with a gray mustache, teal tracksuit and a workflow clipboard | "Kid, watch your throughput." |
| Ref Scheduler | Referee; disqualifies illegal moves and grants mercy passes | Striped robot referee with a digital clock face and amber accents | "Execution terminated." |

## Coach pep talks for round 12

Two fixed variants, chosen by the experiment. Both end in the same mystery move.

- **classic:** "This is it, kid. Everything you've got. One move. Make it count."
- **warm:** "Look at him, kid. Nobody's hugged that robot in years. You know what to do."

## Per-round lines to write in M2

Each round needs an intro line from the opponent (the taunt), a coach line that hints at the primitive, and a line for the outcome. Draft them alongside the round's presentation work and keep them in one file, `src/ui/lines.ts`.
