import { connect } from "inngest/connect";
import { Inngest } from "inngest";
import { loadCloudKeys } from "./_lib";

async function main() {
  const { eventKey, signingKey } = loadCloudKeys();
  process.env.INNGEST_EVENT_KEY = eventKey;
  process.env.INNGEST_SIGNING_KEY = signingKey;
  delete process.env.INNGEST_DEV;

  const client = new Inngest({
    id: "seasons-beatings-spikes",
    eventKey,
  });

  const fn = client.createFunction(
    { id: "spike-connect-probe", triggers: [{ event: "spike/probe" }] },
    async () => ({ ok: true }),
  );

  console.log("attempting connect…");
  const conn = await connect({
    apps: [{ client, functions: [fn] }],
    handleShutdownSignals: [],
  });
  console.log("connected state=", conn.state, "id=", conn.connectionId);
  await conn.close();
  console.log("closed");
}

main().catch((e) => {
  console.error("fail message:", e instanceof Error ? e.message : e);
  process.exit(1);
});
