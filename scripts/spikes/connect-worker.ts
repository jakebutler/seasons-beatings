/**
 * Dial Inngest Cloud over connect() so spike functions run from this laptop
 * without a Vercel deploy. Loads only INNGEST_EVENT_KEY / INNGEST_SIGNING_KEY
 * from .env.cloud — and does so before any Inngest client is constructed.
 */
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

function loadCloudKeys(): { eventKey: string; signingKey: string } {
  const raw = readFileSync(resolve(process.cwd(), ".env.cloud"), "utf8");
  const map = new Map<string, string>();
  for (const line of raw.split("\n")) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const eq = trimmed.indexOf("=");
    if (eq < 0) continue;
    const key = trimmed.slice(0, eq).trim();
    let value = trimmed.slice(eq + 1).trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    if (key === "INNGEST_EVENT_KEY" || key === "INNGEST_SIGNING_KEY") {
      map.set(key, value);
    }
  }
  const eventKey = map.get("INNGEST_EVENT_KEY");
  const signingKey = map.get("INNGEST_SIGNING_KEY");
  if (!eventKey || !signingKey) {
    throw new Error(".env.cloud must define INNGEST_EVENT_KEY and INNGEST_SIGNING_KEY");
  }
  return { eventKey, signingKey };
}

async function main() {
  const { eventKey, signingKey } = loadCloudKeys();
  process.env.INNGEST_EVENT_KEY = eventKey;
  process.env.INNGEST_SIGNING_KEY = signingKey;
  delete process.env.INNGEST_DEV;

  const { connect } = await import("inngest/connect");
  const { spikes } = await import("../../src/inngest/spikes/client");
  const { spikeFunctions } = await import("../../src/inngest/spikes");

  console.log(
    `connecting seasons-beatings-spikes (${spikeFunctions.length} functions) to Inngest Cloud…`,
  );

  const conn = await connect({
    apps: [{ client: spikes, functions: spikeFunctions }],
  });

  console.log("connected:", conn.state, conn.connectionId);

  const shutdown = async (signal: string) => {
    console.log(`shutting down on ${signal}`);
    await conn.close();
    process.exit(0);
  };

  process.on("SIGINT", () => void shutdown("SIGINT"));
  process.on("SIGTERM", () => void shutdown("SIGTERM"));

  await new Promise(() => {});
}

main().catch((e) => {
  console.error("connect failed:", e instanceof Error ? e.message : e);
  process.exit(1);
});
