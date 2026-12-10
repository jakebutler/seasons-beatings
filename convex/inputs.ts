import { v } from "convex/values";
import type {
  PromptState,
  Round5State,
  RoundState,
} from "../src/domain/roundState";
import { mutation } from "./_generated/server";
import { appendRuntimeEvent, requireServiceSecret } from "./service";

type InputKind =
  | "answer"
  | "cancel"
  | "jab"
  | "charge"
  | "combo"
  | "react";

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
      // Reconstruct the same events from the stored row.
      return eventsForReplay(campaign._id as string, prior.kind as InputKind, {
        choice: priorChoice ?? undefined,
        promptId: (prior.payload as { promptId?: string }).promptId,
        windupId: (prior.payload as { windupId?: string }).windupId,
        inputId: prior.inputId,
      });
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
      if (campaign.status !== "completed" || campaign.reaction) {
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

      // Mark cancelled in Convex before returning the event (race with land).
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

    // jab / charge / combo: rounds 7, 8, 11 not built yet → not-open
    return { status: "not-open" };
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

function eventsForReplay(
  campaignId: string,
  kind: InputKind,
  payload: {
    choice?: string;
    promptId?: string;
    windupId?: string;
    inputId: string;
  },
): AcceptOk | AcceptErr {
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
  return { status: "accepted", events: [] };
}
