import { Elysia, t } from 'elysia'
import { jwt } from '@elysiajs/jwt'
import { cookie } from '@elysiajs/cookie'
import { authService } from './auth.service'
import { env } from '@config/env'
import { authMiddleware } from './auth.middleware'
import { throwError } from '@libs/helper'
import { ERROR_STATUS, ERROR_MESSAGE } from 'src/constant'
import type { JwtSign, JwtVerify } from './auth.type'

const oauthCallbackQuery = t.Object({
  code: t.Optional(t.String()),
  state: t.Optional(t.String()),
  error: t.Optional(t.String()),
})

const authUserSchema = t.Object({
  sub: t.String(),
  email: t.String({ format: 'email' }),
  name: t.String(),
  provider: t.Union([t.Literal('google'), t.Literal('github')]),
  sessionId: t.String(),
  jti: t.String(),
  exp: t.Optional(t.Number()),
  type: t.Optional(t.Literal('refresh')),
})

const tokenPairSchema = t.Object({
  accessToken: t.String(),
  refreshToken: t.String(),
})

const messageSchema = t.Object({
  message: t.String(),
})

const sessionInfoSchema = t.Object({
  sessionId: t.String(),
  expiresAt: t.String(),
})

const authResultSchema = t.Object({
  accessToken: t.String(),
  refreshToken: t.String(),
  user: t.Object({
    id: t.Number(),
    email: t.String({ format: 'email' }),
    name: t.String(),
    createdAt: t.String(),
    updatedAt: t.Optional(t.Nullable(t.String())),
    deletedAt: t.Optional(t.Nullable(t.String())),
  }),
})

const publicAuthController = new Elysia({ prefix: '/auth', tags: ['Auth'] })
  .use(jwt({ name: 'jwt', secret: env.JWT_SECRET }))
  .use(cookie())
  .get('/google', async ({ cookie, redirect }) => {
    const { state, codeVerifier, url } = await authService.getGoogleAuthUrl()
    cookie.google_state.set({ value: state, httpOnly: true, maxAge: 600, sameSite: 'lax', path: '/' })
    cookie.google_verifier.set({ value: codeVerifier, httpOnly: true, maxAge: 600, sameSite: 'lax', path: '/' })
    return redirect(url)
  }, { detail: { summary: 'Login with Google' } })
  .get('/google/callback', async ({ query, cookie, jwt }) => {
    if (query.error) {
      return throwError(
        { statusCode: ERROR_STATUS.BAD_REQUEST, message: query.error },
        `Google OAuth error: ${query.error}`
      )
    }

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
      jwt.sign as JwtSign,
    )
  }, {
    detail: { summary: 'Google callback' },
    query: oauthCallbackQuery,
    response: { 200: authResultSchema },
  })
  .get('/github', async ({ cookie, redirect }) => {
    const { state, url } = await authService.getGithubAuthUrl()
    cookie.github_state.set({ value: state, httpOnly: true, maxAge: 600, sameSite: 'lax', path: '/' })
    return redirect(url)
  }, { detail: { summary: 'Login with GitHub' } })
  .get('/github/callback', async ({ query, cookie, jwt }) => {
    if (query.error) {
      return throwError(
        { statusCode: ERROR_STATUS.BAD_REQUEST, message: query.error },
        `GitHub OAuth error: ${query.error}`
      )
    }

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

    return authService.handleGithubCallback(query.code, jwt.sign as JwtSign)
  }, {
    detail: { summary: 'GitHub callback' },
    query: oauthCallbackQuery,
    response: { 200: authResultSchema },
  })
  .post('/refresh', ({ body, jwt }) =>
    authService.refresh(body.refreshToken, jwt.verify as JwtVerify, jwt.sign as JwtSign), {
    detail: { summary: 'Refresh access token' },
    body: t.Object({ refreshToken: t.String() }),
    response: { 200: tokenPairSchema },
  })

const protectedAuthController = new Elysia({ prefix: '/auth', tags: ['Auth'] })
  .use(authMiddleware)
  .get('/me', ({ user }) => user, {
    detail: { summary: 'Get current user' },
    response: { 200: authUserSchema },
  })
  .post('/logout', ({ user, accessToken }) =>
    authService.logout(accessToken, user.sub, user.sessionId), {
    detail: { summary: 'Logout current session' },
  })
  .post('/logout-all', ({ user, accessToken }) =>
    authService.logoutAllSessions(accessToken, user.sub), {
    detail: { summary: 'Logout all sessions' },
    response: { 200: messageSchema },
  })
  .get('/sessions', ({ user }) =>
    authService.listSessions(user.sub), {
    detail: { summary: 'List all active sessions' },
    response: { 200: t.Array(sessionInfoSchema) },
  })
  .delete('/sessions/:sessionId', ({ user, accessToken, params }) =>
    authService.revokeSession(user.sub, params.sessionId, user.sessionId, accessToken), {
    detail: { summary: 'Revoke a specific session' },
    params: t.Object({ sessionId: t.String() }),
  })

export const authController = new Elysia()
  .use(publicAuthController)
  .use(protectedAuthController)
