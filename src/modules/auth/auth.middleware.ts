import { Elysia } from 'elysia'
import { jwt } from '@elysiajs/jwt'
import { env } from '@config/env'
import { ERROR_STATUS, ERROR_MESSAGE } from 'src/constant'
import { throwError } from '@libs/helper'
import { redis } from '@libs/redis/redis'
import { CACHE_KEYS } from '@libs/redis/cache-keys'

export const authMiddleware = new Elysia({ name: 'auth-middleware' })
  .use(jwt({ name: 'jwt', secret: env.JWT_SECRET }))
  .derive({ as: 'scoped' }, async ({ jwt, headers }: any) => {
    const token = headers.authorization?.replace('Bearer ', '')
    if (!token) return throwError(
      { statusCode: ERROR_STATUS.UNAUTHORIZED, message: ERROR_MESSAGE.UNAUTHORIZED },
      'Unauthorized'
    )

    const blacklisted = await redis.get(CACHE_KEYS.auth.blacklist(token))
    if (blacklisted) return throwError(
      { statusCode: ERROR_STATUS.UNAUTHORIZED, message: ERROR_MESSAGE.TOKEN_INVALID },
      'Token has been revoked'
    )

    const payload = await jwt.verify(token)
    if (!payload || !payload.sessionId) return throwError(
      { statusCode: ERROR_STATUS.UNAUTHORIZED, message: ERROR_MESSAGE.TOKEN_INVALID },
      'Invalid token'
    )

    return { user: payload, accessToken: token }
  })
