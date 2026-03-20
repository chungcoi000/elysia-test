import { Elysia } from 'elysia'
import { rateLimit } from '@libs/redis/rate-limit'
import { throwError } from './helper'
import { ERROR_MESSAGE, ERROR_STATUS } from '@constant/index'

interface RateLimitConfig {
  limit?: number
  window?: number
}

export function rateLimitPlugin({ limit = 60, window = 60 }: RateLimitConfig = {}) {
  return new Elysia({ name: 'rate-limit' })
    .derive(({ request, server }) => {
      const ip = server?.requestIP(request)?.address ?? 'unknown'
      return { ip }
    })
    .onRequest(async ({ request, server, set }) => {
      const ip = server?.requestIP(request)?.address ?? '127.0.0.1'

      const result = await rateLimit({ key: ip, limit, window })

      set.headers['x-ratelimit-limit'] = String(limit)
      set.headers['x-ratelimit-remaining'] = String(result.remaining)
      set.headers['x-ratelimit-reset'] = String(result.resetIn)

      if (result.exceeded) {
				throwError(
					{ statusCode: ERROR_STATUS.TOO_MANY_REQUESTS, message: ERROR_MESSAGE.TOO_MANY_REQUESTS },
					`Too many requests, please try again in ${result.resetIn}s`,
				)
			}
    })
}