# hello.markxu.icu

The standalone QR-code landing page for the T-shirt project.

## Local development

```bash
pnpm install
pnpm dev
```

## Deployment

This project is intended to be deployed as its own Vercel project and served
from `hello.markxu.icu`. The QR code should point to:

```text
https://hello.markxu.icu/
```

## QR scan counter

The public counter uses a Vercel Function and Upstash Redis. Each browser gets
an anonymous visitor ID, and Redis performs the atomic operation that assigns
one stable number to that visitor. The page displays that visitor's ordinal
for the current Shanghai day. Umami runs quietly as private analytics and is
not exposed as a public dashboard link.

Create an Upstash Redis database, then add these two required variables to the
Vercel **Production** environment:

```text
UPSTASH_REDIS_REST_URL=...
UPSTASH_REDIS_REST_TOKEN=...
```

Every first visit to the page is counted, whether it comes from the QR code,
a direct URL, or a shared link. Returning in the same browser keeps the same
anonymous number, while the displayed daily ordinal starts over each day at
midnight in Asia/Shanghai. This is not a guaranteed count of unique human
beings: a different browser or a cleared browser profile can receive another
number.

The page has both `noindex, nofollow` metadata and a `robots.txt` rule that
asks compliant crawlers not to fetch it. Before Redis writes, the scan endpoint
also ignores common crawler and social-preview user agents plus browser
prefetch requests. The remaining rate-limit key is a keyed hash of the
Vercel-provided client address; it uses `RATING_COOKIE_SECRET` and is retained
for 60 seconds. This filters ordinary automation without putting a CAPTCHA in
front of genuine QR-code visitors, but cannot prove that every request came
from a unique human being. Ratings deliberately do not use User-Agent blocking:
a false positive there could stop a real visitor from submitting a rating. The
signed anonymous cookie, atomic Redis update, and rating rate limit provide the
stronger protection for that endpoint.

## Umami

Umami is loaded only when `VITE_UMAMI_WEBSITE_ID` is configured. It provides
analytics for traffic sources, devices, and long-term trends; its server-side
credentials are never sent to the browser. For Umami Cloud, keep the default
script URL. For a self-hosted instance, set
`VITE_UMAMI_SCRIPT_URL` to that instance's `/script.js` URL.

```text
VITE_UMAMI_WEBSITE_ID=...
VITE_UMAMI_SCRIPT_URL=https://cloud.umami.is/script.js
VITE_UMAMI_DOMAINS=hello.markxu.icu
```

`VITE_UMAMI_WEBSITE_ID` is the only required Umami value. The script URL has a
Cloud default, and the domain filter is recommended but optional.

For local testing of the function itself, use Vercel's local runtime rather
than Vite's static dev server:

```bash
pnpm dlx vercel dev
```

## Anonymous ratings

The rating section is optional. When a visitor confirms a rating, the function
creates a random, signed `HttpOnly` cookie so that a browser cannot submit
multiple votes as different ratings. No cookie is created when the page merely
loads, and the client-side JavaScript cannot read or modify it. The visitor can
modify their rating later; the aggregate count stays the same while the old
star bucket is moved to the new one. The rating and its random identifier are
retained for up to one year; a hashed IP-based rate-limit key is retained for
60 seconds to reduce abuse.

Set a long, random secret in the Vercel **Production** environment. Never
expose this value as a `VITE_` variable.

```text
RATING_COOKIE_SECRET=...
```

In total, the deployment needs four unique required variables:

```text
UPSTASH_REDIS_REST_URL
UPSTASH_REDIS_REST_TOKEN
RATING_COOKIE_SECRET
VITE_UMAMI_WEBSITE_ID
```

If you want to make the Umami configuration explicit, add the two optional
variables as well:

```text
VITE_UMAMI_SCRIPT_URL=https://cloud.umami.is/script.js
VITE_UMAMI_DOMAINS=hello.markxu.icu
```

For a first deployment, configure those four values only for Production. Do
not reuse the Production Redis credentials in Preview: preview-page visits and
test ratings would otherwise pollute the public counter and rating results.

If you later need a fully working Preview deployment, create a separate
Upstash database and add its URL/token plus a separate `RATING_COOKIE_SECRET`
to Preview. Add a separate Umami website ID only if you also want preview
traffic analytics. Development is only needed if you want `vercel dev` to
access the real Redis-backed functions.
