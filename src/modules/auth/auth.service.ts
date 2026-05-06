import { google } from '@libs/oauth/google'
import { github } from '@libs/oauth/github'
import { generateState, generateCodeVerifier } from 'arctic'
import axios from 'axios'
import { redis } from '@libs/redis/redis'
import { CACHE_KEYS } from '@libs/redis/cache-keys'
import { throwError } from '@libs/helper'
import { ERROR_STATUS, ERROR_MESSAGE } from 'src/constant'

const ACCESS_TOKEN_TTL = 15 * 60        // 15 phút (giây)
const REFRESH_TOKEN_TTL = 7 * 24 * 3600 // 7 ngày (giây)

function makeExp(ttlSeconds: number) {
  return Math.floor(Date.now() / 1000) + ttlSeconds
}

async function signTokenPair(sign: Function, payload: object) {
  const base = { ...payload }
  const accessToken = await sign({ ...base, exp: makeExp(ACCESS_TOKEN_TTL) })
  const refreshToken = await sign({ ...base, exp: makeExp(REFRESH_TOKEN_TTL), type: 'refresh' })
  return { accessToken, refreshToken }
}

export const authService = {
  async getGoogleAuthUrl() {
    const state = generateState()
    const codeVerifier = generateCodeVerifier()
    const url = google.createAuthorizationURL(state, codeVerifier, ['openid', 'email', 'profile'])
    return { state, codeVerifier, url: url.toString() }
  },

  async handleGoogleCallback(code: string, codeVerifier: string, sign: Function) {
    const tokens = await google.validateAuthorizationCode(code, codeVerifier)

    const { data: userInfo } = await axios.get('https://www.googleapis.com/oauth2/v3/userinfo', {
      headers: { Authorization: `Bearer ${tokens.accessToken()}` }
    })

    const payload = { sub: userInfo.sub, email: userInfo.email, name: userInfo.name, provider: 'google' }
    const { accessToken, refreshToken } = await signTokenPair(sign, payload)

    await redis.set(CACHE_KEYS.auth.refresh(userInfo.sub), refreshToken, 'EX', REFRESH_TOKEN_TTL)

    return { accessToken, refreshToken, user: userInfo }
  },

  async getGithubAuthUrl() {
    const state = generateState()
    const url = github.createAuthorizationURL(state, ['user:email'])
    return { state, url: url.toString() }
  },

  async handleGithubCallback(code: string, sign: Function) {
    const tokens = await github.validateAuthorizationCode(code)

    const { data: userInfo } = await axios.get('https://api.github.com/user', {
      headers: { Authorization: `Bearer ${tokens.accessToken()}`, 'User-Agent': 'elysia-app' }
    })

    const payload = { sub: String(userInfo.id), email: userInfo.email, name: userInfo.name, provider: 'github' }
    const { accessToken, refreshToken } = await signTokenPair(sign, payload)

    await redis.set(CACHE_KEYS.auth.refresh(String(userInfo.id)), refreshToken, 'EX', REFRESH_TOKEN_TTL)

    return { accessToken, refreshToken, user: userInfo }
  },

  async logout(accessToken: string, userId: string) {
    await Promise.all([
      redis.set(CACHE_KEYS.auth.blacklist(accessToken), '1', 'EX', ACCESS_TOKEN_TTL),
      redis.del(CACHE_KEYS.auth.refresh(userId)),
    ])
  },

  async refresh(refreshToken: string, verify: Function, sign: Function) {
    const payload = await verify(refreshToken)
    if (!payload || payload.type !== 'refresh') {
      return throwError(
        { statusCode: ERROR_STATUS.UNAUTHORIZED, message: ERROR_MESSAGE.TOKEN_INVALID },
        'Invalid refresh token'
      )
    }

    const stored = await redis.get(CACHE_KEYS.auth.refresh(payload.sub))
    if (stored !== refreshToken) {
      return throwError(
        { statusCode: ERROR_STATUS.UNAUTHORIZED, message: ERROR_MESSAGE.TOKEN_INVALID },
        'Refresh token revoked'
      )
    }

    const newPayload = { sub: payload.sub, email: payload.email, name: payload.name, provider: payload.provider }
    const { accessToken: newAccess, refreshToken: newRefresh } = await signTokenPair(sign, newPayload)

    await redis.set(CACHE_KEYS.auth.refresh(payload.sub), newRefresh, 'EX', REFRESH_TOKEN_TTL)

    return { accessToken: newAccess, refreshToken: newRefresh }
  },

  async getMe(token: string, verify: Function) {
    const payload = await verify(token)
    if (!payload) return throwError(
      { statusCode: ERROR_STATUS.UNAUTHORIZED, message: ERROR_MESSAGE.TOKEN_INVALID },
      'Invalid token'
    )
    return payload
  },
}
