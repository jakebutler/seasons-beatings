import { spikeSyncClear, spikeSyncRead, spikeSyncWait } from "../../src/inngest/spikes/sync";
import { s8Reacted, s8Requested } from "../../src/inngest/spikes/events";
import {
  getEventRuns,
  getRun,
  makeClient,
  parseMode,
  printJson,
  sleep,
  trialId,
  waitForEventRun,
} from "./_lib";

async function main() {
  const mode = parseMode();
  const client = makeClient(mode);
  const id = trialId("s8");
  spikeSyncClear(`s8:${id}:variant`);
  spikeSyncClear(`s8:${id}:parent-done`);
  spikeSyncClear(`s8:${id}:scorer-started`);
  spikeSyncClear(`s8:${id}:scorer-done`);
  spikeSyncClear(`s8:${id}:deferred`);

  console.log(`S8 experiment/score/defer (${mode}) trial=${id}`);
  const { ids } = await client.send(s8Requested.create({ trialId: id }));
  const eventId = ids[0]!;

  const parentDone = await spikeSyncWait(`s8:${id}:parent-done`, 60_000);
  const parentRunAtDone = await waitForEventRun(mode, eventId, {
    timeoutMs: 60_000,
    accept: (r) =>
      ["COMPLETED", "FAILED", "CANCELLED", "RUNNING", "QUEUED"].includes(
        r.status,
      ) && Boolean(spikeSyncRead(`s8:${id}:parent-done`)),
  }).catch(() => null);

  // Snapshot parent status immediately after parent-done sync (before reaction)
  await sleep(500);
  const runsBeforeReaction = await getEventRuns(mode, eventId);
  const parentBefore = runsBeforeReaction[0]
    ? await getRun(mode, runsBeforeReaction[0].runId)
    : null;

  // Wait a bit, then send reaction so deferred scorer can finish
  await sleep(1500);
  const scorerStarted = spikeSyncRead(`s8:${id}:scorer-started`);

  await client.send(s8Reacted.create({ trialId: id, loved: true }));

  let scorerDone: unknown = null;
  try {
    scorerDone = (await spikeSyncWait(`s8:${id}:scorer-done`, 60_000)).value;
  } catch {
    scorerDone = null;
  }

  await sleep(1000);
  const runsAfter = await getEventRuns(mode, eventId);
  const parentAfter = runsAfter[0]
    ? await getRun(mode, runsAfter[0].runId)
    : null;

  printJson("S8 answer", {
    question:
      "Do group.experiment, step.score, defer, createScorer work on free plan? Does pending deferred score delay/disturb parent?",
    mode,
    trialId: id,
    eventId,
    parentOutput: parentDone.value,
    parentStatusSoonAfterReturn: parentBefore?.status ?? parentRunAtDone?.status,
    parentStatusAfterScorer: parentAfter?.status,
    scorerStartedBeforeReaction: scorerStarted !== null,
    scorerStartedAt: scorerStarted?.at ?? null,
    scorerDone,
    note: "Owner must confirm experiment/score visibility in the Cloud dashboard UI; API fields above are what we observed.",
  });
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
