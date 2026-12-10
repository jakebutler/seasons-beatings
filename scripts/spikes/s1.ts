import { spikeSyncClear, spikeSyncWait } from "../../src/inngest/spikes/sync";
import { s1Requested } from "../../src/inngest/spikes/events";
import {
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
  const id = trialId("s1");
  spikeSyncClear(`s1:${id}:threw`);
  spikeSyncClear(`s1:${id}:ok`);

  console.log(`S1 RetryAfterError (${mode}) trial=${id}`);
  const { ids } = await client.send(s1Requested.create({ trialId: id }));
  const eventId = ids[0]!;
  console.log("event", eventId);

  const threw = await spikeSyncWait<{ at: number }>(`s1:${id}:threw`, 30_000);
  const ok = await spikeSyncWait<{ at: number; attempt: number }>(
    `s1:${id}:ok`,
    30_000,
  );
  const gapMs = ok.value.at - threw.value.at;

  // Also wait for terminal run; REST may flap while retrying
  await sleep(500);
  let run = null;
  try {
    run = await waitForEventRun(mode, eventId, { timeoutMs: 30_000 });
  } catch (e) {
    console.warn("run poll:", e);
  }

  const answer = {
    question: "Does RetryAfterError with 1000ms retry in about a second?",
    mode,
    trialId: id,
    eventId,
    threwAt: threw.value.at,
    okAt: ok.value.at,
    retryGapMs: gapMs,
    successAttempt: ok.value.attempt,
    runStatus: run?.status ?? null,
    runOutput: run?.output ?? null,
  };
  printJson("S1 answer", answer);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
