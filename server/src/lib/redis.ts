import { Redis } from "ioredis";

const REPORT_TTL_SECONDS = 300;

let sharedClient: Redis | null = null;
let unavailable = false;

/**
 * Returns a shared ioredis client when REDIS_URL is configured, or null if disabled/unavailable.
 */
export function getRedisClient(): Redis | null {
  const url = process.env.REDIS_URL;
  if (!url || unavailable) {
    return null;
  }

  if (!sharedClient) {
    sharedClient = new Redis(url, {
      lazyConnect: true,
      maxRetriesPerRequest: 1,
      enableOfflineQueue: false,
    });
    sharedClient.on("error", (err) => {
      if (!unavailable) {
        console.warn("Redis unavailable, continuing without cache:", err.message);
      }
    });
  }

  return sharedClient;
}

function reportCacheKey(userId: number, date: string): string {
  return `reports:${userId}:${date}`;
}

export async function getCachedReport<T>(
  userId: number,
  date: string,
): Promise<T | null> {
  const client = getRedisClient();
  if (!client) return null;

  try {
    if (client.status === "wait") {
      await client.connect();
    }
    const raw = await client.get(reportCacheKey(userId, date));
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}

export async function setCachedReport(
  userId: number,
  date: string,
  payload: unknown,
  ttlSeconds = REPORT_TTL_SECONDS,
): Promise<void> {
  const client = getRedisClient();
  if (!client) return;

  try {
    if (client.status === "wait") {
      await client.connect();
    }
    await client.set(
      reportCacheKey(userId, date),
      JSON.stringify(payload),
      "EX",
      ttlSeconds,
    );
  } catch {
    // Cache writes are best-effort
  }
}

export async function invalidateUserReports(userId: number): Promise<void> {
  const client = getRedisClient();
  if (!client) return;

  try {
    if (client.status === "wait") {
      await client.connect();
    }
    const keys = await client.keys(`reports:${userId}:*`);
    if (keys.length > 0) {
      await client.del(...keys);
    }
  } catch {
    // Cache invalidation is best-effort
  }
}

export async function closeRedis(): Promise<void> {
  if (sharedClient) {
    await sharedClient.quit().catch(() => undefined);
    sharedClient = null;
    unavailable = false;
  }
}
