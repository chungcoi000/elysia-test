import { beforeEach, describe, expect, mock, test } from 'bun:test'
import { Elysia } from 'elysia'
import { jwt } from '@elysiajs/jwt'
import { errorHandler } from '@libs/error-handler'

const { default: jsonwebtoken } = await import('jsonwebtoken') as any

const redisStore = new Map<string, string>()
const calls = {
  redisGet: [] as string[],
}

function resetCalls() {
  calls.redisGet.length = 0
}

const redis = {
  async get(key: string) {
    calls.redisGet.push(key)
    return redisStore.get(key) ?? null
  },
}

mock.module('@config/env', () => ({
  env: {
    JWT_SECRET: 'test-secret',
  },
}))

mock.module('@libs/redis/redis', () => ({ redis }))

const { authMiddleware } = await import('./auth.middleware')
mock.restore()

beforeEach(() => {
  redisStore.clear()
  resetCalls()
})

function makeApp() {
  return new Elysia()
    .use(errorHandler)
    .use(jwt({ name: 'jwt', secret: 'test-secret' }))
    .use(authMiddleware)
    .get('/protected', ({ user, accessToken }: any) => ({
      user,
      accessToken,
    }))
}

function makeToken(payload: object) {
  return jsonwebtoken.sign(payload, 'test-secret')
}

describe('authMiddleware', () => {
  test('rejects requests without bearer token', async () => {
    const app = makeApp()
    const res = await app.handle(new Request('http://localhost/protected'))

    expect(res.status).toBe(401)
    expect(await res.json()).toEqual({
      success: false,
      message: 'Unauthorized',
    })
  })

  test('rejects blacklisted tokens', async () => {
    const token = makeToken({
      sub: '42',
      email: 'alice@example.com',
      name: 'Alice',
      provider: 'google',
      sessionId: 'session-42',
      jti: 'blacklisted-jti',
    })
    redisStore.set(`auth:blacklist:${token}`, '1')

    const app = makeApp()
    const res = await app.handle(new Request('http://localhost/protected', {
      headers: { authorization: `Bearer ${token}` },
    }))

    expect(res.status).toBe(401)
    expect(await res.json()).toEqual({
      success: false,
      message: 'Token has been revoked',
    })
  })

  test('rejects invalid tokens', async () => {
    const app = makeApp()
    const res = await app.handle(new Request('http://localhost/protected', {
      headers: { authorization: 'Bearer not-a-valid-token' },
    }))

    expect(res.status).toBe(401)
    expect(await res.json()).toEqual({
      success: false,
      message: 'Invalid token',
    })
  })

  test('derives user payload and access token for valid tokens', async () => {
    const token = makeToken({
      sub: '42',
      email: 'alice@example.com',
      name: 'Alice',
      provider: 'google',
      sessionId: 'session-42',
      jti: 'unique-valid-token',
    })

    const app = makeApp()
    const res = await app.handle(new Request('http://localhost/protected', {
      headers: { authorization: `Bearer ${token}` },
    }))

    expect(res.status).toBe(200)
    expect(await res.json()).toMatchObject({
      user: {
        sub: '42',
        email: 'alice@example.com',
        name: 'Alice',
        provider: 'google',
        sessionId: 'session-42',
        jti: 'unique-valid-token',
      },
      accessToken: token,
    })
  })
})
