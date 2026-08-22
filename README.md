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

The public counter uses a Vercel Function and Upstash Redis. Umami is useful
for private analytics such as traffic sources, devices, and visit trends, but
it is not a good source for an immediate public ordinal. Redis performs the
atomic increment that assigns the next number to each QR visit.

Create an Upstash Redis database, then add these variables to the Vercel
project environment settings for Preview and Production:

```text
UPSTASH_REDIS_REST_URL=...
UPSTASH_REDIS_REST_TOKEN=...
```

Every first visit to the page is counted, whether it comes from the QR code,
a direct URL, or a shared link. A session is recorded once, so a normal refresh
in the same browser tab does not take another number. This is an anonymous
visitor count rather than a guaranteed count of unique human beings: a
different browser or a cleared session can receive another number.

For local testing of the function itself, use Vercel's local runtime rather
than Vite's static dev server:

```bash
pnpm dlx vercel dev
```
