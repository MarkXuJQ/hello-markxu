import { createHmac } from "node:crypto";
import { Redis } from "@upstash/redis";
import type { VercelRequest, VercelResponse } from "@vercel/node";

const TOTAL_KEY = "hello-markxu:visits:total";
const VISITORS_KEY = "hello-markxu:visits:visitors";
const TODAY_KEY_PREFIX = "hello-markxu:visits:today:";
const RATE_KEY_PREFIX = "hello-markxu:rate:scan:";
const VISITOR_TTL_SECONDS = 60 * 60 * 24 * 365;
const TODAY_VISITORS_TTL_SECONDS = 60 * 60 * 48;
const RATE_WINDOW_SECONDS = 60;
const RATE_LIMIT = 30;

const COUNT_SCRIPT = `
local visitorId = ARGV[1]
local now = tonumber(ARGV[2])
local visitorTtlMilliseconds = tonumber(ARGV[3])
local todayTtlSeconds = tonumber(ARGV[4])
local rateWindowSeconds = tonumber(ARGV[5])
local rateLimit = tonumber(ARGV[6])

local requests = redis.call("INCR", KEYS[4])
if requests == 1 then
  redis.call("EXPIRE", KEYS[4], rateWindowSeconds)
end
if requests > rateLimit then
  return {-1, 0, 0, requests}
end

-- Keep anonymous visitor identifiers as members of one sorted set instead of
-- creating one Redis string key per visitor. Scores are their expiry times.
redis.call("ZREMRANGEBYSCORE", KEYS[1], "-inf", now)
local knownUntil = redis.call("ZSCORE", KEYS[1], visitorId)
local total
if not knownUntil or tonumber(knownUntil) <= now then
  redis.call("ZADD", KEYS[1], now + visitorTtlMilliseconds, visitorId)
  total = tonumber(redis.call("INCR", KEYS[2]))
else
  total = tonumber(redis.call("GET", KEYS[2]) or "0")
end

-- A single short-lived set is enough to calculate today's ordinal exactly.
local addedToday = redis.call("SADD", KEYS[3], visitorId)
if addedToday == 1 then
  redis.call("EXPIRE", KEYS[3], todayTtlSeconds)
end

return {
  1,
  total,
  redis.call("SCARD", KEYS[3]),
  requests
}
`;

type ScanBody = {
  visitorId?: unknown;
};

const AUTOMATED_USER_AGENT =
  /\b(?:adsbot-google|amazonbot|applebot|baiduspider|bingbot|bytespider|chatgpt-user|claudebot|cohere-ai|discordbot|dotbot|duckduckbot|facebookexternalhit|facebot|feedfetcher|gptbot|googlebot|googleother|linkedinbot|mj12bot|petalbot|perplexitybot|pinterestbot|semrushbot|slackbot|slurp|sogou|telegrambot|twitterbot|whatsapp|yandexbot|crawler|spider|archive\.org_bot)\b/i;

function getShanghaiDay(date = new Date()) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Shanghai",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(date);
  const values = Object.fromEntries(
    parts
      .filter(({ type }) => type !== "literal")
      .map(({ type, value }) => [type, value]),
  );

  return `${values.year}-${values.month}-${values.day}`;
}

function getHeader(request: VercelRequest, name: string) {
  const value = request.headers[name];
  return Array.isArray(value) ? value.join(",") : value || "";
}

function getClientAddress(request: VercelRequest) {
  const vercelForwardedFor = getHeader(request, "x-vercel-forwarded-for");
  if (vercelForwardedFor) return vercelForwardedFor.split(",")[0].trim();

  const realIp = getHeader(request, "x-real-ip");
  if (realIp) return realIp;

  // A proxy appends its own address to this list, so prefer the final value
  // instead of trusting a caller-controlled value prepended to the header.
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

function getBody(request: VercelRequest): ScanBody {
  if (typeof request.body === "string") {
    try {
      return JSON.parse(request.body) as ScanBody;
    } catch {
      return {};
    }
  }

  return (request.body ?? {}) as ScanBody;
}

export default async function handler(
  request: VercelRequest,
  response: VercelResponse,
) {
  if (request.method !== "POST") {
    response.setHeader("Allow", "POST");
    return response.status(405).json({ error: "method_not_allowed" });
  }

  if (isAutomatedRequest(request)) {
    response.setHeader("Cache-Control", "no-store");
    response.setHeader("X-Robots-Tag", "noindex, nofollow");
    return response.status(200).json({ ignored: true });
  }

  const body = getBody(request);
  const visitorId = typeof body.visitorId === "string" ? body.visitorId : "";

  if (!/^[a-zA-Z0-9_-]{16,80}$/.test(visitorId)) {
    return response.status(400).json({ error: "invalid_visitor_id" });
  }

  const rateLimitSecret = process.env.RATING_COOKIE_SECRET;
  if (!rateLimitSecret) {
    return response.status(503).json({ error: "counter_not_configured" });
  }

  try {
    const redis = Redis.fromEnv();
    const day = getShanghaiDay();
    // Do not place the browser-generated ID in Redis verbatim. This opaque,
    // keyed token can only be linked back to the browser ID by this function.
    const anonymousVisitorId = hash(visitorId, rateLimitSecret);
    const rateKey = `${RATE_KEY_PREFIX}${hash(
      getClientAddress(request),
      rateLimitSecret,
    )}`;
    const result = await redis
      .createScript<number[]>(COUNT_SCRIPT)
      .eval(
        [
          VISITORS_KEY,
          TOTAL_KEY,
          `${TODAY_KEY_PREFIX}${day}`,
          rateKey,
        ],
        [
          anonymousVisitorId,
          String(Date.now()),
          String(VISITOR_TTL_SECONDS * 1000),
          String(TODAY_VISITORS_TTL_SECONDS),
          String(RATE_WINDOW_SECONDS),
          String(RATE_LIMIT),
        ],
      );

    if (result[0] === -1) {
      response.setHeader("Retry-After", String(RATE_WINDOW_SECONDS));
      return response.status(429).json({ error: "rate_limited" });
    }

    response.setHeader("Cache-Control", "no-store");
    return response.status(200).json({
      total: Number(result[1]),
      dailyOrdinal: Number(result[2]),
      day,
    });
  } catch {
    return response.status(500).json({ error: "counter_unavailable" });
  }
}
