import { appendMarketingQuery, readCampaignId } from "./lib/marketing/attribution";

export const SITE_URL =
  import.meta.env.VITE_SITE_URL?.replace(/\/$/, "") ?? "https://ortholexo.gr";

export const APP_URL =
  import.meta.env.VITE_APP_URL?.replace(/\/$/, "") ?? "https://app.ortholexo.gr";

export function appPath(path: string): string {
  return `${APP_URL}${path.startsWith("/") ? path : `/${path}`}`;
}

/** App URL with cross-domain `mkt_cid` when a campaign cookie is set. */
export function marketingAppUrl(path = ""): string {
  const base = path ? appPath(path) : APP_URL;
  return appendMarketingQuery(base, readCampaignId());
}
