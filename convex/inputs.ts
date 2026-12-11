import { v } from "convex/values";
import type {
  InputWindow,
  PromptState,
  Round5State,
  Round7State,
  Round8State,
  Round11State,
  RoundState,
} from "../src/domain/roundState";
import { bellIsOpen } from "../src/domain/bell";
import type { Doc, Id } from "./_generated/dataModel";
import { mutation, type MutationCtx } from "./_generated/server";
import { appendRuntimeEvent, findKeyedEvent, requireServiceSecret } from "./service";

type InputKind =
  | "answer"
  | "cancel"
  | "jab"
  | "charge"
  | "combo"
  | "react"
  | "bell";

type AcceptOk = {
  status: "accepted";
  events: Array<{
    name: string;
    data: Record<string, unknown>;
    id: string;
  }>;
};

type AcceptErr =
  | { status: "not-open" }
  | { status: "invalid" }
  | { status: "cap" }
  | { status: "not-found" };

const CAMPAIGN_INPUT_CAP = 100;

export const accept = mutation({
  args: {
    secret: v.string(),
    token: v.string(),
    inputId: v.string(),
    kind: v.union(
      v.literal("answer"),
      v.literal("cancel"),
      v.literal("jab"),
      v.literal("charge"),
      v.literal("combo"),
      v.literal("react"),
      v.literal("bell"),
    ),
    choice: v.optional(v.string()),
  },
  handler: async (ctx, args): Promise<AcceptOk | AcceptErr> => {
    requireServiceSecret(args.secret);

    const campaign = await ctx.db
      .query("campaigns")
      .withIndex("by_token", (q) => q.eq("token", args.token))
      .unique();
    if (!campaign) {
      return { status: "not-found" };
    }

    const prior = await ctx.db
      .query("inputs")
      .withIndex("by_campaign_input", (q) =>
        q.eq("campaignId", campaign._id).eq("inputId", args.inputId),
      )
      .unique();

    if (prior) {
      const priorChoice = (prior.payload as { choice?: string | null }).choice;
      const samePayload =
        prior.kind === args.kind &&
        (priorChoice ?? null) === (args.choice ?? null);
      if (!samePayload) {
        return { status: "invalid" };
      }
      return eventsForReplay(
        campaign._id as string,
        prior.kind as InputKind,
        {
          choice: priorChoice ?? undefined,
          promptId: (prior.payload as { promptId?: string }).promptId,
          windupId: (prior.payload as { windupId?: string }).windupId,
          bellId: (prior.payload as { bellId?: string }).bellId,
          inputId: prior.inputId,
          jobId: (prior.payload as { jobId?: string }).jobId,
          roundKey: (prior.payload as { roundKey?: string }).roundKey,
          count: (prior.payload as { count?: number }).count,
        },
      );
    }

    const allInputs = await ctx.db
      .query("inputs")
      .withIndex("by_campaign_input", (q) => q.eq("campaignId", campaign._id))
      .collect();
    if (allInputs.length >= CAMPAIGN_INPUT_CAP) {
      return { status: "cap" };
    }

    const kind = args.kind as InputKind;
    const state = campaign.roundState as RoundState;

    if (kind === "bell") {
      if (campaign.status !== "active") {
        return { status: "not-open" };
      }
      const bell = campaign.bell;
      if (!bellIsOpen(bell)) {
        return { status: "not-open" };
      }
      // The ledger is written before the event is sent, so the workflow can
      // always recover a ring it did not hear.
      await ctx.db.patch(campaign._id, {
        bell: { ...bell, rungAt: Date.now(), inputId: args.inputId },
      });

      await ctx.db.insert("inputs", {
        campaignId: campaign._id,
        inputId: args.inputId,
        round: campaign.round,
        attempt: campaign.attempt,
        kind,
        payload: { bellId: bell.bellId, forRound: bell.forRound },
        status: "accepted",
      });

      await appendRuntimeEvent(ctx, {
        campaignId: campaign._id,
        round: campaign.round,
        source: "app",
        kind: "input.accepted",
        data: { inputId: args.inputId, kind, forRound: bell.forRound },
      });

      return bellEvents(campaign._id as string, bell.bellId);
    }

    if (kind === "answer") {
      if (campaign.status !== "active") {
        return { status: "not-open" };
      }
      const prompt = getOpenPrompt(state);
      if (!prompt || prompt.answer) {
        return { status: "not-open" };
      }
      if (!args.choice || !prompt.options.some((o) => o.id === args.choice)) {
        return { status: "invalid" };
      }

      const answered: PromptState = {
        ...prompt,
        answer: {
          choice: args.choice,
          inputId: args.inputId,
          at: Date.now(),
        },
      };
      const nextState = { ...(state as object), prompt: answered };
      await ctx.db.patch(campaign._id, { roundState: nextState });

      await ctx.db.insert("inputs", {
        campaignId: campaign._id,
        inputId: args.inputId,
        round: campaign.round,
        attempt: campaign.attempt,
        kind,
        payload: { choice: args.choice, promptId: prompt.promptId },
        status: "accepted",
      });

      await appendRuntimeEvent(ctx, {
        campaignId: campaign._id,
        round: campaign.round,
        source: "app",
        kind: "input.accepted",
        data: { inputId: args.inputId, kind, choice: args.choice },
      });

      const eventId = `game/prompt.answered:${prompt.promptId}`;
      return {
        status: "accepted",
        events: [
          {
            name: "game/prompt.answered",
            data: {
              campaignId: campaign._id,
              promptId: prompt.promptId,
              choice: args.choice,
            },
            id: eventId,
          },
        ],
      };
    }

    if (kind === "react") {
      // Only after the hug (campaign completed) and only once.
      if (
        campaign.status !== "completed" ||
        campaign.reaction ||
        campaign.huggedAt == null
      ) {
        return { status: "not-open" };
      }
      if (args.choice !== "loved" && args.choice !== "humbug") {
        return { status: "invalid" };
      }
      await ctx.db.patch(campaign._id, {
        reaction: args.choice as "loved" | "humbug",
      });
      await ctx.db.insert("inputs", {
        campaignId: campaign._id,
        inputId: args.inputId,
        round: campaign.round,
        attempt: campaign.attempt,
        kind,
        payload: { choice: args.choice },
        status: "accepted",
      });
      await appendRuntimeEvent(ctx, {
        campaignId: campaign._id,
        round: campaign.round,
        source: "app",
        kind: "input.accepted",
        data: { inputId: args.inputId, kind, choice: args.choice },
      });
      return {
        status: "accepted",
        events: [
          {
            name: "game/finale.reacted",
            data: {
              campaignId: campaign._id,
              loved: args.choice === "loved",
            },
            id: `game/finale.reacted:${campaign._id}`,
          },
        ],
      };
    }

    if (kind === "cancel") {
      if (campaign.status !== "active") {
        return { status: "not-open" };
      }
      const snooze = state as Round5State | undefined;
      if (
        !snooze ||
        snooze.kind !== "snooze" ||
        snooze.windupStatus !== "pending"
      ) {
        return { status: "not-open" };
      }

      const next: Round5State = {
        ...snooze,
        windupStatus: "cancelled",
        cancelledAt: Date.now(),
      };
      await ctx.db.patch(campaign._id, { roundState: next });

      await ctx.db.insert("inputs", {
        campaignId: campaign._id,
        inputId: args.inputId,
        round: campaign.round,
        attempt: campaign.attempt,
        kind,
        payload: { windupId: snooze.windupId },
        status: "accepted",
      });

      await appendRuntimeEvent(ctx, {
        campaignId: campaign._id,
        round: campaign.round,
        source: "app",
        kind: "input.accepted",
        data: {
          inputId: args.inputId,
          kind,
          windupId: snooze.windupId,
        },
      });

      const eventId = `game/windup.cancelled:${snooze.windupId}`;
      return {
        status: "accepted",
        events: [
          {
            name: "game/windup.cancelled",
            data: {
              campaignId: campaign._id,
              windupId: snooze.windupId,
            },
            id: eventId,
          },
        ],
      };
    }

    if (campaign.status !== "active") {
      return { status: "not-open" };
    }

    if (kind === "jab" || kind === "charge" || kind === "combo") {
      return acceptMash(ctx, campaign, args.inputId, kind);
    }

    return { status: "not-open" };
  },
});

/**
 * Service-only mash accept for mercy / Ref injections.
 * Same rules as token accept (open window, under cap) but keyed by campaignId.
 */
export const serviceAccept = mutation({
  args: {
    secret: v.string(),
    campaignId: v.id("campaigns"),
    inputId: v.string(),
    kind: v.union(
      v.literal("jab"),
      v.literal("charge"),
      v.literal("combo"),
    ),
  },
  handler: async (ctx, args): Promise<AcceptOk | AcceptErr> => {
    requireServiceSecret(args.secret);
    const campaign = await ctx.db.get(args.campaignId);
    if (!campaign) {
      return { status: "not-found" };
    }
    if (campaign.status !== "active") {
      return { status: "not-open" };
    }

    const prior = await ctx.db
      .query("inputs")
      .withIndex("by_campaign_input", (q) =>
        q.eq("campaignId", campaign._id).eq("inputId", args.inputId),
      )
      .unique();
    if (prior) {
      return eventsForReplay(campaign._id as string, prior.kind as InputKind, {
        choice: (prior.payload as { choice?: string }).choice,
        promptId: (prior.payload as { promptId?: string }).promptId,
        windupId: (prior.payload as { windupId?: string }).windupId,
        inputId: prior.inputId,
        jobId: (prior.payload as { jobId?: string }).jobId,
        roundKey: (prior.payload as { roundKey?: string }).roundKey,
        count: (prior.payload as { count?: number }).count,
      });
    }

    const allInputs = await ctx.db
      .query("inputs")
      .withIndex("by_campaign_input", (q) => q.eq("campaignId", campaign._id))
      .collect();
    if (allInputs.length >= CAMPAIGN_INPUT_CAP) {
      return { status: "cap" };
    }

    return acceptMash(ctx, campaign, args.inputId, args.kind);
  },
});

async function acceptMash(
  ctx: MutationCtx,
  campaign: Doc<"campaigns">,
  inputId: string,
  kind: "jab" | "charge" | "combo",
): Promise<AcceptOk | AcceptErr> {
  const state = campaign.roundState as RoundState;
  const window = getOpenWindow(state, kind);
  if (!window) {
    return { status: "not-open" };
  }
  if (window.accepted >= window.cap) {
    return { status: "cap" };
  }

  if (kind === "jab") {
    const dasher = state as Round7State;
    const jobId = `${window.roundKey}:jab:${inputId}`;
    const nextWindow: InputWindow = {
      ...window,
      accepted: window.accepted + 1,
    };
    const nextState: Round7State = {
      ...dasher,
      kind: "dasher",
      roundKey: window.roundKey,
      window: nextWindow,
    };
    await ctx.db.patch(campaign._id, { roundState: nextState });

    await ctx.db.insert("jobs", {
      campaignId: campaign._id,
      roundKey: window.roundKey,
      jobId,
      kind: "jab",
      status: "pending",
      attempts: 0,
    });

    await ctx.db.insert("inputs", {
      campaignId: campaign._id,
      inputId,
      round: campaign.round,
      attempt: campaign.attempt,
      kind,
      payload: {
        jobId,
        roundKey: window.roundKey,
        at: Date.now(),
      },
      status: "accepted",
    });

    await appendRuntimeEvent(ctx, {
      campaignId: campaign._id,
      round: campaign.round,
      source: "app",
      kind: "input.accepted",
      data: {
        inputId,
        kind,
        jobId,
        accepted: nextWindow.accepted,
      },
    });

    return {
      status: "accepted",
      events: [
        {
          name: "game/jab.thrown",
          data: {
            campaignId: campaign._id,
            roundKey: window.roundKey,
            jobId,
          },
          id: `game/jab.thrown:${inputId}`,
        },
      ],
    };
  }

  if (kind === "charge") {
    const kraken = state as Round8State;
    const count = (kraken.count ?? 0) + 1;
    const nextWindow: InputWindow = {
      ...window,
      accepted: window.accepted + 1,
    };
    const nextState: Round8State = {
      ...kraken,
      kind: "kraken",
      roundKey: window.roundKey,
      window: nextWindow,
      count,
      releaseJobId: kraken.releaseJobId,
    };
    await ctx.db.patch(campaign._id, { roundState: nextState });

    await ctx.db.insert("inputs", {
      campaignId: campaign._id,
      inputId,
      round: campaign.round,
      attempt: campaign.attempt,
      kind,
      payload: {
        count,
        roundKey: window.roundKey,
        at: Date.now(),
      },
      status: "accepted",
    });

    await appendRuntimeEvent(ctx, {
      campaignId: campaign._id,
      round: campaign.round,
      source: "app",
      kind: "input.accepted",
      data: {
        inputId,
        kind,
        count,
        accepted: nextWindow.accepted,
      },
    });

    return {
      status: "accepted",
      events: [
        {
          name: "game/charge.requested",
          data: {
            campaignId: campaign._id,
            roundKey: window.roundKey,
            count,
          },
          id: `game/charge.requested:${inputId}`,
        },
      ],
    };
  }

  // combo
  const cassidy = state as Round11State;
  const inputIds = [...(cassidy.inputIds ?? []), inputId];
  const nextWindow: InputWindow = {
    ...window,
    accepted: window.accepted + 1,
  };
  const nextState: Round11State = {
    ...cassidy,
    kind: "cassidy",
    roundKey: window.roundKey,
    window: nextWindow,
    inputIds,
    batchJobId: cassidy.batchJobId,
  };
  await ctx.db.patch(campaign._id, { roundState: nextState });

  await ctx.db.insert("inputs", {
    campaignId: campaign._id,
    inputId,
    round: campaign.round,
    attempt: campaign.attempt,
    kind,
    payload: {
      roundKey: window.roundKey,
      inputId,
      at: Date.now(),
    },
    status: "accepted",
  });

  await appendRuntimeEvent(ctx, {
    campaignId: campaign._id,
    round: campaign.round,
    source: "app",
    kind: "input.accepted",
    data: {
      inputId,
      kind,
      accepted: nextWindow.accepted,
    },
  });

  return {
    status: "accepted",
    events: [
      {
        name: "game/combo.punch",
        data: {
          campaignId: campaign._id as Id<"campaigns">,
          roundKey: window.roundKey,
          inputId,
        },
        id: `game/combo.punch:${inputId}`,
      },
    ],
  };
}

/**
 * Mark earlier charge inputs as superseded when the debounced run fires.
 * Idempotent: already-superseded rows stay superseded.
 */
export const supersedeCharges = mutation({
  args: {
    secret: v.string(),
    campaignId: v.id("campaigns"),
    roundKey: v.string(),
    keepCount: v.number(),
    meta: v.optional(
      v.object({
        fn: v.string(),
        runId: v.string(),
        step: v.string(),
        attempt: v.number(),
        roundAttempt: v.number(),
      }),
    ),
  },
  handler: async (ctx, args) => {
    requireServiceSecret(args.secret);

    const inputs = await ctx.db
      .query("inputs")
      .withIndex("by_campaign_round", (q) =>
        q.eq("campaignId", args.campaignId),
      )
      .collect();

    const charges = inputs
      .filter((row) => {
        if (row.kind !== "charge") return false;
        const payload = row.payload as { roundKey?: string; count?: number };
        return payload.roundKey === args.roundKey;
      })
      .sort((a, b) => {
        const ca = (a.payload as { count?: number }).count ?? 0;
        const cb = (b.payload as { count?: number }).count ?? 0;
        return ca - cb;
      });

    let superseded = 0;
    for (const row of charges) {
      const count = (row.payload as { count?: number }).count ?? 0;
      if (count < args.keepCount && row.status === "accepted") {
        await ctx.db.patch(row._id, { status: "superseded" });
        superseded += 1;
      } else if (count === args.keepCount && row.status === "accepted") {
        await ctx.db.patch(row._id, { status: "applied" });
      }
    }

    return {
      superseded,
      keepCount: args.keepCount,
      total: charges.length,
    };
  },
});

/**
 * Idempotent aggregate write for round 11. One write per roundKey.
 */
export const applyComboBatch = mutation({
  args: {
    secret: v.string(),
    campaignId: v.id("campaigns"),
    roundKey: v.string(),
    eventCount: v.number(),
    inputIds: v.array(v.string()),
    expectedRound: v.number(),
    expectedAttempt: v.number(),
    meta: v.object({
      fn: v.string(),
      runId: v.string(),
      step: v.string(),
      attempt: v.number(),
      roundAttempt: v.number(),
    }),
  },
  handler: async (ctx, args) => {
    requireServiceSecret(args.secret);

    const campaign = await ctx.db.get(args.campaignId);
    if (!campaign) {
      return { applied: false as const, reason: "missing" as const };
    }

    // roundState is replaced at the next beginRound. Keep the durable event key
    // authoritative even when this step's response was lost across that boundary.
    const key = `batch-aggregate:${args.roundKey}`;
    const existing = await findKeyedEvent(ctx, args.campaignId, key);
    if (existing) {
      const data = existing.data as { eventCount: number; at: number };
      return {
        applied: false as const,
        writeCount: 1,
        eventCount: data.eventCount,
        aggregateWriteAt: data.at,
      };
    }

    const state = campaign.roundState as Round11State;
    if (
      state?.kind === "cassidy" &&
      state.aggregateWriteAt != null &&
      state.roundKey === args.roundKey
    ) {
      return {
        applied: false as const,
        writeCount: 1,
        eventCount: state.aggregateEventCount ?? args.eventCount,
        aggregateWriteAt: state.aggregateWriteAt,
      };
    }

    const at = Date.now();
    const next: Round11State = {
      kind: "cassidy",
      roundKey: args.roundKey,
      window: state?.window ?? {
        kind: "combo",
        cap: 5,
        accepted: args.eventCount,
        openedAt: at,
        closesAt: at,
        closed: true,
        roundKey: args.roundKey,
      },
      inputIds: args.inputIds,
      batchJobId: state?.batchJobId ?? `${args.roundKey}:batch`,
      aggregateWriteAt: at,
      aggregateEventCount: args.eventCount,
    };
    await ctx.db.patch(args.campaignId, { roundState: next });

    // Mark combo inputs applied (idempotent).
    const rows = await ctx.db
      .query("inputs")
      .withIndex("by_campaign_round", (q) =>
        q.eq("campaignId", args.campaignId),
      )
      .collect();
    for (const row of rows) {
      if (
        row.kind === "combo" &&
        (row.payload as { roundKey?: string }).roundKey === args.roundKey &&
        row.status === "accepted"
      ) {
        await ctx.db.patch(row._id, { status: "applied" });
      }
    }

    await appendRuntimeEvent(ctx, {
      campaignId: args.campaignId,
      round: args.expectedRound,
      source: "inngest",
      kind: "batch.aggregate",
      meta: args.meta,
      data: {
        roundKey: args.roundKey,
        eventCount: args.eventCount,
        inputIds: args.inputIds,
        at,
      },
      key,
    });

    return {
      applied: true as const,
      writeCount: 1,
      eventCount: args.eventCount,
      aggregateWriteAt: at,
    };
  },
});

function getOpenPrompt(state: RoundState): PromptState | null {
  if (!state || typeof state !== "object" || !("prompt" in state)) {
    return null;
  }
  const prompt = (state as { prompt?: PromptState }).prompt;
  if (!prompt || prompt.answer) return null;
  return prompt;
}

function getOpenWindow(
  state: RoundState,
  kind: InputKind,
): InputWindow | null {
  if (!state || typeof state !== "object" || !("window" in state)) {
    return null;
  }
  const window = (state as { window?: InputWindow }).window;
  if (!window || window.closed) return null;
  if (Date.now() > window.closesAt) return null;
  if (window.kind !== kind) return null;
  return window;
}

function bellEvents(campaignId: string, bellId: string): AcceptOk {
  return {
    status: "accepted",
    events: [
      {
        name: "game/bell.rung",
        data: { campaignId, bellId },
        id: `game/bell.rung:${bellId}`,
      },
    ],
  };
}

function eventsForReplay(
  campaignId: string,
  kind: InputKind,
  payload: {
    choice?: string;
    promptId?: string;
    windupId?: string;
    bellId?: string;
    inputId: string;
    jobId?: string;
    roundKey?: string;
    count?: number;
  },
): AcceptOk | AcceptErr {
  if (kind === "bell" && payload.bellId) {
    return bellEvents(campaignId, payload.bellId);
  }
  if (kind === "answer" && payload.promptId && payload.choice) {
    return {
      status: "accepted",
      events: [
        {
          name: "game/prompt.answered",
          data: {
            campaignId,
            promptId: payload.promptId,
            choice: payload.choice,
          },
          id: `game/prompt.answered:${payload.promptId}`,
        },
      ],
    };
  }
  if (kind === "cancel" && payload.windupId) {
    return {
      status: "accepted",
      events: [
        {
          name: "game/windup.cancelled",
          data: {
            campaignId,
            windupId: payload.windupId,
          },
          id: `game/windup.cancelled:${payload.windupId}`,
        },
      ],
    };
  }
  if (kind === "react" && payload.choice) {
    return {
      status: "accepted",
      events: [
        {
          name: "game/finale.reacted",
          data: {
            campaignId,
            loved: payload.choice === "loved",
          },
          id: `game/finale.reacted:${campaignId}`,
        },
      ],
    };
  }
  if (kind === "jab" && payload.jobId && payload.roundKey) {
    return {
      status: "accepted",
      events: [
        {
          name: "game/jab.thrown",
          data: {
            campaignId,
            roundKey: payload.roundKey,
            jobId: payload.jobId,
          },
          id: `game/jab.thrown:${payload.inputId}`,
        },
      ],
    };
  }
  if (
    kind === "charge" &&
    payload.roundKey &&
    typeof payload.count === "number"
  ) {
    return {
      status: "accepted",
      events: [
        {
          name: "game/charge.requested",
          data: {
            campaignId,
            roundKey: payload.roundKey,
            count: payload.count,
          },
          id: `game/charge.requested:${payload.inputId}`,
        },
      ],
    };
  }
  if (kind === "combo" && payload.roundKey) {
    return {
      status: "accepted",
      events: [
        {
          name: "game/combo.punch",
          data: {
            campaignId,
            roundKey: payload.roundKey,
            inputId: payload.inputId,
          },
          id: `game/combo.punch:${payload.inputId}`,
        },
      ],
    };
  }
  return { status: "accepted", events: [] };
}
