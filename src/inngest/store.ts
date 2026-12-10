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
  attempt: number;
};

export const store = {
  async recordStep(args: {
    campaignId: string;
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
};
