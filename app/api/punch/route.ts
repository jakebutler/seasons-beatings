import { createHash, randomBytes } from "node:crypto";
import { ConvexHttpClient } from "convex/browser";
import { NextResponse } from "next/server";
import { z } from "zod";
import { api } from "@/convex/_generated/api";
import { inngest } from "@/src/inngest/client";
import { punchRequested } from "@/src/inngest/events";

const StartBody = z.object({ mode: z.enum(["play", "autoplay"]) }).strict();

const HOUR_MS = 3_600_000;
const DAY_MS = 86_400_000;

function clientIp(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) {
    const first = forwarded.split(",")[0]?.trim();
    if (first) return first;
  }
  const real = request.headers.get("x-real-ip")?.trim();
  if (real) return real;
  return "unknown";
}

/** Hash the IP with the service secret so the limits table never stores raw IPs. */
function hashIp(ip: string, secret: string): string {
  return createHash("sha256").update(`${secret}:${ip}`).digest("hex");
}

function parsePositiveInt(raw: string | undefined, fallback: number): number {
  if (raw == null || raw === "") return fallback;
  const n = Number.parseInt(raw, 10);
  return Number.isFinite(n) && n > 0 ? n : fallback;
}

/**
 * Per-IP starts per hour. Production default 3.
 * In development, default 1000 so verify:campaign / repeated local autoplay
 * from one machine still work. Override with PER_IP_CAMPAIGN_LIMIT.
 */
function perIpLimit(): number {
  if (process.env.PER_IP_CAMPAIGN_LIMIT != null) {
    return parsePositiveInt(process.env.PER_IP_CAMPAIGN_LIMIT, 3);
  }
  if (
    process.env.NODE_ENV === "development" ||
    process.env.INNGEST_DEV === "1"
  ) {
    return 1000;
  }
  return 3;
}

function dailyCap(): number {
  const raw = process.env.DAILY_CAMPAIGN_CAP;
  if (raw == null || raw.trim() === "") return 40;
  // Plain digits only: Number() would also take "0x10" and "1e2".
  const n = /^\d+$/.test(raw.trim()) ? Number(raw.trim()) : Number.NaN;
  if (Number.isSafeInteger(n)) return n;
  console.warn(`DAILY_CAMPAIGN_CAP "${raw}" is not a whole number; using 40`);
  return 40;
}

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

  const now = Date.now();
  const ipWindowStart = Math.floor(now / HOUR_MS) * HOUR_MS;
  const dailyWindowStart = Math.floor(now / DAY_MS) * DAY_MS;
  const dayKey = new Date(dailyWindowStart).toISOString().slice(0, 10);
  const ipHash = hashIp(clientIp(request), secret);

  const convex = new ConvexHttpClient(convexUrl);
  const limit = await convex.mutation(api.limits.consumeStart, {
    secret,
    ipKey: `ip:${ipHash}`,
    ipWindowStart,
    ipLimit: perIpLimit(),
    dailyKey: `daily:${dayKey}`,
    dailyWindowStart,
    dailyLimit: dailyCap(),
  });

  if (!limit.ok) {
    return NextResponse.json(
      { reason: limit.reason },
      { status: 429 },
    );
  }

  const token = randomBytes(32).toString("base64url");
  const seed = randomBytes(16).toString("hex");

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
