import type { BeforeSend } from "@vercel/analytics/react";

const EMAIL_PARAM = /email|e-mail|mail/i;
const EMAIL_VALUE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function redactUrl(url: string): string {
  try {
    const u = new URL(url);
    for (const key of [...u.searchParams.keys()]) {
      const value = u.searchParams.get(key) ?? "";
      if (EMAIL_PARAM.test(key) || EMAIL_VALUE.test(value)) {
        u.searchParams.set(key, "[redacted]");
      }
    }
    return u.toString();
  } catch {
    return url;
  }
}

export const analyticsBeforeSend: BeforeSend = (event) => ({
  ...event,
  url: redactUrl(event.url),
});