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
  /** What ringing the bell starts, for rounds with nothing else to press. */
  bellAction?: string;
  /** Tale of the tape: who this opponent is. Flavour, not measurements. */
  tape: {
    stance: string;
    signature: string;
    edge: string;
    answer: string;
    catch?: string;
    bio: string;
  };
};

export const LESSONS: Record<number, Lesson> = {
  1: {
    round: 1,
    bellAction: "throw the punch",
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
    yourMove: "Ring the bell to throw the punch. Watch only the failed step run again.",
    tape: {
      stance: "Orthodox, with checkpoints",
      signature: "The Saved Game",
      edge: "Falls apart mid-fight and makes you start over. Without a save, the punch you already landed would be thrown again.",
      answer: "Durable steps, step.run(): the wind-up is saved when it lands. Only the follow-through is retried, so the hit counts once.",
      bio: "A patchwork nutcracker held together by memory cartridges. He falls apart halfway through a fight.",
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
      "Cole has banned both punches. The check throws NonRetriableError, so the child stops after one attempt and onFailure runs.",
    watchFor:
      "One attempt out of four allowed. The Ref's call appears when onFailure runs, and the main workflow carries on.",
    takeaway: "Not every error deserves a retry. Fail fast, then clean up.",
    yourMove: "Pick your punch. Cole has banned both.",
    tape: {
      stance: "Immovable",
      signature: "The Permanent Record",
      edge: "Every punch is already on his Permanent Record. Throw it four times and it is refused four times. Trying again only wears you out.",
      answer: "NonRetriableError and onFailure: call a lost cause after one attempt, let the cleanup run once, and keep the tournament going.",
      catch: "You do not win this one. You lose it quickly.",
      bio: "A coal golem with a warning sign for a heart. He has never once given a second chance, and he is not starting tonight.",
    },
  },
  3: {
    round: 3,
    bellAction: "send the question",
    api: "step.invoke()",
    definition:
      "Invoke calls another function as a step and waits for its result. The function that is called has its own retries and settings; the caller only sees the answer.",
    useFor: [
      "Reusing one function, such as sending an invoice, from many workflows",
      "Giving flaky work its own retry budget before the caller handles a failure",
    ],
    inTheRing:
      "Mike's corner has to go through Don's office, which loses the message twice. The corner retries on its own and returns a tip. Mike asked once and waited.",
    watchFor:
      "The retries are the child's, not the parent's: the corner shows three attempts while the invoke step ran once. Remember the tip.",
    takeaway: "Delegate the work and its retries. Wait for one clean answer.",
    yourMove: "Ring the bell to send the question. Watch the corner retry and remember the tip.",
    tape: {
      stance: "Hands-off",
      signature: "The Circle Back",
      edge: "Nothing reaches him except through his office, and his office loses the message twice before it answers.",
      answer: "step.invoke(): hand the question to your corner as its own function with its own retries. You ask once and get one clean answer.",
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
    takeaway: "A workflow can wait for the outside world until an answer arrives or time runs out.",
    yourMove: "Block or dodge, whichever the tip from round 3 said. Take your time: the workflow waits.",
    tape: {
      stance: "Patient",
      signature: "The Long Pause",
      edge: "Telegraphs, then waits you out. Whoever keeps checking burns out first.",
      answer: "step.waitForEvent(): the workflow stops and uses no compute while it waits. Only an answer to this exact prompt wakes it.",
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
      edge: "A haymaker that is already scheduled: it lands in six seconds whether you still want it or not.",
      answer: "step.sleep() and cancelOn: one event calls off a run that is asleep, before it wakes.",
      bio: "A polar bear in lavender pyjamas with pillows for gloves. His best punch needs a nap first, which is the only opening you get.",
    },
  },
  6: {
    round: 6,
    bellAction: "throw six",
    api: "concurrency: { key, limit }",
    definition:
      "A concurrency key limits how many runs execute at once for each value of the key. Each customer, account or lane gets its own queue.",
    useFor: [
      "One job at a time per customer, without making other customers wait",
      "Protecting a per-account resource from overlapping writes",
    ],
    inTheRing:
      "Six punches, three for each head. Each head is its own key with a limit of one, so a head takes one punch at a time while the two heads are hit side by side.",
    watchFor:
      "The two lanes below the ring. Bars never overlap inside a lane, but the lanes overlap each other.",
    takeaway: "Serial for each key, parallel across keys.",
    yourMove: "Ring the bell to throw six punches. Watch the two lanes under the ring.",
    tape: {
      stance: "Two heads, one lock",
      signature: "The Turn Taker",
      edge: "Two heads on one body. Hit a head that is still taking a punch and the two punches would collide.",
      answer: "A concurrency key (concurrency: { key, limit }): one punch at a time for each head, both heads at once.",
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
      edge: "Takes one hit a second and no more. A faster flurry would bounce off him.",
      answer: "Throttle (throttle: { limit, period }): every tap is accepted and lined up, then thrown at the pace he can take.",
      catch: "You cannot make it faster.",
      bio: "A reindeer racer with a rocket on his back. He takes hits at his own pace.",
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
      edge: "Every poke makes her start over. Keep poking and nothing ever finishes.",
      answer: "Debounce (debounce: { key, period }): go quiet for two seconds and one release fires, carrying your last count.",
      catch: "Nothing happens until you stop.",
      bio: "An octopus wrapped in fairy lights that will not turn on. Every poke makes her start over. Leave her alone for two seconds and see what happens.",
    },
  },
  9: {
    round: 9,
    bellAction: "split the punch",
    api: "step.sendEvent() fan-out",
    definition:
      "Fan-out sends several events from one step, and each event starts its own independent run with its own retries.",
    useFor: [
      "Processing every row of an import in parallel",
      "Notifying each subscriber, where one failure must not redo the rest",
    ],
    inTheRing:
      "One step sends four punches, one for each clone. Clone three fails once and retries by itself without redoing the others.",
    watchFor:
      "Four separate run IDs. One shows a second attempt; the others are untouched by it.",
    takeaway: "Split the work into runs that fail and retry on their own.",
    yourMove: "Ring the bell to split the punch. Watch four runs start from one step.",
    tape: {
      stance: "Plural",
      signature: "Some Assembly Required",
      edge: "Never alone: four of him at once. Fought as one job, a single miss would mean starting all four again.",
      answer: "step.sendEvent() fan-out: one punch for each clone, each its own run with its own retries.",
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
      "The ring takes one entrant at a time. A blocker is already inside and three courtiers are queued ahead of Mike. Choose express and Mike's entrance moves ahead of the courtiers still waiting.",
    watchFor:
      "The queue strip. The order shown is the order the runs really started, whichever way it went.",
    takeaway: "When work must queue, decide who goes first.",
    yourMove: "Choose the standard entrance or the express lane.",
    tape: {
      stance: "Entitled",
      signature: "The Express Lane",
      edge: "His court got in line first: three courtiers ahead of you and one already in the ring.",
      answer: "Priority (priority: { run }): the express entrance moves you to the front of the line.",
      catch: "It never removes whoever is already in the ring.",
      bio: "A mouse king in a burgundy robe. His court got to the queue before you.",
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
      "Cassidy sends short orders back. Throw five punches: one run receives all five events and applies them in one write.",
    watchFor:
      "The order form filling to five, then one run. The receipt counts events, runs and writes.",
    takeaway: "Many events in, one run and one write out.",
    yourMove: "Throw five punches. The window is eight seconds.",
    tape: {
      stance: "Bulk only",
      signature: "The Five-Pack",
      edge: "Charges by the delivery and sends back anything short of a five-pack. One punch at a time would cost you five trips.",
      answer: "Batching (batchEvents: { maxSize, timeout }): five punches arrive as one order, one run and one write.",
      catch: "You wait for the order to fill.",
      bio: "A gift-wrapping robot cowboy who charges by the delivery and sends short orders back.",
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
      edge: "Has scored every child on Earth. No single move is known to work on him.",
      answer: "Classified",
      bio: "A ceramic robot Santa with a championship belt and a visor that has scored every child on Earth. Nobody has beaten him. Nobody is sure what beating him looks like.",
    },
  },
};

export function lessonFor(round: number): Lesson | null {
  return LESSONS[round] ?? null;
}
