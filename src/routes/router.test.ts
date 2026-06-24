import { afterEach, beforeEach, describe, expect, mock, test } from 'bun:test'
import { Elysia } from 'elysia'
import { errorHandler } from '@libs/error-handler'

const { default: jsonwebtoken } = await import('jsonwebtoken') as any

const redisStore = new Map<string, string>()
const calls = {
  getGoogleAuthUrl: 0,
  logout: [] as Array<{ accessToken: string; userId: string; sessionId: string }>,
  logoutAll: [] as Array<{ accessToken: string; userId: string }>,
  requestEmailChange: [] as Array<{ userId: string; newEmail: string }>,
}

function resetCalls() {
  calls.getGoogleAuthUrl = 0
  calls.logout.length = 0
  calls.logoutAll.length = 0
  calls.requestEmailChange.length = 0
}

mock.module('@config/env', () => ({
  env: {
    JWT_SECRET: 'test-secret',
  },
}))

mock.module('@libs/redis/redis', () => ({
  redis: {
    async get(key: string) {
      return redisStore.get(key) ?? null
    },
  },
  async deleteByPattern() {
    return
  },
  async getKeysTtl() {
    return []
  },
}))

const routerModule = await import('./index')
const authServiceModule = await import('../modules/auth/auth.service')
const usersServiceModule = await import('../modules/users/users.service')
const router = routerModule.router
const authService = authServiceModule.authService
const usersService = usersServiceModule.usersService
mock.restore()

const originalAuthService = {
  getGoogleAuthUrl: authService.getGoogleAuthUrl,
  logout: authService.logout,
  logoutAllSessions: authService.logoutAllSessions,
}

const originalUsersService = {
  requestEmailChange: usersService.requestEmailChange,
}

beforeEach(() => {
  redisStore.clear()
  resetCalls()

  authService.getGoogleAuthUrl = async () => {
    calls.getGoogleAuthUrl += 1
    return {
      state: 'state-123',
      codeVerifier: 'verifier-123',
      url: 'https://example.com/google',
    }
  }

  authService.logout = async (accessToken: string, userId: string, sessionId: string) => {
    calls.logout.push({ accessToken, userId, sessionId })
    return { ok: true } as any
  }

  authService.logoutAllSessions = async (accessToken: string, userId: string) => {
    calls.logoutAll.push({ accessToken, userId })
    return { message: 'Logged out all sessions' } as any
  }

  usersService.requestEmailChange = async (userId: string, newEmail: string) => {
    calls.requestEmailChange.push({ userId, newEmail })
    return { message: 'OTP sent' }
  }
})

afterEach(() => {
  authService.getGoogleAuthUrl = originalAuthService.getGoogleAuthUrl
  authService.logout = originalAuthService.logout
  authService.logoutAllSessions = originalAuthService.logoutAllSessions
  usersService.requestEmailChange = originalUsersService.requestEmailChange
})

function makeApp() {
  return new Elysia().use(errorHandler).use(router)
}

function makeToken(payload: object) {
  return jsonwebtoken.sign(payload, 'test-secret')
}

describe('router', () => {
  test('mounts public auth routes under /api', async () => {
    const app = makeApp()
    const res = await app.handle(new Request('http://localhost/api/auth/google'))

    expect(calls.getGoogleAuthUrl).toBe(1)
    expect(res.status).toBe(302)
    expect(res.headers.get('location')).toBe('https://example.com/google')
  })

  test('protects /api/auth/logout with auth middleware', async () => {
    const app = makeApp()

    const unauthorized = await app.handle(new Request('http://localhost/api/auth/logout', {
      method: 'POST',
    }))
    expect(unauthorized.status).toBe(401)

    const token = makeToken({
      sub: '42',
      email: 'alice@example.com',
      name: 'Alice',
      provider: 'google',
      sessionId: 'session-42',
      jti: 'logout-token',
    })

    const authorized = await app.handle(new Request('http://localhost/api/auth/logout', {
      method: 'POST',
      headers: { authorization: `Bearer ${token}` },
    }))

    expect(authorized.status).toBe(200)
    expect(await authorized.json()).toEqual({ ok: true })
    expect(calls.logout).toEqual([{ accessToken: token, userId: '42', sessionId: 'session-42' }])
  })

  test('protects mounted users routes under /api/users', async () => {
    const app = makeApp()

    const unauthorized = await app.handle(new Request('http://localhost/api/users/me/email/request-change', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ newEmail: 'next@example.com' }),
    }))
    expect(unauthorized.status).toBe(401)

    const token = makeToken({
      sub: '42',
      email: 'alice@example.com',
      name: 'Alice',
      provider: 'google',
      sessionId: 'session-42',
      jti: 'users-token',
    })

    const authorized = await app.handle(new Request('http://localhost/api/users/me/email/request-change', {
      method: 'POST',
      headers: {
        authorization: `Bearer ${token}`,
        'content-type': 'application/json',
      },
      body: JSON.stringify({ newEmail: 'next@example.com' }),
    }))

    expect(authorized.status).toBe(200)
    expect(await authorized.json()).toEqual({ message: 'OTP sent' })
    expect(calls.requestEmailChange).toEqual([{ userId: '42', newEmail: 'next@example.com' }])
  })

  test('supports logout-all for all current user sessions', async () => {
    const app = makeApp()
    const token = makeToken({
      sub: '42',
      email: 'alice@example.com',
      name: 'Alice',
      provider: 'google',
      sessionId: 'session-42',
      jti: 'logout-all-token',
    })

    const res = await app.handle(new Request('http://localhost/api/auth/logout-all', {
      method: 'POST',
      headers: { authorization: `Bearer ${token}` },
    }))

    expect(res.status).toBe(200)
    expect(await res.json()).toEqual({ message: 'Logged out all sessions' })
    expect(calls.logoutAll).toEqual([{ accessToken: token, userId: '42' }])
  })
})
