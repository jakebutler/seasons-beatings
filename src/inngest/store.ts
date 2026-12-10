// Server-only: imported from Inngest functions and API routes, never from client components.
import { ConvexHttpClient } from "convex/browser";
import { api } from "../../convex/_generated/api";
import type { Id } from "../../convex/_generated/dataModel";

function client(): ConvexHttpClient {
  const url = process.env.NEXT_PUBLIC_CONVEX_URL;
  if (!url) {
    throw new Error("NEXT_PUBLIC_CONVEX_URL is not set");
  }
  return new ConvexHttpClient(url);
}

function secret(): string {
  const value = process.env.SERVICE_SECRET;
  if (!value) {
    throw new Error("SERVICE_SECRET is not set");
  }
  return value;
}

export type StepMeta = {
  fn: string;
  runId: string;
  step: string;
  /** Execution attempt from the log count or SDK `attempt` where meaningful. */
  attempt: number;
  /** Round replay number (1–3). */
  roundAttempt: number;
};

type CampaignId = string;

export const store = {
  async recordStep(args: {
    campaignId: CampaignId;
    key: string;
    kind: string;
    meta: StepMeta;
    data?: Record<string, unknown>;
  }) {
    return client().mutation(api.campaigns.recordStep, {
      secret: secret(),
      campaignId: args.campaignId as Id<"campaigns">,
      key: args.key,
      kind: args.kind,
      meta: args.meta,
      data: args.data,
    });
  },

  async startCampaign(args: { campaignId: CampaignId; meta: StepMeta }) {
    return client().mutation(api.campaigns.startCampaign, {
      secret: secret(),
      campaignId: args.campaignId as Id<"campaigns">,
      meta: args.meta,
    });
  },

  async getCampaign(args: { campaignId: CampaignId }) {
    return client().mutation(api.campaigns.getCampaign, {
      secret: secret(),
      campaignId: args.campaignId as Id<"campaigns">,
    });
  },

  async beginRound(args: {
    campaignId: CampaignId;
    round: number;
    attempt: number;
    roundState: unknown;
    meta: StepMeta;
  }) {
    return client().mutation(api.campaigns.beginRound, {
      secret: secret(),
      campaignId: args.campaignId as Id<"campaigns">,
      round: args.round,
      attempt: args.attempt,
      roundState: args.roundState,
      meta: args.meta,
    });
  },

  async completeCampaign(args: { campaignId: CampaignId; meta: StepMeta }) {
    return client().mutation(api.campaigns.completeCampaign, {
      secret: secret(),
      campaignId: args.campaignId as Id<"campaigns">,
      meta: args.meta,
    });
  },

  async abandonCampaign(args: {
    campaignId: CampaignId;
    reason: "idle" | "outage";
    meta: StepMeta;
  }) {
    return client().mutation(api.campaigns.abandonCampaign, {
      secret: secret(),
      campaignId: args.campaignId as Id<"campaigns">,
      reason: args.reason,
      meta: args.meta,
    });
  },

  async recordMercy(args: {
    campaignId: CampaignId;
    round: number;
    attempt: number;
    meta: StepMeta;
  }) {
    return client().mutation(api.campaigns.recordMercy, {
      secret: secret(),
      campaignId: args.campaignId as Id<"campaigns">,
      round: args.round,
      attempt: args.attempt,
      meta: args.meta,
    });
  },

  async patchRoundState(args: {
    campaignId: CampaignId;
    key: string;
    expectedRound: number;
    expectedAttempt: number;
    roundState: unknown;
    kind: string;
    meta: StepMeta;
    data?: Record<string, unknown>;
    coachTip?: "block" | "dodge";
  }) {
    return client().mutation(api.campaigns.patchRoundState, {
      secret: secret(),
      campaignId: args.campaignId as Id<"campaigns">,
      key: args.key,
      expectedRound: args.expectedRound,
      expectedAttempt: args.expectedAttempt,
      roundState: args.roundState,
      kind: args.kind,
      meta: args.meta,
      data: args.data,
      coachTip: args.coachTip,
    });
  },

  /**
   * Record one execution of a step body (append-only). Returns the count for
   * this key, which is the execution attempt number.
   */
  async recordExecution(args: {
    campaignId: CampaignId;
    key: string;
    meta: StepMeta;
  }) {
    return client().mutation(api.executions.record, {
      secret: secret(),
      campaignId: args.campaignId as Id<"campaigns">,
      key: args.key,
      meta: args.meta,
    });
  },

  /** Count recorded executions for a key (evidence is computed from this). */
  async summarizeExecutions(args: { campaignId: CampaignId; key: string }) {
    return client().mutation(api.executions.summarize, {
      secret: secret(),
      campaignId: args.campaignId as Id<"campaigns">,
      key: args.key,
    });
  },

  async tripFault(args: {
    campaignId: CampaignId;
    faultKey: string;
    expectedRound: number;
    expectedAttempt: number;
    meta: StepMeta;
  }) {
    return client().mutation(api.prompts.tripFault, {
      secret: secret(),
      campaignId: args.campaignId as Id<"campaigns">,
      faultKey: args.faultKey,
      expectedRound: args.expectedRound,
      expectedAttempt: args.expectedAttempt,
      meta: args.meta,
    });
  },

  async openPrompt(args: {
    campaignId: CampaignId;
    promptId: string;
    expectedRound: number;
    expectedAttempt: number;
    options: { id: string; label: string }[];
    hint?: string;
    baseState: unknown;
    meta: StepMeta;
  }) {
    return client().mutation(api.prompts.openPrompt, {
      secret: secret(),
      campaignId: args.campaignId as Id<"campaigns">,
      promptId: args.promptId,
      expectedRound: args.expectedRound,
      expectedAttempt: args.expectedAttempt,
      options: args.options,
      hint: args.hint,
      baseState: args.baseState,
      meta: args.meta,
    });
  },

  async openBell(args: {
    campaignId: CampaignId;
    bellId: string;
    forRound: number;
    meta: StepMeta;
  }) {
    return client().mutation(api.bells.openBell, {
      secret: secret(),
      campaignId: args.campaignId as Id<"campaigns">,
      bellId: args.bellId,
      forRound: args.forRound,
      meta: args.meta,
    });
  },

  async readBell(args: { campaignId: CampaignId; bellId: string }) {
    return client().mutation(api.bells.readBell, {
      secret: secret(),
      campaignId: args.campaignId as Id<"campaigns">,
      bellId: args.bellId,
    });
  },

  async closeBell(args: {
    campaignId: CampaignId;
    bellId: string;
    meta: StepMeta;
  }) {
    return client().mutation(api.bells.closeBell, {
      secret: secret(),
      campaignId: args.campaignId as Id<"campaigns">,
      bellId: args.bellId,
      meta: args.meta,
    });
  },

  async readAnswer(args: { campaignId: CampaignId; promptId: string }) {
    return client().mutation(api.prompts.readAnswer, {
      secret: secret(),
      campaignId: args.campaignId as Id<"campaigns">,
      promptId: args.promptId,
    });
  },

  async writeEvidence(args: {
    campaignId: CampaignId;
    primitive: number;
    status: "observed" | "missing";
    facts: Record<string, unknown>;
    runIds: string[];
    meta: StepMeta;
  }) {
    return client().mutation(api.evidence.write, {
      secret: secret(),
      campaignId: args.campaignId as Id<"campaigns">,
      primitive: args.primitive,
      status: args.status,
      facts: args.facts,
      runIds: args.runIds,
      meta: args.meta,
    });
  },

  async createJob(args: {
    campaignId: CampaignId;
    jobId: string;
    roundKey: string;
    kind: string;
    lane?: string;
    expectedRound: number;
    expectedAttempt: number;
    meta: StepMeta;
    result?: unknown;
  }) {
    return client().mutation(api.jobs.create, {
      secret: secret(),
      campaignId: args.campaignId as Id<"campaigns">,
      jobId: args.jobId,
      roundKey: args.roundKey,
      kind: args.kind,
      lane: args.lane,
      expectedRound: args.expectedRound,
      expectedAttempt: args.expectedAttempt,
      meta: args.meta,
      result: args.result,
    });
  },

  async startJob(args: {
    campaignId: CampaignId;
    jobId: string;
    expectedRound: number;
    expectedAttempt: number;
    meta: StepMeta;
    executionKey?: string;
  }) {
    return client().mutation(api.jobs.start, {
      secret: secret(),
      campaignId: args.campaignId as Id<"campaigns">,
      jobId: args.jobId,
      expectedRound: args.expectedRound,
      expectedAttempt: args.expectedAttempt,
      meta: args.meta,
      executionKey: args.executionKey,
    });
  },

  async finishJob(args: {
    campaignId: CampaignId;
    jobId: string;
    status: "done" | "cancelled" | "failed";
    result?: unknown;
    expectedRound?: number;
    expectedAttempt?: number;
    meta: StepMeta;
    executionKey?: string;
  }) {
    return client().mutation(api.jobs.finish, {
      secret: secret(),
      campaignId: args.campaignId as Id<"campaigns">,
      jobId: args.jobId,
      status: args.status,
      result: args.result,
      expectedRound: args.expectedRound,
      expectedAttempt: args.expectedAttempt,
      meta: args.meta,
      executionKey: args.executionKey,
    });
  },

  async closeRound(args: { campaignId: CampaignId; roundKey: string }) {
    return client().mutation(api.jobs.closeRound, {
      secret: secret(),
      campaignId: args.campaignId as Id<"campaigns">,
      roundKey: args.roundKey,
    });
  },

  async listJobs(args: { campaignId: CampaignId; kind?: string }) {
    return client().mutation(api.jobs.listForCampaign, {
      secret: secret(),
      campaignId: args.campaignId as Id<"campaigns">,
      kind: args.kind,
    });
  },

  async openWindup(args: {
    campaignId: CampaignId;
    windupId: string;
    jobId: string;
    expectedRound: number;
    expectedAttempt: number;
    sleepMs: number;
    meta: StepMeta;
  }) {
    return client().mutation(api.rounds.snooze.openWindup, {
      secret: secret(),
      campaignId: args.campaignId as Id<"campaigns">,
      windupId: args.windupId,
      jobId: args.jobId,
      expectedRound: args.expectedRound,
      expectedAttempt: args.expectedAttempt,
      sleepMs: args.sleepMs,
      meta: args.meta,
    });
  },

  async cancelWindup(args: {
    campaignId: CampaignId;
    windupId: string;
    expectedRound?: number;
    expectedAttempt?: number;
    meta?: StepMeta;
    source?: "input" | "inngest";
  }) {
    return client().mutation(api.rounds.snooze.cancelWindup, {
      secret: secret(),
      campaignId: args.campaignId as Id<"campaigns">,
      windupId: args.windupId,
      expectedRound: args.expectedRound,
      expectedAttempt: args.expectedAttempt,
      meta: args.meta,
      source: args.source,
    });
  },

  async landHaymaker(args: {
    campaignId: CampaignId;
    windupId: string;
    expectedRound: number;
    expectedAttempt: number;
    meta: StepMeta;
  }) {
    return client().mutation(api.rounds.snooze.landHaymaker, {
      secret: secret(),
      campaignId: args.campaignId as Id<"campaigns">,
      windupId: args.windupId,
      expectedRound: args.expectedRound,
      expectedAttempt: args.expectedAttempt,
      meta: args.meta,
    });
  },

  async confirmCancel(args: {
    campaignId: CampaignId;
    windupId: string;
    cancelledRunId: string;
    meta: StepMeta;
  }) {
    return client().mutation(api.rounds.snooze.confirmCancel, {
      secret: secret(),
      campaignId: args.campaignId as Id<"campaigns">,
      windupId: args.windupId,
      cancelledRunId: args.cancelledRunId,
      meta: args.meta,
    });
  },

  async openWindow(args: {
    campaignId: CampaignId;
    key: string;
    expectedRound: number;
    expectedAttempt: number;
    kind: "jab" | "charge" | "combo";
    cap: number;
    durationMs: number;
    roundKey: string;
    baseState: unknown;
    meta: StepMeta;
  }) {
    return client().mutation(api.windows.openWindow, {
      secret: secret(),
      campaignId: args.campaignId as Id<"campaigns">,
      key: args.key,
      expectedRound: args.expectedRound,
      expectedAttempt: args.expectedAttempt,
      kind: args.kind,
      cap: args.cap,
      durationMs: args.durationMs,
      roundKey: args.roundKey,
      baseState: args.baseState,
      meta: args.meta,
    });
  },

  async closeWindow(args: {
    campaignId: CampaignId;
    key: string;
    expectedRound: number;
    expectedAttempt: number;
    meta: StepMeta;
  }) {
    return client().mutation(api.windows.closeWindow, {
      secret: secret(),
      campaignId: args.campaignId as Id<"campaigns">,
      key: args.key,
      expectedRound: args.expectedRound,
      expectedAttempt: args.expectedAttempt,
      meta: args.meta,
    });
  },

  async readWindow(args: { campaignId: CampaignId }) {
    return client().mutation(api.windows.readWindow, {
      secret: secret(),
      campaignId: args.campaignId as Id<"campaigns">,
    });
  },

  async serviceAcceptMash(args: {
    campaignId: CampaignId;
    inputId: string;
    kind: "jab" | "charge" | "combo";
  }) {
    return client().mutation(api.inputs.serviceAccept, {
      secret: secret(),
      campaignId: args.campaignId as Id<"campaigns">,
      inputId: args.inputId,
      kind: args.kind,
    });
  },

  async supersedeCharges(args: {
    campaignId: CampaignId;
    roundKey: string;
    keepCount: number;
    meta: StepMeta;
  }) {
    return client().mutation(api.inputs.supersedeCharges, {
      secret: secret(),
      campaignId: args.campaignId as Id<"campaigns">,
      roundKey: args.roundKey,
      keepCount: args.keepCount,
      meta: args.meta,
    });
  },

  async applyComboBatch(args: {
    campaignId: CampaignId;
    roundKey: string;
    eventCount: number;
    inputIds: string[];
    expectedRound: number;
    expectedAttempt: number;
    meta: StepMeta;
  }) {
    return client().mutation(api.inputs.applyComboBatch, {
      secret: secret(),
      campaignId: args.campaignId as Id<"campaigns">,
      roundKey: args.roundKey,
      eventCount: args.eventCount,
      inputIds: args.inputIds,
      expectedRound: args.expectedRound,
      expectedAttempt: args.expectedAttempt,
      meta: args.meta,
    });
  },

  async pepTalk(args: {
    campaignId: CampaignId;
    variant: "classic" | "warm";
    expectedRound: number;
    expectedAttempt: number;
    meta: StepMeta;
  }) {
    return client().mutation(api.rounds.santa.pepTalk, {
      secret: secret(),
      campaignId: args.campaignId as Id<"campaigns">,
      variant: args.variant,
      expectedRound: args.expectedRound,
      expectedAttempt: args.expectedAttempt,
      meta: args.meta,
    });
  },

  async commitHug(args: {
    campaignId: CampaignId;
    expectedRound: number;
    expectedAttempt: number;
    meta: StepMeta;
  }) {
    return client().mutation(api.rounds.santa.commitHug, {
      secret: secret(),
      campaignId: args.campaignId as Id<"campaigns">,
      expectedRound: args.expectedRound,
      expectedAttempt: args.expectedAttempt,
      meta: args.meta,
    });
  },

  async recordScore(args: {
    campaignId: CampaignId;
    name: string;
    value: unknown;
    meta: StepMeta;
  }) {
    return client().mutation(api.rounds.santa.recordScore, {
      secret: secret(),
      campaignId: args.campaignId as Id<"campaigns">,
      name: args.name,
      value: args.value,
      meta: args.meta,
    });
  },

  async readFinale(args: { campaignId: CampaignId }) {
    return client().mutation(api.rounds.santa.readFinale, {
      secret: secret(),
      campaignId: args.campaignId as Id<"campaigns">,
    });
  },
};
