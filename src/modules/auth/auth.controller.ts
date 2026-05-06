import { Elysia, t } from 'elysia'
import { jwt } from '@elysiajs/jwt'
import { cookie } from '@elysiajs/cookie'
import { authService } from './auth.service'
import { env } from '@config/env'
import { throwError } from '@libs/helper'
import { ERROR_STATUS, ERROR_MESSAGE } from 'src/constant'

const oauthCallbackQuery = t.Object({
  code: t.Optional(t.String()),
  state: t.Optional(t.String()),
  error: t.Optional(t.String()),
})

async function loginGoogle({ cookie, redirect }: any) {
  const { state, codeVerifier, url } = await authService.getGoogleAuthUrl()
  cookie.google_state.set({ value: state, httpOnly: true, maxAge: 600, sameSite: 'lax', path: '/' })
  cookie.google_verifier.set({ value: codeVerifier, httpOnly: true, maxAge: 600, sameSite: 'lax', path: '/' })
  return redirect(url)
}

async function googleCallback({ query, cookie, jwt }: any) {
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
  return authService.handleGoogleCallback(query.code, cookie.google_verifier.value as string, jwt.sign)
}

async function loginGithub({ cookie, redirect }: any) {
  const { state, url } = await authService.getGithubAuthUrl()
  cookie.github_state.set({ value: state, httpOnly: true, maxAge: 600, sameSite: 'lax', path: '/' })
  return redirect(url)
}

async function githubCallback({ query, cookie, jwt }: any) {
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
  return authService.handleGithubCallback(query.code, jwt.sign)
}

async function getMe({ jwt, headers }: any) {
  const token = headers.authorization?.replace('Bearer ', '')
  if (!token) {
    return throwError(
      { statusCode: ERROR_STATUS.UNAUTHORIZED, message: ERROR_MESSAGE.UNAUTHORIZED },
      'Unauthorized'
    )
  }
  return authService.getMe(token, jwt.verify)
}

async function refresh({ body, jwt }: any) {
  return authService.refresh(body.refreshToken, jwt.verify, jwt.sign)
}

export const authController = new Elysia({ prefix: '/auth', tags: ['Auth'] })
  .use(jwt({ name: 'jwt', secret: env.JWT_SECRET }))
  .use(cookie())
  .get('/google',           loginGoogle,    { detail: { summary: 'Login with Google' } })
  .get('/google/callback',  googleCallback, { detail: { summary: 'Google callback' }, query: oauthCallbackQuery })
  .get('/github',           loginGithub,    { detail: { summary: 'Login with GitHub' } })
  .get('/github/callback',  githubCallback, { detail: { summary: 'GitHub callback' }, query: oauthCallbackQuery })
  .get('/me',               getMe,          { detail: { summary: 'Get current user' }, headers: t.Object({ authorization: t.String() }) })
  .post('/refresh',         refresh,        { detail: { summary: 'Refresh access token' }, body: t.Object({ refreshToken: t.String() }) })
