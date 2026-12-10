import { Inngest } from "inngest";
import { scoreMiddleware } from "inngest/experimental";

/** Separate app id so spikes never register on the production `seasons-beatings` app. */
export const spikes = new Inngest({
  id: "seasons-beatings-spikes",
  middleware: [scoreMiddleware()],
});
