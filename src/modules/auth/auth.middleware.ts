import { Elysia } from 'elysia'
import { jwt } from '@elysiajs/jwt'
import { env } from '@config/env'
import { ERROR_STATUS, ERROR_MESSAGE } from 'src/constant'
import { throwError } from '@libs/helper'

export const authMiddleware = new Elysia({ name: 'auth-middleware' })
  .use(jwt({ name: 'jwt', secret: env.JWT_SECRET }))
  .onBeforeHandle({ as: 'scoped' }, async ({ jwt, headers }: any) => {
    const token = headers.authorization?.replace('Bearer ', '')
    if (!token) return throwError(
      { statusCode: ERROR_STATUS.UNAUTHORIZED, message: ERROR_MESSAGE.UNAUTHORIZED },
      'Unauthorized'
    )

    const payload = await jwt.verify(token)
    if (!payload) return throwError(
      { statusCode: ERROR_STATUS.UNAUTHORIZED, message: ERROR_MESSAGE.UNAUTHORIZED },
      'Invalid token'
    )
  })