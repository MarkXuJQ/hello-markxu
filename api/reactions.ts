import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { Redis } from "@upstash/redis";
import type { VercelRequest, VercelResponse } from "@vercel/node";

const RATINGS_KEY = "hello-markxu:ratings";
const RATING_VOTES_KEY = "hello-markxu:ratings:votes";
const RATING_EXPIRIES_KEY = "hello-markxu:ratings:expires";
const RATE_KEY_PREFIX = "hello-markxu:rate:rating:";
const RATING_COOKIE_NAME = "hello-markxu-rating";
const RATING_TTL_SECONDS = 60 * 60 * 24 * 365;
const RATING_TTL_MILLISECONDS = RATING_TTL_SECONDS * 1000;
const RATE_WINDOW_SECONDS = 60;
const RATE_LIMIT = 10;
const EXPIRED_RATING_CLEANUP_LIMIT = 128;
const VALID_RATINGS = new Set(["1", "2", "3", "4", "5"]);

const VOTE_SCRIPT = `
local ratingsKey = KEYS[1]
local votesKey = KEYS[2]
local expiriesKey = KEYS[3]
local visitorId = ARGV[1]
local rating = ARGV[2]
local now = tonumber(ARGV[3])
local expiresAt = tonumber(ARGV[4])
local cleanupLimit = tonumber(ARGV[5])

local function decrementRating(value)
  local count = redis.call("HINCRBY", ratingsKey, value, -1)
  if count <= 0 then
    redis.call("HDEL", ratingsKey, value)
  end
end

-- Individual votes live as fields in one hash. The sorted set gives those
-- fields a per-vote expiry without creating one top-level Redis string per
-- anonymous browser.
local expiredIds = redis.call(
  "ZRANGEBYSCORE", expiriesKey, "-inf", now, "LIMIT", 0, cleanupLimit
)
for _, expiredId in ipairs(expiredIds) do
  local expiredRating = redis.call("HGET", votesKey, expiredId)
  if expiredRating then
    decrementRating(expiredRating)
    redis.call("HDEL", votesKey, expiredId)
  end
  redis.call("ZREM", expiriesKey, expiredId)
end

local previous = redis.call("HGET", votesKey, visitorId)
if not previous then
  redis.call("HSET", votesKey, visitorId, rating)
  redis.call("ZADD", expiriesKey, expiresAt, visitorId)
  redis.call("HINCRBY", ratingsKey, rating, 1)
  return {1, rating}
end

if previous == rating then
  redis.call("ZADD", expiriesKey, expiresAt, visitorId)
  return {2, rating}
end

decrementRating(previous)
redis.call("HSET", votesKey, visitorId, rating)
redis.call("ZADD", expiriesKey, expiresAt, visitorId)
redis.call("HINCRBY", ratingsKey, rating, 1)

return {2, rating}
`;

const READ_RATINGS_SCRIPT = `
local ratingsKey = KEYS[1]
local votesKey = KEYS[2]
local expiriesKey = KEYS[3]
local visitorId = ARGV[1]
local now = tonumber(ARGV[2])
local cleanupLimit = tonumber(ARGV[3])

local function decrementRating(value)
  local count = redis.call("HINCRBY", ratingsKey, value, -1)
  if count <= 0 then
    redis.call("HDEL", ratingsKey, value)
  end
end

local expiredIds = redis.call(
  "ZRANGEBYSCORE", expiriesKey, "-inf", now, "LIMIT", 0, cleanupLimit
)
for _, expiredId in ipairs(expiredIds) do
  local expiredRating = redis.call("HGET", votesKey, expiredId)
  if expiredRating then
    decrementRating(expiredRating)
    redis.call("HDEL", votesKey, expiredId)
  end
  redis.call("ZREM", expiriesKey, expiredId)
end

local voted = false
if visitorId ~= "" then
  voted = redis.call("HGET", votesKey, visitorId) or false
end

return {redis.call("HGETALL", ratingsKey), voted}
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

function isValidRating(value: unknown): value is string {
  return typeof value === "string" && VALID_RATINGS.has(value);
}

async function getRatingsAndVote(redis: Redis, visitorId: string | null) {
  const result = await redis
    .createScript<unknown>(READ_RATINGS_SCRIPT)
    .eval(
      [RATINGS_KEY, RATING_VOTES_KEY, RATING_EXPIRIES_KEY],
      [
        visitorId ?? "",
        String(Date.now()),
        String(EXPIRED_RATING_CLEANUP_LIMIT),
      ],
    );

  if (!Array.isArray(result)) {
    throw new Error("Unexpected ratings result");
  }

  return {
    ratings: parseHgetall(result[0]),
    voted: isValidRating(result[1]) ? result[1] : null,
  };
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
      const { ratings, voted } = await getRatingsAndVote(redis, visitorId);

      return response.status(200).json({
        ratings,
        voted,
      });
    } catch (error) {
      console.error("Unable to read hello-markxu ratings", error);
      return response.status(500).json({ error: "ratings_unavailable" });
    }
  }

  if (request.method !== "POST") {
    response.setHeader("Allow", "GET, POST");
    return response.status(405).json({ error: "method_not_allowed" });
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
    const result = await redis
      .createScript<unknown>(VOTE_SCRIPT)
      .eval(
        [RATINGS_KEY, RATING_VOTES_KEY, RATING_EXPIRIES_KEY],
        [
          visitorId,
          rating,
          String(Date.now()),
          String(Date.now() + RATING_TTL_MILLISECONDS),
          String(EXPIRED_RATING_CLEANUP_LIMIT),
        ],
      );

    if (!Array.isArray(result) || typeof result[0] !== "number") {
      throw new Error("Unexpected vote result");
    }

    // Renew the anonymous browser identity whenever it successfully votes.
    writeSignedAnonymousId(request, response, visitorId, cookieSecret);

    const { ratings, voted } = await getRatingsAndVote(redis, visitorId);
    return response.status(result[0] === 1 ? 201 : 200).json({
      ratings,
      voted,
      updated: result[0] === 2,
    });
  } catch (error) {
    console.error("Unable to save hello-markxu rating", error);
    return response.status(500).json({ error: "rating_failed" });
  }
}
