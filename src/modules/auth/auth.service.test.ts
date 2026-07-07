import { afterEach, beforeEach, describe, expect, mock, test } from 'bun:test'
import { CACHE_KEYS } from '@libs/redis/cache-keys'
import type { AccessTokenPayload, RefreshTokenPayload } from './auth.type'
import type { User } from '@modules/users/users.type'

const redisStore = new Map<string, string>()
const redisTtlStore = new Map<string, number>()

const calls = {
  redisGet: [] as string[],
  redisSet: [] as Array<unknown[]>,
  deleteByPattern: [] as string[],
  sign: [] as any[],
  verify: [] as string[],
  findByEmail: [] as string[],
  create: [] as Array<{ email: string; name: string }>,
  googleAuthUrl: [] as Array<{ state: string; codeVerifier: string; scopes: string[] }>,
  githubAuthUrl: [] as Array<{ state: string; scopes: string[] }>,
  googleValidate: [] as Array<{ code: string; codeVerifier: string }>,
  githubValidate: [] as string[],
  axiosGet: [] as Array<{ url: string; headers: Record<string, string> }>,
}

const state = {
  signResponses: [] as string[],
  findByEmailResult: null as User | null,
  createResult: {
    id: 1,
    email: 'user@example.com',
    name: 'Mock User',
    createdAt: '2024-01-01T00:00:00.000Z',
  } as User,
  axiosProfile: {
    email: 'user@example.com',
    name: 'Mock User',
  },
}

function resetCalls() {
  for (const key of Object.keys(calls) as Array<keyof typeof calls>) {
    calls[key].length = 0
  }
}

function resetState() {
  state.signResponses = []
  state.findByEmailResult = null
  state.createResult = {
    id: 1,
    email: 'user@example.com',
    name: 'Mock User',
    createdAt: '2024-01-01T00:00:00.000Z',
  }
  state.axiosProfile = {
    email: 'user@example.com',
    name: 'Mock User',
  }
}

const redis = {
  async get(key: string) {
    calls.redisGet.push(key)
    return redisStore.get(key) ?? null
  },
  async set(...args: unknown[]) {
    calls.redisSet.push(args)
    const [key, value] = args as [string, string]
    redisStore.set(key, value)
    return 'OK'
  },
  async del(key: string | string[]) {
    if (Array.isArray(key)) {
      for (const item of key) redisStore.delete(item)
      return key.length
    }
    redisStore.delete(key)
    return 1
  },
}

async function deleteByPattern(pattern: string) {
  calls.deleteByPattern.push(pattern)
  const prefix = pattern.replace('*', '')
  for (const key of [...redisStore.keys()]) {
    if (key.startsWith(prefix)) redisStore.delete(key)
  }
}

async function getKeysTtl(pattern: string) {
  const prefix = pattern.replace('*', '')
  return [...redisStore.keys()]
    .filter(k => k.startsWith(prefix))
    .map(key => ({ key, ttl: redisTtlStore.get(key) ?? 600 }))
}

mock.module('@libs/redis/redis', () => ({ redis, deleteByPattern, getKeysTtl }))
mock.module('@graphql/users/users.repo', () => ({
  usersRepo: {
    async findByEmail(email: string) {
      calls.findByEmail.push(email)
      return state.findByEmailResult
    },
    async create(input: { email: string; name: string }) {
      calls.create.push(input)
      return state.createResult
    },
  },
}))

beforeEach(() => {
  redisStore.clear()
  redisTtlStore.clear()
  resetCalls()
  resetState()
})

const { authService } = await import('./auth.service')
const googleModule = await import('@libs/oauth/google')
const githubModule = await import('@libs/oauth/github')
const axiosModule = await import('axios')
mock.restore()

const originalGoogle = {
  createAuthorizationURL: googleModule.google.createAuthorizationURL,
  validateAuthorizationCode: googleModule.google.validateAuthorizationCode,
}

const originalGithub = {
  createAuthorizationURL: githubModule.github.createAuthorizationURL,
  validateAuthorizationCode: githubModule.github.validateAuthorizationCode,
}

const originalAxiosGet = axiosModule.default.get

beforeEach(() => {
  googleModule.google.createAuthorizationURL = ((state: string, codeVerifier: string, scopes: string[]) => {
    calls.googleAuthUrl.push({ state, codeVerifier, scopes })
    return new URL(`https://example.com/google?state=${state}&verifier=${codeVerifier}`)
  }) as typeof googleModule.google.createAuthorizationURL

  googleModule.google.validateAuthorizationCode = (async (code: string, codeVerifier: string) => {
    calls.googleValidate.push({ code, codeVerifier })
    return { accessToken: () => 'google-token' } as any
  }) as typeof googleModule.google.validateAuthorizationCode

  githubModule.github.createAuthorizationURL = ((state: string, scopes: string[]) => {
    calls.githubAuthUrl.push({ state, scopes })
    return new URL(`https://example.com/github?state=${state}`)
  }) as typeof githubModule.github.createAuthorizationURL

  githubModule.github.validateAuthorizationCode = (async (code: string) => {
    calls.githubValidate.push(code)
    return { accessToken: () => 'github-token' } as any
  }) as typeof githubModule.github.validateAuthorizationCode

  axiosModule.default.get = (async (url: string, config: { headers: Record<string, string> }) => {
    calls.axiosGet.push({ url, headers: config.headers })
    return { data: state.axiosProfile } as any
  }) as typeof axiosModule.default.get
})

afterEach(() => {
  googleModule.google.createAuthorizationURL = originalGoogle.createAuthorizationURL
  googleModule.google.validateAuthorizationCode = originalGoogle.validateAuthorizationCode
  githubModule.github.createAuthorizationURL = originalGithub.createAuthorizationURL
  githubModule.github.validateAuthorizationCode = originalGithub.validateAuthorizationCode
  axiosModule.default.get = originalAxiosGet
})

describe('authService', () => {
  test('getGoogleAuthUrl returns state, verifier, and provider URL', async () => {
    const result = await authService.getGoogleAuthUrl()

    expect(result.url).toBe(`https://example.com/google?state=${result.state}&verifier=${result.codeVerifier}`)
    expect(typeof result.state).toBe('string')
    expect(typeof result.codeVerifier).toBe('string')
    expect(calls.googleAuthUrl).toEqual([
      {
        state: result.state,
        codeVerifier: result.codeVerifier,
        scopes: ['openid', 'email', 'profile'],
      },
    ])
  })

  test('getGithubAuthUrl returns state and provider URL', async () => {
    const result = await authService.getGithubAuthUrl()

    expect(result).toEqual({
      state: result.state,
      url: `https://example.com/github?state=${result.state}`,
    })
    expect(calls.githubAuthUrl).toEqual([
      {
        state: result.state,
        scopes: ['user:email'],
      },
    ])
  })

  test('handleGoogleCallback creates missing user, normalizes email, signs tokens, and stores refresh token', async () => {
    state.axiosProfile = {
      email: '  USER@Example.com ',
      name: 'Google User',
    }
    state.createResult = {
      id: 11,
      email: 'user@example.com',
      name: 'Google User',
      createdAt: '2024-01-01T00:00:00.000Z',
    }
    state.signResponses = ['access-google', 'refresh-google']
    const sign = async (payload: any) => {
      calls.sign.push(payload)
      return state.signResponses.shift() ?? 'signed-token'
    }

    const result = await authService.handleGoogleCallback('code-123', 'verifier-123', sign)

    expect(calls.googleValidate).toEqual([{ code: 'code-123', codeVerifier: 'verifier-123' }])
    expect(calls.axiosGet).toEqual([
      {
        url: 'https://www.googleapis.com/oauth2/v3/userinfo',
        headers: { Authorization: 'Bearer google-token' },
      },
    ])
    expect(calls.findByEmail).toEqual(['user@example.com'])
    expect(calls.create).toEqual([{ email: 'user@example.com', name: 'Google User' }])
    expect(result).toEqual({
      accessToken: 'access-google',
      refreshToken: 'refresh-google',
      user: state.createResult,
    })
    const refreshPayload = calls.sign[1]
    expect(refreshPayload.sessionId).toBeDefined()
    expect(redisStore.get(CACHE_KEYS.auth.refreshSession('11', refreshPayload.sessionId))).toBe('refresh-google')
  })

  test('handleGithubCallback reuses existing user and does not create a duplicate', async () => {
    state.findByEmailResult = {
      id: 7,
      email: 'existing@example.com',
      name: 'Existing User',
      createdAt: '2024-01-01T00:00:00.000Z',
    }
    state.axiosProfile = {
      email: 'Existing@Example.com',
      name: 'Ignored Name',
    }
    state.signResponses = ['access-github', 'refresh-github']
    const sign = async (payload: any) => {
      calls.sign.push(payload)
      return state.signResponses.shift() ?? 'signed-token'
    }

    const result = await authService.handleGithubCallback('code-999', sign)

    expect(calls.githubValidate).toEqual(['code-999'])
    expect(calls.axiosGet).toEqual([
      {
        url: 'https://api.github.com/user',
        headers: {
          Authorization: 'Bearer github-token',
          'User-Agent': 'elysia-app',
        },
      },
    ])
    expect(calls.findByEmail).toEqual(['existing@example.com'])
    expect(calls.create).toHaveLength(0)
    expect(result).toEqual({
      accessToken: 'access-github',
      refreshToken: 'refresh-github',
      user: state.findByEmailResult,
    })
    const refreshPayload = calls.sign[1]
    expect(refreshPayload.sessionId).toBeDefined()
    expect(redisStore.get(CACHE_KEYS.auth.refreshSession('7', refreshPayload.sessionId))).toBe('refresh-github')
  })

  test('refresh rotates tokens and stores the new refresh token', async () => {
    const refreshToken = 'refresh-old'
    const verify = async (token: string) => {
      calls.verify.push(token)
      const payload: RefreshTokenPayload = {
        sub: '42',
        email: 'alice@example.com',
        name: 'Alice',
        provider: 'google',
        sessionId: 'session-42',
        jti: 'refresh-jti',
        type: 'refresh',
      }
      return payload
    }
    const sign = async (payload: any) => {
      calls.sign.push(payload)
      return state.signResponses.shift() ?? 'signed-token'
    }

    state.signResponses = ['access-new', 'refresh-new']
    redisStore.set(CACHE_KEYS.auth.refreshSession('42', 'session-42'), refreshToken)

    const result = await authService.refresh(refreshToken, verify, sign)

    expect(result).toEqual({
      accessToken: 'access-new',
      refreshToken: 'refresh-new',
    })
    expect(calls.verify).toEqual([refreshToken])
    expect(calls.sign).toHaveLength(2)
    expect(calls.sign[0]).toMatchObject({ sessionId: 'session-42' })
    expect(calls.sign[1]).toMatchObject({ type: 'refresh' })
    expect(redisStore.get(CACHE_KEYS.auth.refreshSession('42', 'session-42'))).toBe('refresh-new')
  })

  test('refresh rejects when the session was already logged out', async () => {
    const verify = async () => {
      const payload: RefreshTokenPayload = {
        sub: '42',
        email: 'alice@example.com',
        name: 'Alice',
        provider: 'google',
        sessionId: 'session-42',
        jti: 'refresh-jti',
        type: 'refresh',
      }
      return payload
    }

    await expect(authService.refresh('refresh-old', verify, async () => 'unused')).rejects.toThrow(
      'Refresh token revoked',
    )
  })

  test('refresh detects reuse of an already-rotated refresh token and revokes every session', async () => {
    const verify = async () => {
      const payload: RefreshTokenPayload = {
        sub: '42',
        email: 'alice@example.com',
        name: 'Alice',
        provider: 'google',
        sessionId: 'session-42',
        jti: 'refresh-jti',
        type: 'refresh',
      }
      return payload
    }

    redisStore.set(CACHE_KEYS.auth.refreshSession('42', 'session-42'), 'other-refresh-token')
    redisStore.set(CACHE_KEYS.auth.refreshSession('42', 'session-other'), 'refresh-other')

    await expect(authService.refresh('refresh-old', verify, async () => 'unused')).rejects.toThrow(
      'Refresh token reuse detected, all sessions revoked',
    )
    expect(calls.deleteByPattern).toEqual([CACHE_KEYS.auth.refreshSessionPattern('42')])
    expect(redisStore.has(CACHE_KEYS.auth.refreshSession('42', 'session-42'))).toBe(false)
    expect(redisStore.has(CACHE_KEYS.auth.refreshSession('42', 'session-other'))).toBe(false)
  })

  test('refresh rejects payloads that are not refresh tokens', async () => {
    const verify = async () => {
      const payload: AccessTokenPayload = {
        sub: '42',
        email: 'alice@example.com',
        name: 'Alice',
        provider: 'google',
        sessionId: 'session-42',
        jti: 'access-jti',
      }
      return payload
    }

    await expect(authService.refresh('access-token', verify, async () => 'unused')).rejects.toThrow(
      'Invalid refresh token',
    )
  })

  test('logout blacklists access token and removes active refresh token', async () => {
    redisStore.set(CACHE_KEYS.auth.refreshSession('42', 'session-42'), 'refresh-token')

    await authService.logout('access-token', '42', 'session-42')

    expect(redisStore.get(CACHE_KEYS.auth.blacklist('access-token'))).toBe('1')
    expect(redisStore.has(CACHE_KEYS.auth.refreshSession('42', 'session-42'))).toBe(false)
  })

  test('logoutAllSessions blacklists access token and removes every refresh session for user', async () => {
    redisStore.set(CACHE_KEYS.auth.refreshSession('42', 'session-a'), 'refresh-a')
    redisStore.set(CACHE_KEYS.auth.refreshSession('42', 'session-b'), 'refresh-b')
    redisStore.set(CACHE_KEYS.auth.refreshSession('99', 'session-c'), 'refresh-c')

    const result = await authService.logoutAllSessions('access-token', '42')

    expect(result).toEqual({ message: 'Logged out all sessions' })
    expect(redisStore.get(CACHE_KEYS.auth.blacklist('access-token'))).toBe('1')
    expect(calls.deleteByPattern).toEqual([CACHE_KEYS.auth.refreshSessionPattern('42')])
    expect(redisStore.has(CACHE_KEYS.auth.refreshSession('42', 'session-a'))).toBe(false)
    expect(redisStore.has(CACHE_KEYS.auth.refreshSession('42', 'session-b'))).toBe(false)
    expect(redisStore.has(CACHE_KEYS.auth.refreshSession('99', 'session-c'))).toBe(true)
  })

  test('getMe returns payload for valid token and throws for invalid token', async () => {
    const validPayload: AccessTokenPayload = {
      sub: '42',
      email: 'alice@example.com',
      name: 'Alice',
      provider: 'google',
      sessionId: 'session-42',
      jti: 'access-jti',
    }

    await expect(authService.getMe('token-valid', async () => validPayload)).resolves.toEqual(validPayload)
    await expect(authService.getMe('token-invalid', async () => null)).rejects.toThrow('Invalid token')
  })

  test('listSessions returns all active sessions with expiresAt', async () => {
    redisStore.set(CACHE_KEYS.auth.refreshSession('42', 'session-a'), 'refresh-a')
    redisStore.set(CACHE_KEYS.auth.refreshSession('42', 'session-b'), 'refresh-b')
    redisTtlStore.set(CACHE_KEYS.auth.refreshSession('42', 'session-a'), 300)
    redisTtlStore.set(CACHE_KEYS.auth.refreshSession('42', 'session-b'), 600)

    const result = await authService.listSessions('42')

    expect(result).toHaveLength(2)
    const sessionIds = result.map(s => s.sessionId).sort()
    expect(sessionIds).toEqual(['session-a', 'session-b'])
    for (const s of result) {
      expect(typeof s.expiresAt).toBe('string')
      expect(new Date(s.expiresAt).getTime()).toBeGreaterThan(Date.now())
    }
  })

  test('listSessions excludes sessions with expired TTL', async () => {
    redisStore.set(CACHE_KEYS.auth.refreshSession('42', 'session-alive'), 'refresh-alive')
    redisStore.set(CACHE_KEYS.auth.refreshSession('42', 'session-dead'), 'refresh-dead')
    redisTtlStore.set(CACHE_KEYS.auth.refreshSession('42', 'session-alive'), 300)
    redisTtlStore.set(CACHE_KEYS.auth.refreshSession('42', 'session-dead'), -1)

    const result = await authService.listSessions('42')

    expect(result).toHaveLength(1)
    expect(result[0].sessionId).toBe('session-alive')
  })

  test('listSessions returns empty array when user has no sessions', async () => {
    const result = await authService.listSessions('42')
    expect(result).toEqual([])
  })

  test('revokeSession removes the target session without blacklisting when it is not the current session', async () => {
    redisStore.set(CACHE_KEYS.auth.refreshSession('42', 'session-other'), 'refresh-other')
    redisStore.set(CACHE_KEYS.auth.refreshSession('42', 'session-current'), 'refresh-current')

    await authService.revokeSession('42', 'session-other', 'session-current', 'access-token')

    expect(redisStore.has(CACHE_KEYS.auth.refreshSession('42', 'session-other'))).toBe(false)
    expect(redisStore.has(CACHE_KEYS.auth.refreshSession('42', 'session-current'))).toBe(true)
    expect(redisStore.has(CACHE_KEYS.auth.blacklist('access-token'))).toBe(false)
  })

  test('revokeSession removes current session and blacklists access token when sessionId matches', async () => {
    redisStore.set(CACHE_KEYS.auth.refreshSession('42', 'session-current'), 'refresh-current')

    await authService.revokeSession('42', 'session-current', 'session-current', 'access-token')

    expect(redisStore.has(CACHE_KEYS.auth.refreshSession('42', 'session-current'))).toBe(false)
    expect(redisStore.get(CACHE_KEYS.auth.blacklist('access-token'))).toBe('1')
  })
})
