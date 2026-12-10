import { spikeSyncClear, spikeSyncWait } from "../../src/inngest/spikes/sync";
import { s4Answered, s4Requested } from "../../src/inngest/spikes/events";
import { makeClient, parseMode, printJson, sleep, trialId, waitForEventRun } from "./_lib";

async function main() {
  const mode = parseMode();
  const client = makeClient(mode);
  const id = trialId("s4");
  const promptId = `prompt-${id}`;
  spikeSyncClear(`s4:${id}:open`);
  spikeSyncClear(`s4:${id}:result`);

  console.log(`S4 waitForEvent if-literal (${mode}) trial=${id}`);
  const { ids } = await client.send(
    s4Requested.create({ trialId: id, promptId }),
  );
  const eventId = ids[0]!;

  await spikeSyncWait(`s4:${id}:open`, 30_000);
  await sleep(1000); // past registration gap

  // Matching answer
  await client.send(
    s4Answered.create({ trialId: id, promptId, choice: "block" }),
  );

  const result = await spikeSyncWait(`s4:${id}:result`, 30_000);
  const run = await waitForEventRun(mode, eventId, { timeoutMs: 30_000 });

  // Negative control: wrong promptId should not match (separate trial)
  const id2 = trialId("s4b");
  const promptId2 = `prompt-${id2}`;
  spikeSyncClear(`s4:${id2}:open`);
  spikeSyncClear(`s4:${id2}:result`);
  const { ids: ids2 } = await client.send(
    s4Requested.create({ trialId: id2, promptId: promptId2 }),
  );
  await spikeSyncWait(`s4:${id2}:open`, 30_000);
  await sleep(1000);
  await client.send(
    s4Answered.create({
      trialId: id2,
      promptId: "wrong-prompt-id",
      choice: "dodge",
    }),
  );
  await sleep(3000);
  // Send the correct one so the function can finish
  await client.send(
    s4Answered.create({ trialId: id2, promptId: promptId2, choice: "dodge" }),
  );
  const result2 = await spikeSyncWait(`s4:${id2}:result`, 30_000);

  printJson("S4 answer", {
    question: "Does waitForEvent accept if comparing async.data to a literal?",
    mode,
    matchingTrial: { trialId: id, eventId, result: result.value, runStatus: run.status },
    wrongThenRight: { trialId: id2, eventId: ids2[0], result: result2.value },
  });
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
