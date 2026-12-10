import { serve } from "inngest/next";
import { spikes } from "@/src/inngest/spikes/client";
import { spikeFunctions } from "@/src/inngest/spikes";

export const { GET, POST, PUT } = serve({
  client: spikes,
  functions: spikeFunctions,
});
