import { ConvexHttpClient } from "convex/browser";
import { NextResponse } from "next/server";
import { z } from "zod";
import { api } from "@/convex/_generated/api";
import { inngest } from "@/src/inngest/client";

const InputBody = z
  .object({
    token: z.string().min(40),
    inputId: z.string().uuid(),
    kind: z.enum(["answer", "cancel", "jab", "charge", "combo", "react", "bell"]),
    choice: z.string().max(32).optional(),
  })
  .strict();

export async function POST(request: Request) {
  let json: unknown;
  try {
    json = await request.json();
  } catch {
    return NextResponse.json({ error: "invalid json" }, { status: 400 });
  }

  const parsed = InputBody.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json({ error: "invalid body" }, { status: 400 });
  }

  const convexUrl = process.env.NEXT_PUBLIC_CONVEX_URL;
  const secret = process.env.SERVICE_SECRET;
  if (!convexUrl || !secret) {
    return NextResponse.json({ error: "convex not configured" }, { status: 500 });
  }

  const convex = new ConvexHttpClient(convexUrl);
  const result = await convex.mutation(api.inputs.accept, {
    secret,
    token: parsed.data.token,
    inputId: parsed.data.inputId,
    kind: parsed.data.kind,
    choice: parsed.data.choice,
  });

  if (result.status === "not-found") {
    return NextResponse.json({ reason: "invalid" }, { status: 422 });
  }
  if (result.status === "not-open") {
    return NextResponse.json({ reason: "not-open" }, { status: 409 });
  }
  if (result.status === "invalid") {
    return NextResponse.json({ reason: "invalid" }, { status: 422 });
  }
  if (result.status === "cap") {
    return NextResponse.json({ reason: "cap" }, { status: 429 });
  }

  if (result.events.length > 0) {
    await inngest.send(
      result.events.map((ev) => ({
        name: ev.name,
        data: ev.data,
        id: ev.id,
      })),
    );
  }

  return NextResponse.json({ status: "accepted" }, { status: 202 });
}
