import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { Redis } from "@upstash/redis";
import type { VercelRequest, VercelResponse } from "@vercel/node";

const RATINGS_KEY = "hello-markxu:ratings";
const RATING_KEY_PREFIX = "hello-markxu:rating:";
const RATE_KEY_PREFIX = "hello-markxu:rate:rating:";
const RATING_COOKIE_NAME = "hello-markxu-rating";
const RATING_TTL_SECONDS = 60 * 60 * 24 * 365;
const RATE_WINDOW_SECONDS = 60;
const RATE_LIMIT = 10;
const VALID_RATINGS = new Set(["1", "2", "3", "4", "5"]);
const AUTOMATED_USER_AGENT =
  /\b(?:adsbot-google|amazonbot|applebot|baiduspider|bingbot|bytespider|chatgpt-user|claudebot|cohere-ai|discordbot|dotbot|duckduckbot|facebookexternalhit|facebot|feedfetcher|gptbot|googlebot|googleother|linkedinbot|mj12bot|petalbot|perplexitybot|pinterestbot|semrushbot|slackbot|slurp|sogou|telegrambot|twitterbot|whatsapp|yandexbot|crawler|spider|archive\.org_bot)\b/i;

const VOTE_SCRIPT = `
local visitorRatingKey = KEYS[1]
local ratingsKey = KEYS[2]
local rating = ARGV[1]
local ttl = tonumber(ARGV[2])

local previous = redis.call("GET", visitorRatingKey)
if not previous then
  redis.call("SET", visitorRatingKey, rating, "EX", ttl)
  redis.call("HINCRBY", ratingsKey, rating, 1)
  return {1, rating}
end

if previous == rating then
  return {2, rating}
end

redis.call("HINCRBY", ratingsKey, previous, -1)
redis.call("SET", visitorRatingKey, rating, "EX", ttl)
redis.call("HINCRBY", ratingsKey, rating, 1)

return {2, rating}
`;

type RatingBody = {
  rating?: unknown;
  privacyConsent?: unknown;
  update?: unknown;
};

function getHeader(request: VercelRequest, name: string) {
  const value = request.headers[name];
  return Array.isArray(value) ? value.join(",") : value || "";
}

function getClientAddress(request: VercelRequest) {
  const vercelForwardedFor = getHeader(request, "x-vercel-forwarded-for");
  if (vercelForwardedFor) return vercelForwardedFor.split(",")[0].trim();

  const realIp = getHeader(request, "x-real-ip");
  if (realIp) return realIp;

  const forwarded = getHeader(request, "x-forwarded-for");
  const addresses = forwarded.split(",");
  return addresses[addresses.length - 1]?.trim() || "unknown";
}

function isAutomatedRequest(request: VercelRequest) {
  const userAgent = getHeader(request, "user-agent");
  const purpose = `${getHeader(request, "purpose")} ${getHeader(request, "sec-purpose")} ${getHeader(request, "x-moz")}`;
  return AUTOMATED_USER_AGENT.test(userAgent) || /prefetch|prerender/i.test(purpose);
}

function hash(value: string, secret: string) {
  return createHmac("sha256", secret).update(value).digest("hex").slice(0, 32);
}

function parseHgetall(raw: unknown): Record<string, number> {
  if (raw && typeof raw === "object" && !Array.isArray(raw)) {
    return Object.fromEntries(
      Object.entries(raw as Record<string, unknown>).map(([rating, count]) => [
        rating,
        Number(count) || 0,
      ]),
    );
  }

  // Kept for compatibility with Redis clients that return alternating key/value arrays.
  if (Array.isArray(raw)) {
    const result: Record<string, number> = {};
    for (let index = 0; index < raw.length; index += 2) {
      result[String(raw[index])] = Number(raw[index + 1]) || 0;
    }
    return result;
  }

  return {};
}

function getBody(request: VercelRequest): RatingBody {
  if (typeof request.body === "string") {
    try {
      return JSON.parse(request.body) as RatingBody;
    } catch {
      return {};
    }
  }

  return (request.body ?? {}) as RatingBody;
}

function readCookie(request: VercelRequest, name: string) {
  const cookie = request.headers.cookie;
  if (!cookie) return null;

  for (const item of cookie.split(";")) {
    const [key, ...value] = item.trim().split("=");
    if (key === name) return value.join("=") || null;
  }

  return null;
}

function isValidAnonymousId(value: string) {
  return /^[a-zA-Z0-9_-]{32,64}$/.test(value);
}

function signAnonymousId(id: string, secret: string) {
  return createHmac("sha256", secret).update(id).digest("base64url");
}

function readSignedAnonymousId(request: VercelRequest, secret: string) {
  const stored = readCookie(request, RATING_COOKIE_NAME);
  if (!stored) return null;

  const [id, signature, ...rest] = stored.split(".");
  if (!id || !signature || rest.length > 0 || !isValidAnonymousId(id)) {
    return null;
  }

  const expected = signAnonymousId(id, secret);
  const signatureBuffer = Buffer.from(signature);
  const expectedBuffer = Buffer.from(expected);
  if (signatureBuffer.length !== expectedBuffer.length) return null;

  return timingSafeEqual(signatureBuffer, expectedBuffer) ? id : null;
}

function createAnonymousId() {
  return randomBytes(24).toString("base64url");
}

function shouldSecureCookie(request: VercelRequest) {
  const forwardedProto = request.headers["x-forwarded-proto"];
  const value = Array.isArray(forwardedProto)
    ? forwardedProto[0]
    : forwardedProto;

  return value?.split(",")[0]?.trim() === "https" || !!process.env.VERCEL_ENV;
}

function writeSignedAnonymousId(
  request: VercelRequest,
  response: VercelResponse,
  id: string,
  secret: string,
) {
  const value = `${id}.${signAnonymousId(id, secret)}`;
  const secure = shouldSecureCookie(request) ? "; Secure" : "";
  response.setHeader(
    "Set-Cookie",
    `${RATING_COOKIE_NAME}=${value}; Max-Age=${RATING_TTL_SECONDS}; Path=/; HttpOnly${secure}; SameSite=Lax`,
  );
}

async function getRatings(redis: Redis) {
  return parseHgetall(await redis.hgetall(RATINGS_KEY));
}

export default async function handler(
  request: VercelRequest,
  response: VercelResponse,
) {
  response.setHeader("Cache-Control", "private, no-store");

  const cookieSecret = process.env.RATING_COOKIE_SECRET;

  if (request.method === "GET") {
    if (!cookieSecret) {
      return response.status(503).json({ error: "rating_not_configured" });
    }

    try {
      const redis = Redis.fromEnv();
      const visitorId = readSignedAnonymousId(request, cookieSecret);
      const [ratings, voted] = await Promise.all([
        getRatings(redis),
        visitorId ? redis.get<string>(`${RATING_KEY_PREFIX}${visitorId}`) : null,
      ]);

      return response.status(200).json({
        ratings,
        voted: voted ?? null,
      });
    } catch {
      return response.status(500).json({ error: "ratings_unavailable" });
    }
  }

  if (request.method !== "POST") {
    response.setHeader("Allow", "GET, POST");
    return response.status(405).json({ error: "method_not_allowed" });
  }

  if (isAutomatedRequest(request)) {
    response.setHeader("X-Robots-Tag", "noindex, nofollow");
    return response.status(204).end();
  }

  const body = getBody(request);
  const rating = typeof body.rating === "number" ? String(body.rating) : body.rating;

  if (body.privacyConsent !== true) {
    return response.status(428).json({ error: "consent_required" });
  }
  if (typeof rating !== "string" || !VALID_RATINGS.has(rating)) {
    return response.status(400).json({ error: "invalid_rating" });
  }
  if (!cookieSecret) {
    return response.status(503).json({ error: "rating_not_configured" });
  }

  try {
    const redis = Redis.fromEnv();
    const rateKey = `${RATE_KEY_PREFIX}${hash(getClientAddress(request), cookieSecret)}`;
    const requests = await redis.incr(rateKey);
    if (requests === 1) await redis.expire(rateKey, RATE_WINDOW_SECONDS);
    if (requests > RATE_LIMIT) {
      response.setHeader("Retry-After", String(RATE_WINDOW_SECONDS));
      return response.status(429).json({ error: "rate_limited" });
    }

    const existingVisitorId = readSignedAnonymousId(request, cookieSecret);
    if (body.update === true && !existingVisitorId) {
      return response.status(409).json({ error: "rating_identity_missing" });
    }
    const visitorId = existingVisitorId ?? createAnonymousId();
    const result = (await redis
      .createScript<[number, string]>(VOTE_SCRIPT)
      .eval(
        [`${RATING_KEY_PREFIX}${visitorId}`, RATINGS_KEY],
        [rating, String(RATING_TTL_SECONDS)],
      )) as [number, string];

    if (!existingVisitorId) {
      writeSignedAnonymousId(request, response, visitorId, cookieSecret);
    }

    const ratings = await getRatings(redis);
    return response.status(result[0] === 1 ? 201 : 200).json({
      ratings,
      voted: result[1],
      updated: result[0] === 2,
    });
  } catch {
    return response.status(500).json({ error: "rating_failed" });
  }
}
