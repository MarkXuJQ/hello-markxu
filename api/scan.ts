import { Redis } from "@upstash/redis";
import type { VercelRequest, VercelResponse } from "@vercel/node";

const VISITOR_COUNTER_KEY = "hello-markxu:visits";

export default async function handler(
  request: VercelRequest,
  response: VercelResponse,
) {
  if (request.method !== "POST") {
    response.setHeader("Allow", "POST");
    return response.status(405).json({ error: "method_not_allowed" });
  }

  try {
    const redis = Redis.fromEnv();
    const total = await redis.incr(VISITOR_COUNTER_KEY);

    response.setHeader("Cache-Control", "no-store");
    return response.status(200).json({
      ordinal: total,
      total,
    });
  } catch {
    return response.status(500).json({ error: "counter_unavailable" });
  }
}
