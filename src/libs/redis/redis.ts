import Redis from 'ioredis'
import { env } from '@config/env'
import { logger } from '@libs/logger'

export const redis = new Redis(env.REDIS_URL, {
  maxRetriesPerRequest: null,
  enableReadyCheck: true,
  lazyConnect: true,
})

export async function deleteByPattern(pattern: string) {
  const keys = await redis.keys(pattern)
  if (keys.length) {
    await redis.del(keys)
    logger.log(`Deleted ${keys.length} cache keys: ${pattern}`, 'Redis')
  }
}

export async function getKeysTtl(pattern: string): Promise<Array<{ key: string; ttl: number }>> {
  const keys = await redis.keys(pattern)
  if (!keys.length) return []
  const ttls = await Promise.all(keys.map(k => redis.ttl(k)))
  return keys.map((key, i) => ({ key, ttl: ttls[i] }))
}

export async function testRedisConnection(retries = 5, delay = 3000) {
  for (let i = 1; i <= retries; i++) {
    try {
      await redis.connect()
      const pong = await redis.ping()
      logger.log(`Redis connected: ${pong}`, 'Redis')
      return
    } catch (err: any) {
      logger.error(`Redis connection failed (attempt ${i}/${retries}): ${err.message}`, undefined, 'Redis')
      if (i === retries) {
        logger.error('Redis max retries reached. Exiting...', undefined, 'Redis')
        process.exit(1)
      }
      logger.log(`Retrying in ${delay / 1000}s...`, 'Redis')
      await Bun.sleep(delay)
    }
  }
}