# Privacy and analytics (ortholexo.gr)

## Vercel Web Analytics

The marketing site loads `@vercel/analytics` in `src/main.tsx`. Page views and custom server events are processed by [Vercel Web Analytics](https://vercel.com/docs/analytics). We do not send form field contents (name, email, message) to Analytics.

`beforeSend` strips email-like query parameter names and values from URLs before events leave the browser.

## Campaign attribution (`mkt_cid`)

UTM query parameters (`utm_source`, `utm_medium`, `utm_campaign`, `utm_content`) are read once on first visit and stored in a first-party cookie `mkt_cid` for 90 days (`SameSite=Lax`, site-wide path).

- Cookie value format: `p:{platform}|c:{campaign}|x:{content}` (max 255 characters).
- Cross-domain handoff to `app.ortholexo.gr` uses the `mkt_cid` query parameter on outbound app links.
- If there are no UTMs and no inbound `mkt_cid`, we do not invent a “direct” campaign id.

## Server events (contact form)

After a successful contact email via Resend, `api/contact.ts` records a deduplicated `lead_submitted` event with `@vercel/analytics/server`. Idempotency uses `ortholexo:lead:{sha256}` where the hash covers name, email, source, and a 300-second time bucket.

## Data you provide

The contact form posts to our API and sends email through Resend; that flow is separate from Vercel Analytics. See the site privacy policy for retention and rights.