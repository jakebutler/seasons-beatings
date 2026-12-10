import { spikeSyncClear, spikeSyncWait } from "../../src/inngest/spikes/sync";
import { s9Requested } from "../../src/inngest/spikes/events";
import { makeClient, parseMode, printJson, trialId, waitForEventRun } from "./_lib";

async function runMode(
  mode: ReturnType<typeof parseMode>,
  checkpointMode: "checkpoint" | "plain",
) {
  const client = makeClient(mode);
  const id = trialId(`s9-${checkpointMode}`);
  spikeSyncClear(`s9:${id}:result`);
  const { ids } = await client.send(
    s9Requested.create({ trialId: id, mode: checkpointMode }),
  );
  const result = await spikeSyncWait<{
    meanGapMs: number;
    minGapMs: number;
    maxGapMs: number;
    gapsMs: number[];
    checkpointing: boolean;
  }>(`s9:${id}:result`, 60_000);
  const run = await waitForEventRun(mode, ids[0]!, { timeoutMs: 60_000 });
  return { trialId: id, eventId: ids[0], runStatus: run.status, ...result.value };
}

async function main() {
  const mode = parseMode();
  console.log(`S9 step latency (${mode})`);
  console.log(
    "Note: Vercel deploy is forbidden for this task; measuring on this host only.",
  );

  const checkpoint = await runMode(mode, "checkpoint");
  const plain = await runMode(mode, "plain");

  printJson("S9 answer", {
    question:
      "What is per-step latency on Vercel with checkpointing on, and is maxRuntime needed?",
    mode,
    vercel: "not run (no Vercel deploy allowed for spikes)",
    checkpoint,
    plain,
  });
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
