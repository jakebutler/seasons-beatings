/**
 * What each opponent teaches. One entry per round: the workflow primitive in
 * plain words, when a developer would reach for it, and how the fight shows
 * it. Static copy, written from docs/WORKFLOW_MATRIX.md and the configs in
 * src/inngest/config.ts. It describes the design of the round, never a run:
 * what actually happened in a run comes from that run's evidence.
 *
 * Nothing here may give away how round 12 ends.
 */

export type Lesson = {
  round: number;
  /** The Inngest API the round exercises, as a developer would type it. */
  api: string;
  /** "Durable steps are…": one sentence a newcomer can repeat. */
  definition: string;
  /** Real-world jobs for the primitive. Two or three, short. */
  useFor: string[];
  /** How the round stages it. */
  inTheRing: string;
  /** What to look at on screen while the round plays. */
  watchFor: string;
  /** The one line to remember, shown once the round is over. */
  takeaway: string;
  /** What the player does in the round, shown before it starts. */
  yourMove: string;
  /** Tale of the tape: who this opponent is. Flavour, not measurements. */
  tape: {
    stance: string;
    signature: string;
    weakness: string;
    bio: string;
  };
};

export const LESSONS: Record<number, Lesson> = {
  1: {
    round: 1,
    api: "step.run()",
    definition:
      "A durable step saves its result the moment it succeeds. If something later fails, the workflow retries from the failure and finished steps never run again.",
    useFor: [
      "Charge a card, then send the receipt, without ever charging twice",
      "Long jobs that must survive a crash or a deploy halfway through",
    ],
    inTheRing:
      "Mike's punch is two steps. The wind-up lands the hit and is saved. The follow-through fails once on purpose and is retried, and the wind-up does not run again.",
    watchFor:
      "The feed shows wind-up finish once, then follow-through fail, retry and pass. The hit counter stays at 1.",
    takeaway: "A retry re-runs the step that failed, not the work already done.",
    yourMove: "Nothing to press. Watch one step fail and only that step run again.",
    tape: {
      stance: "Orthodox, with checkpoints",
      signature: "The Saved Game",
      weakness: "Cannot be hit twice by the same punch",
      bio: "A patchwork nutcracker held together by memory cartridges. Knock him down and he gets up exactly where he left off.",
    },
  },
  2: {
    round: 2,
    api: "NonRetriableError + onFailure",
    definition:
      "Throwing NonRetriableError tells Inngest this can never succeed, so the remaining retries are skipped. The function's onFailure handler then runs once to clean up.",
    useFor: [
      "Bad input, a missing record, a declined card: errors that a retry cannot fix",
      "Telling the user or undoing earlier work as soon as a job is beyond saving",
    ],
    inTheRing:
      "Coach has you throw an illegal move. The child function has three retries configured, but the naughty-list check throws NonRetriableError, so it stops after one attempt and onFailure rings the bell.",
    watchFor:
      "One attempt out of four allowed. The Ref's call appears when onFailure runs, and the main workflow carries on.",
    takeaway: "Not every error deserves a retry. Fail fast, then clean up.",
    yourMove: "Pick an illegal move, either one. The point is how fast it gets thrown out.",
    tape: {
      stance: "Immovable",
      signature: "The Permanent Record",
      weakness: "One illegal move and the Ref ends it on the spot",
      bio: "A coal golem with a warning sign for a heart. He has never once given a second chance, and he is not starting tonight.",
    },
  },
  3: {
    round: 3,
    api: "step.invoke()",
    definition:
      "Invoke calls another function as a step and waits for its result. The function that is called has its own retries and settings; the caller only sees the answer.",
    useFor: [
      "Reusing one function, such as sending an invoice, from many workflows",
      "Putting flaky work behind its own retry budget so it cannot fail the caller",
    ],
    inTheRing:
      "Mike sends the question to Coach's corner. The corner's playbook fails twice and retries by itself, then hands back a tip. Mike's side asked once and waited.",
    watchFor:
      "The retries are the child's, not the parent's: the corner shows three attempts while the invoke step ran once. Remember the tip.",
    takeaway: "Delegate the work and its retries. Wait for one clean answer.",
    yourMove: "Nothing to press. Watch the corner's retries, and remember the tip it returns.",
    tape: {
      stance: "Hands-off",
      signature: "The Circle Back",
      weakness: "Does nothing himself",
      bio: "An elf executive in pinstripes whose many small arms do all the work. He will get back to you once his people have got back to him.",
    },
  },
  4: {
    round: 4,
    api: "step.waitForEvent()",
    definition:
      "Wait for event pauses a run until a matching event arrives or a timeout passes. While it waits it uses no compute at all.",
    useFor: [
      "A human approval, or a customer confirming their email",
      "A webhook from another system that may take minutes or days",
    ],
    inTheRing:
      "Flurry telegraphs a punch and the workflow stops to wait for your answer. Block or dodge: the tip from round 3 says which. Only an answer for this exact prompt wakes it.",
    watchFor:
      "The run sits in a wait until your input arrives. The receipt records what woke it and how long it waited.",
    takeaway: "A workflow can wait for the outside world for as long as it takes.",
    yourMove: "Block or dodge, whichever the tip from round 3 said. Take your time: the workflow waits.",
    tape: {
      stance: "Patient",
      signature: "The Long Pause",
      weakness: "Will wait for the right answer, and only the right answer",
      bio: "A tall snowman with an hourglass where his buttons should be. He has all winter, and he would like you to know it.",
    },
  },
  5: {
    round: 5,
    api: "step.sleep() + cancelOn",
    definition:
      "Sleep pauses a run for a set time. cancelOn stops a run, even one that is asleep, as soon as a matching event arrives.",
    useFor: [
      "A reminder in three days that is called off if the user acts first",
      "An abandoned-cart email that must not send after the order is placed",
    ],
    inTheRing:
      "Snooze starts a haymaker that sleeps for six seconds before it lands. Ring the alarm and the cancel event kills the sleeping run before it wakes.",
    watchFor:
      "The six-second countdown. Cancel in time and the run is marked cancelled with no damage; miss it and the haymaker lands once.",
    takeaway: "Schedule work for later, and keep the power to call it off.",
    yourMove: "Ring the alarm before the six seconds run out.",
    tape: {
      stance: "Horizontal",
      signature: "The Six-Second Haymaker",
      weakness: "A loud alarm clock",
      bio: "A polar bear in lavender pyjamas with pillows for gloves. His best punch needs a nap first, which is the only opening you get.",
    },
  },
  6: {
    round: 6,
    api: "concurrency: { key, limit }",
    definition:
      "A concurrency key limits how many steps run at once for each value of the key. Each customer, account or lane gets its own queue.",
    useFor: [
      "One job at a time per customer, without making other customers wait",
      "Protecting a per-account resource from overlapping writes",
    ],
    inTheRing:
      "Six punches, three for each head. Each head is its own key with a limit of one, so a head takes one punch at a time while the two heads are hit side by side.",
    watchFor:
      "The two lanes below the ring. Bars never overlap inside a lane, but the lanes overlap each other.",
    takeaway: "Serial for each key, parallel across keys.",
    yourMove: "Nothing to press. Watch the two lanes under the ring.",
    tape: {
      stance: "Two heads, one lock",
      signature: "The Turn Taker",
      weakness: "Each head can only do one thing at a time",
      bio: "Two gingerbread heads sharing one body and one padlock. They argue about whose turn it is, and the lock always decides.",
    },
  },
  7: {
    round: 7,
    api: "throttle: { limit, period }",
    definition:
      "Throttling caps how many runs may start in a period. Extra runs are not dropped; they wait in line and start when the pace allows.",
    useFor: [
      "Staying under another service's rate limit",
      "Smoothing a burst of work into a steady stream",
    ],
    inTheRing:
      "Mash the jab as fast as you like. Every tap is accepted, but the jabs are let through at about one a second.",
    watchFor:
      "Taps accepted climbs at once; jabs landed follows at a steady beat. The receipt lists the gaps between starts.",
    takeaway: "Accept everything now, start it at a pace you choose.",
    yourMove: "Mash JAB. You have four seconds and six taps.",
    tape: {
      stance: "Full throttle, regulated",
      signature: "Same-Day Delivery",
      weakness: "Can only take one jab a second, however fast you throw",
      bio: "A reindeer racer with a rocket on his back and a speed limiter he cannot remove. Fast in theory.",
    },
  },
  8: {
    round: 8,
    api: "debounce: { key, period }",
    definition:
      "Debounce waits for a quiet moment and then runs once, with the last event it saw. Everything that arrived earlier is replaced.",
    useFor: [
      "Saving a document after the user stops typing",
      "Reacting once to a storm of webhooks about the same thing",
    ],
    inTheRing:
      "Mash charge, then stop. Each tap resets a two-second timer. Only when you go quiet does one release fire, carrying your last count.",
    watchFor:
      "Charges pile up with nothing happening, then a single release. The receipt shows many events and one run.",
    takeaway: "Many events, one run: wait for quiet and act on the latest.",
    yourMove: "Mash CHARGE a few times, then stop and wait two seconds.",
    tape: {
      stance: "Frantic",
      signature: "The Tangle",
      weakness: "Only reacts once you stop",
      bio: "An octopus wrapped in fairy lights that will not turn on. Every poke makes her start over. Leave her alone for two seconds and see what happens.",
    },
  },
  9: {
    round: 9,
    api: "step.sendEvent() fan-out",
    definition:
      "Fan-out sends several events from one step, and each event starts its own independent run with its own retries.",
    useFor: [
      "Processing every row of an import in parallel",
      "Notifying each subscriber, where one failure must not redo the rest",
    ],
    inTheRing:
      "One step sends four punches, one for each clone. Clone three fails once and retries by itself while the other three are already done.",
    watchFor:
      "Four separate run IDs. One shows a second attempt; the others are untouched by it.",
    takeaway: "Split the work into runs that fail and retry on their own.",
    yourMove: "Nothing to press. Watch four runs start from one step.",
    tape: {
      stance: "Plural",
      signature: "Some Assembly Required",
      weakness: "Every copy has to be beaten separately, and can be",
      bio: "An enchanted toy soldier who is never alone for long. Hit one and three more are already marching in.",
    },
  },
  10: {
    round: 10,
    api: "priority: { run }",
    definition:
      "Priority is an expression that lets some waiting runs start before others. It reorders the queue; it never interrupts a run that has already started.",
    useFor: [
      "Paying customers ahead of the free tier",
      "Interactive requests ahead of background batch work",
    ],
    inTheRing:
      "The ring takes one entrant at a time. A blocker is already inside and three courtiers are queued ahead of Mike. Choose express and Mike's entrance jumps the queue.",
    watchFor:
      "The queue strip. The order shown is the order the runs really started, whichever way it went.",
    takeaway: "When work must queue, decide who goes first.",
    yourMove: "Choose the standard entrance or the express lane.",
    tape: {
      stance: "Entitled",
      signature: "The Express Lane",
      weakness: "Anyone with a higher priority",
      bio: "A mouse king in a burgundy robe who has never waited for anything. Tonight there is a queue, and he is not at the front of it.",
    },
  },
  11: {
    round: 11,
    api: "batchEvents: { maxSize, timeout }",
    definition:
      "Batching collects events and gives them to a single run together, once the batch is full or a timeout passes.",
    useFor: [
      "One bulk database write instead of hundreds of small ones",
      "Grouping calls to an API that charges per request",
    ],
    inTheRing:
      "Cassidy only wraps in fives. Throw five punches: five events arrive, and one run receives all of them and applies them in one write.",
    watchFor:
      "The order form filling to five, then one run. The receipt counts events, runs and writes.",
    takeaway: "Many events in, one run and one write out.",
    yourMove: "Throw five punches. The window is eight seconds.",
    tape: {
      stance: "Bulk only",
      signature: "The Five-Pack",
      weakness: "Fill the order form and he has to take the lot",
      bio: "A gift-wrapping robot cowboy with a strict minimum order. He does nothing by ones.",
    },
  },
  12: {
    round: 12,
    api: "group.experiment() + step.score()",
    definition:
      "An experiment picks one variant of a step for each run and records which. Scores attach what really happened afterwards, so variants can be compared on results.",
    useFor: [
      "Testing two prompts or two models for an AI agent on live traffic",
      "Measuring a change by its outcome instead of by opinion",
    ],
    inTheRing:
      "An experiment chooses which pep talk Coach gives you. Then you approve the ultimate move. One score is sent straight away and another waits for your verdict on the ending.",
    watchFor:
      "The variant label on Coach's line, and the scores recorded on the receipt.",
    takeaway: "Try variants on real runs and let the scores decide.",
    yourMove: "Read the pep talk, then approve the mystery move.",
    tape: {
      stance: "Statistically significant",
      signature: "The Final Evaluation",
      weakness: "Classified",
      bio: "A ceramic robot Santa with a championship belt and a visor that has scored every child on Earth. Nobody has beaten him. Nobody is sure what beating him looks like.",
    },
  },
};

export function lessonFor(round: number): Lesson | null {
  return LESSONS[round] ?? null;
}
