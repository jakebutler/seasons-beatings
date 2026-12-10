import { spikeSyncClear, spikeSyncWait } from "../../src/inngest/spikes/sync";
import { s2Requested } from "../../src/inngest/spikes/events";
import { makeClient, parseMode, printJson, trialId, waitForEventRun } from "./_lib";

async function main() {
  const mode = parseMode();
  const client = makeClient(mode);
  const id = trialId("s2");
  spikeSyncClear(`s2:${id}:onFailure`);
  spikeSyncClear(`s2:${id}:parent-caught`);
  spikeSyncClear(`s2:${id}:child-threw`);

  console.log(`S2 invoke NonRetriableError (${mode}) trial=${id}`);
  const { ids } = await client.send(s2Requested.create({ trialId: id }));
  const eventId = ids[0]!;

  const childThrew = await spikeSyncWait(`s2:${id}:child-threw`, 45_000);
  const parentCaught = await spikeSyncWait<{
    errorShape: Record<string, unknown>;
  }>(`s2:${id}:parent-caught`, 45_000);

  let onFailure: unknown = null;
  try {
    onFailure = (await spikeSyncWait(`s2:${id}:onFailure`, 20_000)).value;
  } catch {
    onFailure = null;
  }

  const run = await waitForEventRun(mode, eventId, { timeoutMs: 60_000 });

  printJson("S2 answer", {
    question:
      "Is failed step.invoke of NonRetriableError child catchable, and does onFailure run?",
    mode,
    trialId: id,
    eventId,
    childThrewAt: childThrew.at,
    parentCaught: true,
    errorShape: parentCaught.value.errorShape,
    onFailureRan: onFailure !== null,
    onFailurePayload: onFailure,
    runStatus: run.status,
    runOutput: run.output,
  });
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
