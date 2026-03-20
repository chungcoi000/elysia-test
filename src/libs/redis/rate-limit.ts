import { redis } from './redis'

interface RateLimitOptions {
  key: string
  limit: number
  window: number
}

export async function rateLimit({ key, limit, window }: RateLimitOptions) {
  const redisKey = `rate_limit:${key}`

  const current = await redis.incr(redisKey)
  if (current === 1) {
    await redis.expire(redisKey, window)
  }

  const ttl = await redis.ttl(redisKey)

  return {
    current,
    limit,
    remaining: Math.max(0, limit - current),
    resetIn: ttl,
    exceeded: current > limit,
  }
}