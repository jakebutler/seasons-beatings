import { eventType, staticSchema } from "inngest";

export const punchRequested = eventType("game/punch.requested", {
  schema: staticSchema<{ campaignId: string }>(),
});
