import { randomBytes } from "node:crypto";
import { ConvexHttpClient } from "convex/browser";
import { NextResponse } from "next/server";
import { z } from "zod";
import { api } from "@/convex/_generated/api";
import { inngest } from "@/src/inngest/client";
import { punchRequested } from "@/src/inngest/events";

const StartBody = z.object({ mode: z.enum(["play", "autoplay"]) }).strict();

export async function POST(request: Request) {
  let json: unknown;
  try {
    json = await request.json();
  } catch {
    return NextResponse.json({ error: "invalid json" }, { status: 400 });
  }

  const parsed = StartBody.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json({ error: "invalid body" }, { status: 400 });
  }

  const convexUrl = process.env.NEXT_PUBLIC_CONVEX_URL;
  const secret = process.env.SERVICE_SECRET;
  if (!convexUrl || !secret) {
    return NextResponse.json({ error: "convex not configured" }, { status: 500 });
  }

  const token = randomBytes(32).toString("base64url");
  const seed = randomBytes(16).toString("hex");

  const convex = new ConvexHttpClient(convexUrl);
  const { campaignId } = await convex.mutation(api.campaigns.create, {
    secret,
    token,
    mode: parsed.data.mode,
    seed,
  });

  await inngest.send(
    punchRequested.create(
      { campaignId },
      { id: `punch:${campaignId}` },
    ),
  );

  return NextResponse.json({ token }, { status: 201 });
}
