import type { VercelRequest, VercelResponse } from "@vercel/node";

import {
  leadIdempotencyKey,
  MARKETING_EVENTS,
  trackMarketingEventOnce,
} from "../src/lib/marketing/server-track";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MAX_NAME = 120;
const MAX_EMAIL = 254;
const MAX_MESSAGE = 4000;
const RATE_WINDOW_MS = 60_000;
const RATE_MAX = 5;
const CONTACT_INBOX = "contact@nexaipla.com";
const VERIFIED_SENDER = "Ορθόλεξο <contact@mail.nexaipla.com>";
const LEGACY_ADDRESSES = new Set(["info@nexaipla.com", "support@nexaipla.com"]);

function addressOf(value: string): string {
  const match = value.match(/<([^>]+)>/);
  return (match?.[1] ?? value).trim().toLowerCase();
}

/** Production may still have info@ or support@; those go to the current inbox. */
function contactInbox(raw: string | undefined): string {
  const value = raw?.trim();
  if (!value || LEGACY_ADDRESSES.has(addressOf(value))) return CONTACT_INBOX;
  return value;
}

function contactSender(raw: string | undefined): string {
  const value = raw?.trim();
  if (!value || addressOf(value) === "info@nexaipla.com") return VERIFIED_SENDER;
  return value;
}

const recentByIp = new Map<string, number[]>();

function clientIp(req: VercelRequest): string {
  const forwarded = req.headers["x-forwarded-for"];
  if (typeof forwarded === "string" && forwarded.trim()) {
    return forwarded.split(",")[0]!.trim();
  }
  return req.socket?.remoteAddress ?? "unknown";
}

function isRateLimited(ip: string): boolean {
  const now = Date.now();
  const recent = (recentByIp.get(ip) ?? []).filter((t) => now - t < RATE_WINDOW_MS);
  if (recent.length >= RATE_MAX) {
    recentByIp.set(ip, recent);
    return true;
  }
  recent.push(now);
  recentByIp.set(ip, recent);
  return false;
}

type ContactBody = {
  name?: string;
  email?: string;
  message?: string;
  botcheck?: string;
};

function parseBody(req: VercelRequest): ContactBody {
  const raw = req.body;
  if (typeof raw === "string") {
    try {
      return JSON.parse(raw) as ContactBody;
    } catch {
      return {};
    }
  }
  if (raw && typeof raw === "object") {
    return raw as ContactBody;
  }
  return {};
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method === "OPTIONS") {
    res.setHeader("Access-Control-Allow-Origin", "*");
    res.setHeader("Access-Control-Allow-Methods", "POST, OPTIONS");
    res.setHeader("Access-Control-Allow-Headers", "Content-Type");
    return res.status(204).end();
  }

  if (req.method !== "POST") {
    return res.status(405).json({ error: "method not allowed" });
  }

  if (isRateLimited(clientIp(req))) {
    return res.status(429).json({ error: "too many requests" });
  }

  const body = parseBody(req);

  if (typeof body.botcheck === "string" && body.botcheck.trim()) {
    return res.status(200).json({ ok: true });
  }

  const name = typeof body.name === "string" ? body.name.trim() : "";
  const email = typeof body.email === "string" ? body.email.trim() : "";
  const message = typeof body.message === "string" ? body.message.trim() : "";

  if (!name || name.length > MAX_NAME) {
    return res.status(400).json({ error: "invalid name" });
  }
  if (!email || !EMAIL_RE.test(email) || email.length > MAX_EMAIL) {
    return res.status(400).json({ error: "invalid email" });
  }
  if (!message || message.length > MAX_MESSAGE) {
    return res.status(400).json({ error: "invalid message" });
  }

  const apiKey = process.env.RESEND_API_KEY?.trim();
  if (!apiKey) {
    console.error("[contact] RESEND_API_KEY is not configured");
    return res.status(503).json({ error: "email service unavailable" });
  }

  const to = contactInbox(process.env.CONTACT_TO);
  const from = contactSender(process.env.CONTACT_FROM);
  const subject = `[Ορθόλεξο] Μήνυμα από ${name}`;

  const text = [
    "Νέο μήνυμα από τη φόρμα επικοινωνίας του ortholexo.gr",
    "",
    `Όνομα: ${name}`,
    `Email: ${email}`,
    "",
    "Μήνυμα:",
    message,
    "",
    `Υποβλήθηκε: ${new Date().toISOString()}`,
  ].join("\n");

  try {
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from,
        to: [to],
        reply_to: email,
        subject,
        text,
      }),
    });

    if (!response.ok) {
      const detail = await response.text();
      console.error("[contact] Resend error", response.status, detail);
      return res.status(502).json({ error: "failed to send email" });
    }

    await queueContactForEmailMarketing({ name, email, message, subject });

    const leadSource = "ortholexo_contact_form";
    try {
      await trackMarketingEventOnce(
        leadIdempotencyKey(name, email, leadSource),
        MARKETING_EVENTS.leadSubmitted,
        { kind: "lead", source: leadSource },
      );
    } catch (trackErr) {
      console.error("[contact] analytics track failed:", trackErr);
    }

    return res.status(200).json({ ok: true });
  } catch (err) {
    console.error("[contact]", err);
    return res.status(500).json({ error: "internal error" });
  }
}

/** Same reply pipeline as EmailMarketing: Cursor drafts → /replies approve. */
async function queueContactForEmailMarketing(opts: {
  name: string;
  email: string;
  message: string;
  subject: string;
}) {
  const base = process.env.EMAIL_MARKETING_URL?.replace(/\/$/, "");
  const secret = process.env.EMAIL_MARKETING_HOOK_SECRET?.trim();
  if (!base || !secret) return;

  try {
    const response = await fetch(`${base}/api/webhooks/contact`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${secret}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        productSlug: process.env.EMAIL_MARKETING_PRODUCT_SLUG ?? "ortholexo",
        fromEmail: opts.email,
        externalUser: opts.name,
        bodyText: opts.message,
        subject: opts.subject,
        source: "ortholexo_contact_form",
      }),
    });
    if (!response.ok) {
      console.error(
        "[contact] EmailMarketing ingest failed:",
        response.status,
        await response.text(),
      );
    }
  } catch (err) {
    console.error("[contact] EmailMarketing ingest error:", err);
  }
}
