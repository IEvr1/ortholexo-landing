import { createHash } from "node:crypto";

import { track } from "@vercel/analytics/server";

export const MARKETING_EVENTS = {
  leadSubmitted: "lead_submitted",
} as const;

type TrackData = Record<string, string | number | boolean | null>;

const seenKeys = new Set<string>();

/** Idempotency bucket: 300s windows so webhook retries do not duplicate events. */
export function leadIdempotencyKey(name: string, email: string, source: string): string {
  const bucketSec = Math.floor(Date.now() / 300_000) * 300;
  const digest = createHash("sha256")
    .update(`${name}|${email}|${source}|${bucketSec}`)
    .digest("hex");
  return `ortholexo:lead:${digest}`;
}

export async function trackMarketingEventOnce(
  idempotencyKey: string,
  eventName: string,
  data?: TrackData,
): Promise<boolean> {
  const key = idempotencyKey.slice(0, 255);
  if (seenKeys.has(key)) return false;
  seenKeys.add(key);
  if (seenKeys.size > 10_000) seenKeys.clear();

  await track(eventName, data);
  return true;
}