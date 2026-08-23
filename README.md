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

Create an Upstash Redis database, then add these variables to the Vercel
project environment settings for Preview and Production:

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

For local testing of the function itself, use Vercel's local runtime rather
than Vite's static dev server:

```bash
pnpm dlx vercel dev
```
