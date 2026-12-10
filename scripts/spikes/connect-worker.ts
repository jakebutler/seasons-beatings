/**
 * Dial Inngest Cloud over connect() so spike functions run from this laptop
 * without a Vercel deploy. Loads only INNGEST_EVENT_KEY / INNGEST_SIGNING_KEY
 * from .env.cloud.
 */
import { connect } from "inngest/connect";
import { spikes } from "../../src/inngest/spikes/client";
import { spikeFunctions } from "../../src/inngest/spikes";
import { loadCloudKeys } from "./_lib";

const { eventKey, signingKey } = loadCloudKeys();
process.env.INNGEST_EVENT_KEY = eventKey;
process.env.INNGEST_SIGNING_KEY = signingKey;
delete process.env.INNGEST_DEV;

console.log(
  `connecting seasons-beatings-spikes (${spikeFunctions.length} functions) to Inngest Cloud…`,
);

const conn = await connect({
  apps: [{ client: spikes, functions: spikeFunctions }],
});

console.log("connected:", conn.state);

const shutdown = async (signal: string) => {
  console.log(`shutting down on ${signal}`);
  await conn.close();
  process.exit(0);
};

process.on("SIGINT", () => void shutdown("SIGINT"));
process.on("SIGTERM", () => void shutdown("SIGTERM"));

// Keep alive
await new Promise(() => {});
