import { Elysia, t } from 'elysia'
import { jwt } from '@elysiajs/jwt'
import { cookie } from '@elysiajs/cookie'
import { authService } from './auth.service'
import { env } from '@config/env'
import { throwError } from '@libs/helper'
import { ERROR_STATUS, ERROR_MESSAGE } from 'src/constant'

export const authController = new Elysia({ prefix: '/auth', tags: ['Auth'] })
  .use(jwt({ name: 'jwt', secret: env.JWT_SECRET }))
  .use(cookie())

  .get('/google', async ({ cookie, redirect }) => {
    const { state, codeVerifier, url } = await authService.getGoogleAuthUrl()
    cookie.google_state.set({ 
      value: state, 
      httpOnly: true, 
      maxAge: 600,
      sameSite: 'lax',  // ← thêm
      path: '/',         // ← thêm
    })
    cookie.google_verifier.set({ 
      value: codeVerifier, 
      httpOnly: true, 
      maxAge: 600,
      sameSite: 'lax',  // ← thêm
      path: '/',         // ← thêm
    })
    return redirect(url)
  }, { detail: { summary: 'Login with Google' } })

  .get('/google/callback', async ({ query, cookie, jwt, request }) => {
    if (!query.code || !query.state) {
      return throwError(
        { statusCode: ERROR_STATUS.BAD_REQUEST, message: ERROR_MESSAGE.INVALID_STATE },
        'Missing code or state'
      )
    }

    if (query.state !== cookie.google_state.value) {
      return throwError(
        { statusCode: ERROR_STATUS.BAD_REQUEST, message: ERROR_MESSAGE.INVALID_STATE },
        'Invalid state'
      )
    }

    return authService.handleGoogleCallback(
      query.code,
      cookie.google_verifier.value as string,
      jwt.sign
    )
  }, {
    detail: { summary: 'Google callback' },
    query: t.Object({
      code: t.Optional(t.String()),
      state: t.Optional(t.String()),
      error: t.Optional(t.String()),
    })
  })

  .get('/github', async ({ cookie, redirect }) => {
    const { state, url } = await authService.getGithubAuthUrl()
    cookie.github_state.set({ 
      value: state, 
      httpOnly: true, 
      maxAge: 600,
      sameSite: 'lax',  // ← thêm
      path: '/',         // ← thêm
    })
    return redirect(url)
  }, { detail: { summary: 'Login with GitHub' } })

  .get('/github/callback', async ({ query, cookie, jwt }) => {
    if (!query.code || !query.state) {
      return throwError(
        { statusCode: ERROR_STATUS.BAD_REQUEST, message: ERROR_MESSAGE.INVALID_STATE },
        'Missing code or state'
      )
    }

    if (query.state !== cookie.github_state.value) {
      return throwError(
        { statusCode: ERROR_STATUS.BAD_REQUEST, message: ERROR_MESSAGE.INVALID_STATE },
        'Invalid state'
      )
    }

    return authService.handleGithubCallback(query.code, jwt.sign)
  }, {
    detail: { summary: 'GitHub callback' },
    query: t.Object({
      code: t.Optional(t.String()),
      state: t.Optional(t.String()),
      error: t.Optional(t.String()),
    })
  })

  .get('/me', async ({ jwt, headers }) => {
    const token = headers.authorization?.replace('Bearer ', '')
    if (!token) return throwError(
      { statusCode: ERROR_STATUS.UNAUTHORIZED, message: ERROR_MESSAGE.UNAUTHORIZED },
      'Unauthorized'
    )
    return authService.getMe(token, jwt.verify)
  }, {
    detail: { summary: 'Get current user' },
    headers: t.Object({ authorization: t.String() })
  })