import { google } from '@libs/oauth/google'
import { github } from '@libs/oauth/github'
import { generateState, generateCodeVerifier } from 'arctic'
import axios from 'axios'
import { deleteByPattern, getKeysTtl, redis } from '@libs/redis/redis'
import { CACHE_KEYS } from '@libs/redis/cache-keys'
import { throwError, normalizeEmail } from '@libs/helper'
import { ERROR_STATUS, ERROR_MESSAGE } from 'src/constant'
import { usersRepo } from '@graphql/users/users.repo'
import type {
  AccessTokenPayload,
  AuthResult,
  AuthUserPayload,
  GithubAuthUrl,
  GoogleAuthUrl,
  JwtSign,
  JwtVerify,
  OAuthUserProfile,
  RefreshTokenPayload,
  SessionInfo,
  TokenPair,
} from './auth.type'

const ACCESS_TOKEN_TTL = 15 * 60        // 15 phút (giây)
const REFRESH_TOKEN_TTL = 7 * 24 * 3600 // 7 ngày (giây)

function createId() {
  return crypto.randomUUID()
}

function makeExp(ttlSeconds: number) {
  return Math.floor(Date.now() / 1000) + ttlSeconds
}

async function signTokenPair(sign: JwtSign, payload: AuthUserPayload): Promise<TokenPair> {
  const base = { ...payload }
  const accessToken = await sign({
    ...base,
    jti: createId(),
    exp: makeExp(ACCESS_TOKEN_TTL),
  })
  const refreshToken = await sign({
    ...base,
    jti: createId(),
    exp: makeExp(REFRESH_TOKEN_TTL),
    type: 'refresh',
  })
  return { accessToken, refreshToken }
}

async function storeRefreshSession(userId: string, sessionId: string, refreshToken: string) {
  await redis.set(
    CACHE_KEYS.auth.refreshSession(userId, sessionId),
    refreshToken,
    'EX',
    REFRESH_TOKEN_TTL,
  )
}

export const authService = {
  async getGoogleAuthUrl(): Promise<GoogleAuthUrl> {
    const state = generateState()
    const codeVerifier = generateCodeVerifier()
    const url = google.createAuthorizationURL(state, codeVerifier, ['openid', 'email', 'profile'])
    return { state, codeVerifier, url: url.toString() }
  },

  async handleGoogleCallback(code: string, codeVerifier: string, sign: JwtSign): Promise<AuthResult> {
    const tokens = await google.validateAuthorizationCode(code, codeVerifier)

    const { data: userInfo } = await axios.get<OAuthUserProfile>('https://www.googleapis.com/oauth2/v3/userinfo', {
      headers: { Authorization: `Bearer ${tokens.accessToken()}` }
    })

    const email = normalizeEmail(userInfo.email)
    const existing = await usersRepo.findByEmail(email).catch(() => null)
    const dbUser = existing ?? await usersRepo.create({ email, name: userInfo.name })

    const payload: AuthUserPayload = {
      sub: String(dbUser.id),
      email: dbUser.email,
      name: dbUser.name,
      provider: 'google',
      sessionId: createId(),
    }
    const { accessToken, refreshToken } = await signTokenPair(sign, payload)

    await storeRefreshSession(String(dbUser.id), payload.sessionId, refreshToken)

    return { accessToken, refreshToken, user: dbUser }
  },

  async getGithubAuthUrl(): Promise<GithubAuthUrl> {
    const state = generateState()
    const url = github.createAuthorizationURL(state, ['user:email'])
    return { state, url: url.toString() }
  },

  async handleGithubCallback(code: string, sign: JwtSign): Promise<AuthResult> {
    const tokens = await github.validateAuthorizationCode(code)

    const { data: userInfo } = await axios.get<OAuthUserProfile>('https://api.github.com/user', {
      headers: { Authorization: `Bearer ${tokens.accessToken()}`, 'User-Agent': 'elysia-app' }
    })

    const email = normalizeEmail(userInfo.email)
    const existing = await usersRepo.findByEmail(email).catch(() => null)
    const dbUser = existing ?? await usersRepo.create({ email, name: userInfo.name })

    const payload: AuthUserPayload = {
      sub: String(dbUser.id),
      email: dbUser.email,
      name: dbUser.name,
      provider: 'github',
      sessionId: createId(),
    }
    const { accessToken, refreshToken } = await signTokenPair(sign, payload)

    await storeRefreshSession(String(dbUser.id), payload.sessionId, refreshToken)

    return { accessToken, refreshToken, user: dbUser }
  },

  async logout(accessToken: string, userId: string, sessionId: string) {
    await Promise.all([
      redis.set(CACHE_KEYS.auth.blacklist(accessToken), '1', 'EX', ACCESS_TOKEN_TTL),
      redis.del(CACHE_KEYS.auth.refreshSession(userId, sessionId)),
    ])
  },

  async logoutAllSessions(accessToken: string, userId: string) {
    await Promise.all([
      redis.set(CACHE_KEYS.auth.blacklist(accessToken), '1', 'EX', ACCESS_TOKEN_TTL),
      deleteByPattern(CACHE_KEYS.auth.refreshSessionPattern(userId)),
    ])

    return { message: 'Logged out all sessions' }
  },

  async refresh(refreshToken: string, verify: JwtVerify, sign: JwtSign): Promise<TokenPair> {
    const payload = await verify(refreshToken) as AccessTokenPayload | RefreshTokenPayload | null
    if (!payload || payload.type !== 'refresh' || !payload.sessionId) {
      return throwError(
        { statusCode: ERROR_STATUS.UNAUTHORIZED, message: ERROR_MESSAGE.TOKEN_INVALID },
        'Invalid refresh token'
      )
    }

    const stored = await redis.get(CACHE_KEYS.auth.refreshSession(payload.sub, payload.sessionId))
    if (stored && stored !== refreshToken) {
      // Refresh token đã bị rotate trước đó nhưng vẫn bị dùng lại -> nghi ngờ bị đánh cắp, thu hồi toàn bộ session của user
      await deleteByPattern(CACHE_KEYS.auth.refreshSessionPattern(payload.sub))
      return throwError(
        { statusCode: ERROR_STATUS.UNAUTHORIZED, message: ERROR_MESSAGE.TOKEN_INVALID },
        'Refresh token reuse detected, all sessions revoked'
      )
    }
    if (!stored) {
      return throwError(
        { statusCode: ERROR_STATUS.UNAUTHORIZED, message: ERROR_MESSAGE.TOKEN_INVALID },
        'Refresh token revoked'
      )
    }

    const newPayload: AuthUserPayload = {
      sub: payload.sub,
      email: payload.email,
      name: payload.name,
      provider: payload.provider,
      sessionId: payload.sessionId,
    }
    const { accessToken: newAccess, refreshToken: newRefresh } = await signTokenPair(sign, newPayload)

    await storeRefreshSession(payload.sub, payload.sessionId, newRefresh)

    return { accessToken: newAccess, refreshToken: newRefresh }
  },

  async getMe(token: string, verify: JwtVerify): Promise<AccessTokenPayload | RefreshTokenPayload> {
    const payload = await verify(token)
    if (!payload) return throwError(
      { statusCode: ERROR_STATUS.UNAUTHORIZED, message: ERROR_MESSAGE.TOKEN_INVALID },
      'Invalid token'
    )
    return payload
  },

  async listSessions(userId: string): Promise<SessionInfo[]> {
    const entries = await getKeysTtl(CACHE_KEYS.auth.refreshSessionPattern(userId))
    return entries
      .filter(({ ttl }) => ttl > 0)
      .map(({ key, ttl }) => ({
        sessionId: key.split(':').pop()!,
        expiresAt: new Date(Date.now() + ttl * 1000).toISOString(),
      }))
  },

  async revokeSession(
    userId: string,
    sessionId: string,
    currentSessionId: string,
    accessToken: string,
  ): Promise<void> {
    const ops: Promise<unknown>[] = [
      redis.del(CACHE_KEYS.auth.refreshSession(userId, sessionId)),
    ]
    if (sessionId === currentSessionId) {
      ops.push(redis.set(CACHE_KEYS.auth.blacklist(accessToken), '1', 'EX', ACCESS_TOKEN_TTL))
    }
    await Promise.all(ops)
  },
}
