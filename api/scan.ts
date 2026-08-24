import { createHmac } from "node:crypto";
import { Redis } from "@upstash/redis";
import type { VercelRequest, VercelResponse } from "@vercel/node";

const TOTAL_KEY = "hello-markxu:visits";
const VISITOR_KEY_PREFIX = "hello-markxu:visitor:";
const VISITS_DAY_KEY_PREFIX = "hello-markxu:trend:visits:";
const VISITS_DAY_TOTAL_KEY_PREFIX = "hello-markxu:trend:total:";
const VISITOR_DAY_KEY_PREFIX = "hello-markxu:visitor-day:";
const RATE_KEY_PREFIX = "hello-markxu:rate:";
const VISITOR_TTL_SECONDS = 60 * 60 * 24 * 365;
const RATE_WINDOW_SECONDS = 60;
const RATE_LIMIT = 30;

const COUNT_SCRIPT = `
local requests = redis.call("INCR", KEYS[4])
if requests == 1 then
  redis.call("EXPIRE", KEYS[4], ARGV[3])
end
if requests > tonumber(ARGV[4]) then
  return {-1, 0, 0, requests}
end

local stored = redis.call("GET", KEYS[1])
local ordinal
if stored then
  ordinal = tonumber(stored)
else
  ordinal = redis.call("INCR", KEYS[2])
  redis.call("SET", KEYS[1], ordinal, "EX", ARGV[2])
end

redis.call("SADD", KEYS[3], ARGV[1])
redis.call("EXPIRE", KEYS[3], 7776000)

local dailyStored = redis.call("GET", KEYS[5])
local dailyOrdinal
if dailyStored then
  dailyOrdinal = tonumber(dailyStored)
else
  dailyOrdinal = redis.call("INCR", KEYS[6])
  redis.call("SET", KEYS[5], dailyOrdinal, "EX", 172800)
end

return {
  1,
  ordinal,
  redis.call("GET", KEYS[2]),
  dailyOrdinal,
  redis.call("GET", KEYS[6]),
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
    const rateKey = `${RATE_KEY_PREFIX}${hash(
      getClientAddress(request),
      rateLimitSecret,
    )}`;
    const result = await redis
      .createScript<number[]>(COUNT_SCRIPT)
      .eval(
        [
          `${VISITOR_KEY_PREFIX}${visitorId}`,
          TOTAL_KEY,
          `${VISITS_DAY_KEY_PREFIX}${day}`,
          rateKey,
          `${VISITOR_DAY_KEY_PREFIX}${day}:${visitorId}`,
          `${VISITS_DAY_TOTAL_KEY_PREFIX}${day}`,
        ],
        [
          visitorId,
          String(VISITOR_TTL_SECONDS),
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
      ordinal: Number(result[1]),
      total: Number(result[2]),
      dailyOrdinal: Number(result[3]),
      dailyTotal: Number(result[4]),
      day,
    });
  } catch {
    return response.status(500).json({ error: "counter_unavailable" });
  }
}
