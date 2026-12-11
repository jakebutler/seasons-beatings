import { convexTest } from "convex-test";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { api } from "../convex/_generated/api";
import schema from "../convex/schema";

const modules = import.meta.glob("../convex/**/*.ts");
const SECRET = "test-service-secret";
const TOKEN = "token-window-aaaaaaaaaaaaaaaaaaaaaaaaaaaaa";

async function seedRound(
  t: ReturnType<typeof convexTest>,
  round: number,
  roundState: unknown,
  attempt = 1,
) {
  process.env.SERVICE_SECRET = SECRET;
  const { campaignId } = await t.mutation(api.campaigns.create, {
    secret: SECRET,
    token: TOKEN,
    mode: "play",
    seed: "seed-window",
  });
  await t.mutation(api.campaigns.beginRound, {
    secret: SECRET,
    campaignId,
    round,
    attempt,
    roundState,
    meta: {
      fn: "test",
      runId: "r",
      step: "begin",
      attempt,
      roundAttempt: attempt,
    },
  });
  return campaignId;
}

const meta = {
  fn: "test",
  runId: "r",
  step: "x",
  attempt: 1,
  roundAttempt: 1,
};

describe("input windows", () => {
  beforeEach(() => {
    process.env.SERVICE_SECRET = SECRET;
  });
  afterEach(() => {
    delete process.env.SERVICE_SECRET;
  });

  it("accepts jabs while open and rejects wrong kind / cap / closed", async () => {
    const t = convexTest(schema, modules);
    const campaignId = await seedRound(t, 7, {});
    const roundKey = `${campaignId}:r7:a1`;

    await t.mutation(api.windows.openWindow, {
      secret: SECRET,
      campaignId,
      key: "open-7",
      expectedRound: 7,
      expectedAttempt: 1,
      kind: "jab",
      cap: 2,
      durationMs: 60_000,
      roundKey,
      baseState: { kind: "dasher", roundKey },
      meta,
    });

    const jab = await t.mutation(api.inputs.accept, {
      secret: SECRET,
      token: TOKEN,
      inputId: crypto.randomUUID(),
      kind: "jab",
    });
    expect(jab.status).toBe("accepted");
    if (jab.status === "accepted") {
      expect(jab.events[0]?.name).toBe("game/jab.thrown");
    }

    const wrong = await t.mutation(api.inputs.accept, {
      secret: SECRET,
      token: TOKEN,
      inputId: crypto.randomUUID(),
      kind: "charge",
    });
    expect(wrong.status).toBe("not-open");

    await t.mutation(api.inputs.accept, {
      secret: SECRET,
      token: TOKEN,
      inputId: crypto.randomUUID(),
      kind: "jab",
    });
    const capped = await t.mutation(api.inputs.accept, {
      secret: SECRET,
      token: TOKEN,
      inputId: crypto.randomUUID(),
      kind: "jab",
    });
    expect(capped.status).toBe("cap");

    const closeArgs = {
      secret: SECRET,
      campaignId,
      key: "close-7",
      expectedRound: 7,
      expectedAttempt: 1,
      meta,
    };
    // Round 7 decides whether to replay from the rules version in this result,
    // on the first call and on a retried step alike.
    const first = await t.mutation(api.windows.closeWindow, closeArgs);
    expect(first).toMatchObject({ applied: true, rulesVersion: "m4-primetime" });
    const again = await t.mutation(api.windows.closeWindow, closeArgs);
    expect(again).toMatchObject({ applied: false, rulesVersion: "m4-primetime" });

    const closed = await t.mutation(api.inputs.accept, {
      secret: SECRET,
      token: TOKEN,
      inputId: crypto.randomUUID(),
      kind: "jab",
    });
    expect(closed.status).toBe("not-open");
  });

  it("accepts react once and only after the hug", async () => {
    const t = convexTest(schema, modules);
    process.env.SERVICE_SECRET = SECRET;
    const { campaignId } = await t.mutation(api.campaigns.create, {
      secret: SECRET,
      token: TOKEN,
      mode: "play",
      seed: "seed-react",
    });

    const beforeHug = await t.mutation(api.inputs.accept, {
      secret: SECRET,
      token: TOKEN,
      inputId: crypto.randomUUID(),
      kind: "react",
      choice: "loved",
    });
    expect(beforeHug.status).toBe("not-open");

    await t.mutation(api.campaigns.beginRound, {
      secret: SECRET,
      campaignId,
      round: 12,
      attempt: 1,
      roundState: { kind: "santa" },
      meta,
    });
    await t.mutation(api.rounds.santa.commitHug, {
      secret: SECRET,
      campaignId,
      expectedRound: 12,
      expectedAttempt: 1,
      meta,
    });
    await t.mutation(api.campaigns.completeCampaign, {
      secret: SECRET,
      campaignId,
      meta,
    });

    const first = await t.mutation(api.inputs.accept, {
      secret: SECRET,
      token: TOKEN,
      inputId: crypto.randomUUID(),
      kind: "react",
      choice: "loved",
    });
    expect(first.status).toBe("accepted");

    const second = await t.mutation(api.inputs.accept, {
      secret: SECRET,
      token: TOKEN,
      inputId: crypto.randomUUID(),
      kind: "react",
      choice: "humbug",
    });
    expect(second.status).toBe("not-open");
  });

  it("supersedes earlier charges and applies the last", async () => {
    const t = convexTest(schema, modules);
    const campaignId = await seedRound(t, 8, {});
    const roundKey = `${campaignId}:r8:a1`;

    await t.mutation(api.windows.openWindow, {
      secret: SECRET,
      campaignId,
      key: "open-8",
      expectedRound: 8,
      expectedAttempt: 1,
      kind: "charge",
      cap: 12,
      durationMs: 60_000,
      roundKey,
      baseState: {
        kind: "kraken",
        roundKey,
        count: 0,
        releaseJobId: `${roundKey}:release`,
      },
      meta,
    });

    for (let i = 0; i < 3; i++) {
      const r = await t.mutation(api.inputs.accept, {
        secret: SECRET,
        token: TOKEN,
        inputId: crypto.randomUUID(),
        kind: "charge",
      });
      expect(r.status).toBe("accepted");
    }

    const result = await t.mutation(api.inputs.supersedeCharges, {
      secret: SECRET,
      campaignId,
      roundKey,
      keepCount: 3,
      meta,
    });
    expect(result.superseded).toBe(2);
    expect(result.total).toBe(3);
  });

  it("applies the combo batch aggregate write idempotently", async () => {
    const t = convexTest(schema, modules);
    const campaignId = await seedRound(t, 11, {});
    const roundKey = `${campaignId}:r11:a1`;

    await t.mutation(api.windows.openWindow, {
      secret: SECRET,
      campaignId,
      key: "open-11",
      expectedRound: 11,
      expectedAttempt: 1,
      kind: "combo",
      cap: 5,
      durationMs: 60_000,
      roundKey,
      baseState: {
        kind: "cassidy",
        roundKey,
        inputIds: [],
        batchJobId: `${roundKey}:batch`,
      },
      meta,
    });

    const ids: string[] = [];
    for (let i = 0; i < 5; i++) {
      const id = crypto.randomUUID();
      ids.push(id);
      await t.mutation(api.inputs.accept, {
        secret: SECRET,
        token: TOKEN,
        inputId: id,
        kind: "combo",
      });
    }

    const first = await t.mutation(api.inputs.applyComboBatch, {
      secret: SECRET,
      campaignId,
      roundKey,
      eventCount: 5,
      inputIds: ids,
      expectedRound: 11,
      expectedAttempt: 1,
      meta,
    });
    expect(first.applied).toBe(true);
    expect(first.writeCount).toBe(1);

    const second = await t.mutation(api.inputs.applyComboBatch, {
      secret: SECRET,
      campaignId,
      roundKey,
      eventCount: 5,
      inputIds: ids,
      expectedRound: 11,
      expectedAttempt: 1,
      meta,
    });
    expect(second.applied).toBe(false);
    expect(second.writeCount).toBe(1);
  });
});
