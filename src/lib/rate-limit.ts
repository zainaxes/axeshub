import { NextResponse } from "next/server";

/**
 * Simple in-memory rate limiter for API routes.
 * Uses a sliding window algorithm with automatic cleanup.
 *
 * For production at scale, replace with @upstash/ratelimit + Redis.
 * This in-memory approach works well for single-instance deployments (Vercel, VPS).
 *
 * NOTE: On serverless platforms like Vercel, each cold start resets the map.
 * This is acceptable — it still prevents sustained abuse within a warm instance.
 */

interface RateLimitEntry {
  count: number;
  resetAt: number;
}

const rateLimitMap = new Map<string, RateLimitEntry>();

// Cleanup stale entries every 60 seconds to prevent memory leak
let lastCleanup = Date.now();
const CLEANUP_INTERVAL = 60_000;

function cleanupStaleEntries() {
  const now = Date.now();
  if (now - lastCleanup < CLEANUP_INTERVAL) return;
  lastCleanup = now;

  for (const [key, entry] of rateLimitMap) {
    if (now > entry.resetAt) {
      rateLimitMap.delete(key);
    }
  }
}

/**
 * Check rate limit for a given identifier (IP address, API key, etc.)
 *
 * @param identifier - Unique identifier for the client (usually IP)
 * @param limit - Maximum requests allowed in the window
 * @param windowMs - Time window in milliseconds (default: 60 seconds)
 * @returns { allowed, remaining, resetAt } or a NextResponse if rate limited
 */
export function checkRateLimit(
  identifier: string,
  limit: number = 60,
  windowMs: number = 60_000
): { allowed: true; remaining: number } | { allowed: false; response: NextResponse } {
  cleanupStaleEntries();

  const now = Date.now();
  const entry = rateLimitMap.get(identifier);

  if (!entry || now > entry.resetAt) {
    // New window
    rateLimitMap.set(identifier, { count: 1, resetAt: now + windowMs });
    return { allowed: true, remaining: limit - 1 };
  }

  if (entry.count >= limit) {
    const retryAfter = Math.ceil((entry.resetAt - now) / 1000);
    return {
      allowed: false,
      response: NextResponse.json(
        { error: "Too many requests. Please try again later." },
        {
          status: 429,
          headers: {
            "Retry-After": String(retryAfter),
            "X-RateLimit-Limit": String(limit),
            "X-RateLimit-Remaining": "0",
            "X-RateLimit-Reset": String(Math.ceil(entry.resetAt / 1000)),
          },
        }
      ),
    };
  }

  entry.count++;
  return { allowed: true, remaining: limit - entry.count };
}

/**
 * Extract client IP from request headers.
 * Works with Vercel, Cloudflare, and standard proxies.
 */
export function getClientIp(req: Request): string {
  const headers = new Headers(req.headers);
  return (
    headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    headers.get("x-real-ip") ||
    headers.get("cf-connecting-ip") ||
    "unknown"
  );
}
