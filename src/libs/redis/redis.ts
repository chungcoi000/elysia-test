import Redis from 'ioredis'
import { env } from '@config/env'

export const redis = new Redis(env.REDIS_URL, {
  maxRetriesPerRequest: null,
  enableReadyCheck: true,
  lazyConnect: true,
})

export async function deleteByPattern(pattern: string) {
  const keys = await redis.keys(pattern)
  if (keys.length) {
    await redis.del(keys)
    console.log(`🗑️ Deleted ${keys.length} cache keys: ${pattern}`)
  }
}

export async function testRedisConnection(retries = 5, delay = 3000) {
  for (let i = 1; i <= retries; i++) {
    try {
      await redis.connect()
      const pong = await redis.ping()
      console.log('✅ Redis connected:', pong)
      return
    } catch (err: any) {
      console.error(`❌ Redis connection failed (attempt ${i}/${retries}):`, err.message)
      if (i === retries) {
        console.error('🔴 Redis max retries reached. Exiting...')
        process.exit(1)
      }
      console.log(`⏳ Retrying in ${delay / 1000}s...`)
      await Bun.sleep(delay)
    }
  }
}