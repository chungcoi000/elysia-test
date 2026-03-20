import { Elysia, t } from 'elysia'
import { jwt } from '@elysiajs/jwt'
import { cookie } from '@elysiajs/cookie'
import { google } from '@libs/oauth/google'
import { github } from '@libs/oauth/github'
import { generateState, generateCodeVerifier } from 'arctic'
import { env } from '@config/env'

export const authController = new Elysia({ prefix: '/auth', tags: ['Auth'] })
  .use(jwt({ name: 'jwt', secret: env.JWT_SECRET }))
  .use(cookie())

  // Google
  .get('/google', async ({ cookie, redirect }) => {
    const state = generateState()
    const codeVerifier = generateCodeVerifier()
    const url = google.createAuthorizationURL(state, codeVerifier, ['openid', 'email', 'profile'])

    cookie.google_state.set({ value: state, httpOnly: true, maxAge: 600 })
    cookie.google_verifier.set({ value: codeVerifier, httpOnly: true, maxAge: 600 })

    return redirect(url.toString())
  }, { detail: { summary: 'Login with Google' } })

  .get('/google/callback', async ({ query, cookie, jwt, set }) => {
    const { code, state } = query

    if (state !== cookie.google_state.value) {
      set.status = 400
      return { success: false, message: 'Invalid state' }
    }

    const tokens = await google.validateAuthorizationCode(code, cookie.google_verifier.value as string)
    const userInfo = await fetch('https://www.googleapis.com/oauth2/v3/userinfo', {
      headers: { Authorization: `Bearer ${tokens.accessToken()}` }
    }).then(r => r.json())

    const token = await jwt.sign({
      sub: userInfo.sub,
      email: userInfo.email,
      name: userInfo.name,
      provider: 'google',
    })

    return { success: true, token, user: userInfo }
  }, {
    detail: { summary: 'Google callback' },
      query: t.Object({
        code: t.String(),
        state: t.String(),
    })
  })

  // GitHub
  .get('/github', async ({ cookie, redirect }) => {
    const state = generateState()
    const url = github.createAuthorizationURL(state, ['user:email'])

    cookie.github_state.set({ value: state, httpOnly: true, maxAge: 600 })

    return redirect(url.toString())
  }, { detail: { summary: 'Login with GitHub' } })

  .get('/github/callback', async ({ query, cookie, jwt, set }) => {
    const { code, state } = query

    if (state !== cookie.github_state.value) {
      set.status = 400
      return { success: false, message: 'Invalid state' }
    }

    const tokens = await github.validateAuthorizationCode(code)
    const userInfo = await fetch('https://api.github.com/user', {
      headers: {
        Authorization: `Bearer ${tokens.accessToken()}`,
        'User-Agent': 'elysia-app'
      }
    }).then(r => r.json())

    const token = await jwt.sign({
      sub: String(userInfo.id),
      email: userInfo.email,
      name: userInfo.name,
      provider: 'github',
    })

    return { success: true, token, user: userInfo }
  }, {
    detail: { summary: 'GitHub callback' },
    query: t.Object({
        code: t.String(),
        state: t.String(),
    })
  })

  // Verify token
  .get('/me', async ({ jwt, headers, set }) => {
    const token = headers.authorization?.replace('Bearer ', '')
    if (!token) {
      set.status = 401
      return { success: false, message: 'Unauthorized' }
    }

    const payload = await jwt.verify(token)
    if (!payload) {
      set.status = 401
      return { success: false, message: 'Invalid token' }
    }

    return { success: true, user: payload }
  }, { detail: { summary: 'Get current user' } })