import { spikeSyncClear, spikeSyncWait } from "../../src/inngest/spikes/sync";
import { s6BatchRequested, s6DebounceRequested } from "../../src/inngest/spikes/events";
import { makeClient, parseMode, printJson, sleep, trialId } from "./_lib";

async function main() {
  const mode = parseMode();
  const client = makeClient(mode);
  const id = trialId("s6");
  const debounceKey = `deb-${id}`;
  const batchKey = `bat-${id}`;

  spikeSyncClear(`s6:debounce:${debounceKey}`);
  spikeSyncClear(`s6:batch:${batchKey}`);

  console.log(`S6 debounce + batch (${mode}) trial=${id}`);

  // Debounce: 5 rapid events, expect one run with n=5 (last)
  const debounceSendAt: number[] = [];
  for (let n = 1; n <= 5; n++) {
    debounceSendAt.push(Date.now());
    await client.send(
      s6DebounceRequested.create({ trialId: id, key: debounceKey, n }),
    );
    await sleep(100);
  }
  const debounced = await spikeSyncWait<{
    n: number;
    at: number;
  }>(`s6:debounce:${debounceKey}`, 20_000);

  // Debounce timeout path: keep poking for > timeout (8s) with period 2s
  // Skip full timeout exercise to save time; period behaviour is the main ask.
  // Batch: send 5 events quickly under one key
  for (let n = 1; n <= 5; n++) {
    await client.send(
      s6BatchRequested.create({ trialId: id, key: batchKey, n }),
    );
  }
  const batched = await spikeSyncWait<{
    count: number;
    ns: number[];
    at: number;
  }>(`s6:batch:${batchKey}`, 20_000);

  // Second batch key to confirm key isolation: 2 events should wait for timeout or stay open
  const batchKey2 = `bat2-${id}`;
  spikeSyncClear(`s6:batch:${batchKey2}`);
  await client.send(
    s6BatchRequested.create({ trialId: id, key: batchKey2, n: 1 }),
  );
  await client.send(
    s6BatchRequested.create({ trialId: id, key: batchKey2, n: 2 }),
  );
  const batchedPartial = await spikeSyncWait<{
    count: number;
    ns: number[];
  }>(`s6:batch:${batchKey2}`, 15_000);

  printJson("S6 answer", {
    question:
      "Do debounce with key+timeout and batchEvents with key behave the same on Dev Server and Cloud?",
    mode,
    debounce: {
      eventsSent: 5,
      sendSpanMs: debounceSendAt[4]! - debounceSendAt[0]!,
      runN: debounced.value.n,
      ranAt: debounced.value.at,
      expectedLastN: 5,
    },
    batchFull: {
      count: batched.value.count,
      ns: batched.value.ns,
      expectedCount: 5,
    },
    batchPartialTimeout: {
      count: batchedPartial.value.count,
      ns: batchedPartial.value.ns,
      note: "2 events under maxSize 5 should flush on 5s timeout",
    },
  });
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
