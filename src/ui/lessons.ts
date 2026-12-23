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
  /**
   * The complaint on this day's door of the 12 Days of Workflows, word for
   * word. Each opponent is that complaint with gloves on.
   */
  door: string;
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
    door: "My LLM call failed and took the whole request down with it.",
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
      "Step 1 is saved. Step 2 fails, then runs again on its own. The hit counter stays at 1.",
    takeaway: "A retry re-runs the step that failed, not the work already done.",
    yourMove: "Ring the bell to throw the punch. One hit is all he gets, whatever fails after it.",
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
    door: "Stop retrying things that are never going to work.",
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
      "Four attempts allowed, one used, three skipped. onFailure runs once, and the main workflow carries on.",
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
    door: "My flakiest API is setting the rules for my whole workflow.",
    bellAction: "send the question",
    api: "step.invoke()",
    definition:
      "Invoke calls another function as a step and waits for its result. That function brings its own retries, so a flaky service no longer sets the limits for the workflow that needs it.",
    useFor: [
      "Reusing one function, such as sending an invoice, from many workflows",
      "Giving a flaky API a bigger retry budget than the workflow around it",
    ],
    inTheRing:
      "Don's office loses the message four times. Mike's own steps only get four attempts, so asking directly would end the fight. His corner is a separate function with ten retries: it keeps asking and gets an answer on the fifth try.",
    watchFor:
      "The corner's tries go past the mark where Mike's own would run out, and Mike has still asked once. Remember the tip.",
    takeaway: "Give the flaky part its own function, and its own patience.",
    yourMove: "Ring the bell to send the question. Count the tries, and remember the tip.",
    tape: {
      stance: "Hands-off",
      signature: "The Circle Back",
      edge: "Nothing reaches him except through his office, and his office loses four messages before it answers. Four is all the attempts Mike has.",
      answer: "step.invoke(): hand the question to your corner, a separate function with ten retries of its own. You ask once and get one clean answer.",
      bio: "An elf executive in pinstripes whose many small arms do all the work. He will get back to you once his people have got back to him.",
    },
  },
  4: {
    round: 4,
    door: "I need a human to say yes before this goes out.",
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
      "The run stops and nothing polls. Take as long as you like: only your answer wakes it, and the receipt says how long it waited.",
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
    door: "Send this on Christmas morning, unless they cancel.",
    api: "step.sleepUntil() + cancelOn",
    definition:
      "Sleep until pauses a run until a date you choose. cancelOn stops a run, even one that is asleep, as soon as a matching event arrives.",
    useFor: [
      "A reminder in three days that is called off if the user acts first",
      "An abandoned-cart email that must not send after the order is placed",
    ],
    inTheRing:
      "Snooze schedules a haymaker for six seconds from now, and its run goes to sleep until then. Ring the alarm and the cancel event ends that run before it wakes.",
    watchFor:
      "The countdown to the landing time. Cancel before it and the run ends in its sleep with no damage. Miss it and the haymaker lands on schedule.",
    takeaway: "Schedule work for later, and keep the power to call it off.",
    yourMove: "Ring the alarm before the six seconds run out.",
    tape: {
      stance: "Horizontal",
      signature: "The Six-Second Haymaker",
      edge: "A haymaker that is already scheduled: it lands in six seconds whether you still want it or not.",
      answer: "step.sleepUntil() and cancelOn: one event calls off a run that is asleep, before it wakes.",
      bio: "A polar bear in lavender pyjamas with pillows for gloves. His best punch needs a nap first, which is the only opening you get.",
    },
  },
  6: {
    round: 6,
    door: "One customer sent 20 cards and now everyone else is waiting.",
    bellAction: "throw six",
    api: "concurrency: { key, limit }",
    definition:
      "A concurrency key limits how many runs execute at once for each value of the key. Each customer, account or lane gets its own queue.",
    useFor: [
      "One job at a time per customer, without making other customers wait",
      "Protecting a per-account resource from overlapping writes",
    ],
    inTheRing:
      "Five punches for the left head, then one for the right, sent last. Each head is its own key with a limit of one, so the left head takes its five one at a time while the right head's punch starts straight away.",
    watchFor:
      "The last punch sent does not wait behind the five in front of it. One busy lane, one quiet lane, no shared line.",
    takeaway: "One busy key never holds up the others.",
    yourMove: "Ring the bell to throw six punches. See how long the quiet head has to wait.",
    tape: {
      stance: "Two heads, one lock",
      signature: "The Turn Taker",
      edge: "Two heads, one very greedy. The left one lines up five punches, and in a single line the right one's would be stuck behind them all.",
      answer: "A concurrency key (concurrency: { key, limit }): one punch at a time for each head, and a separate line for each.",
      bio: "Two gingerbread heads sharing one body and one padlock. They argue about whose turn it is, and the lock always decides.",
    },
  },
  7: {
    round: 7,
    door: "The image API is rate-limiting us, and our retries make it worse.",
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
      "Your taps pile up at once. The jabs go through one at a time, about a second apart, and none are dropped.",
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
    door: "Users smash the regenerate button and we pay for every click.",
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
      "Taps pile up and nothing runs. Stop for two seconds and a single release fires with your last tap.",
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
    door: "Our bulk send failed halfway and 24 people got the card twice.",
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
      "Four runs from one step. One of them misses and goes again; the three that landed are not thrown twice.",
    takeaway: "Split the work into runs that fail and retry on their own.",
    yourMove: "Ring the bell to split the punch. One will miss. See who has to throw again.",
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
    door: "Paying customers are stuck behind free-tier traffic.",
    api: "priority: { run }",
    definition:
      "Priority is an expression that lets some waiting runs start before others. It reorders the queue; it never interrupts a run that has already started.",
    useFor: [
      "Paying customers ahead of the free tier",
      "Interactive requests ahead of background batch work",
    ],
    inTheRing:
      "The ring takes one entrant at a time. One is already inside and three courtiers joined the line before Mike. Express gives his run a priority of 100, which counts as joining the line 100 seconds earlier. Standard means waiting behind everyone and trying again.",
    watchFor:
      "Mike joins the line last. With express he goes in ahead of three courtiers, and the one already in the ring is left alone.",
    takeaway: "When work must queue, decide who goes first.",
    yourMove: "Pick an entrance. Three courtiers got here before you.",
    tape: {
      stance: "Entitled",
      signature: "The Express Lane",
      edge: "His court got in line first: three courtiers ahead of you and one already in the ring.",
      answer: "Priority (priority: { run }): the express entrance moves you ahead of everyone still waiting.",
      catch: "It never removes whoever is already in the ring.",
      bio: "A mouse king in a burgundy robe. His court got to the queue before you.",
    },
  },
  11: {
    round: 11,
    door: "We’re paying for 120 database writes that could be three.",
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
      "The order form fills to five, then one run takes the lot in a single write.",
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
    door: "We changed the prompt. Is it actually better?",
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
      "Which pep talk you got, and the scores attached to it afterwards. One run proves nothing; a season of them does.",
    takeaway: "Stop arguing about the prompt. Run both and score what happens.",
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
