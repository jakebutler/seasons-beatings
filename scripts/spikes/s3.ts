import { spikeSyncClear, spikeSyncRead, spikeSyncWait } from "../../src/inngest/spikes/sync";
import { s3Cancel, s3Requested } from "../../src/inngest/spikes/events";
import {
  getEventRuns,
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
  const id = trialId("s3");
  const windupId = `windup-${id}`;
  spikeSyncClear(`s3:${id}:sleeping`);
  spikeSyncClear(`s3:${id}:landed`);
  spikeSyncClear("s3:listener");

  console.log(`S3 cancelOn + function.cancelled (${mode}) trial=${id}`);
  const { ids } = await client.send(
    s3Requested.create({ trialId: id, windupId }),
  );
  const eventId = ids[0]!;

  await spikeSyncWait(`s3:${id}:sleeping`, 30_000);
  await sleep(500); // ensure cancelOn is registered

  const { ids: cancelIds } = await client.send(
    s3Cancel.create({ trialId: id, windupId }),
  );
  console.log("cancel event", cancelIds[0]);

  let listener: unknown = null;
  try {
    listener = (await spikeSyncWait("s3:listener", 30_000)).value;
  } catch {
    listener = null;
  }

  const landed = spikeSyncRead(`s3:${id}:landed`);

  // Parent sleeping run should end cancelled
  let sleepRun = null;
  try {
    sleepRun = await waitForEventRun(mode, eventId, {
      timeoutMs: 45_000,
      accept: (r) =>
        ["CANCELLED", "CANCELED", "COMPLETED", "FAILED"].includes(r.status),
    });
  } catch (e) {
    console.warn("sleep run poll", e);
    const runs = await getEventRuns(mode, eventId);
    sleepRun = runs[0] ?? null;
  }

  // Did the filtered listener produce a run? Probe cancel-related sync.
  printJson("S3 answer", {
    question:
      "Does inngest/function.cancelled fire for cancelOn, carry original event, accept function id filter?",
    mode,
    trialId: id,
    eventId,
    cancelEventId: cancelIds[0],
    sleepRunStatus: sleepRun?.status ?? null,
    landed: landed !== null,
    listenerFired: listener !== null,
    listenerPayload: listener,
  });
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
