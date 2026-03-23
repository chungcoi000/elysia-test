import { google } from '@libs/oauth/google'
import { github } from '@libs/oauth/github'
import { generateState, generateCodeVerifier } from 'arctic'
import axios from 'axios'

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

    const token = await sign({
      sub: userInfo.sub,
      email: userInfo.email,
      name: userInfo.name,
      provider: 'google',
    })

    return { token, user: userInfo }
  },

  async getGithubAuthUrl() {
    const state = generateState()
    const url = github.createAuthorizationURL(state, ['user:email'])
    return { state, url: url.toString() }
  },

  async handleGithubCallback(code: string, sign: Function) {
    const tokens = await github.validateAuthorizationCode(code)

    const { data: userInfo } = await axios.get('https://api.github.com/user', {
      headers: {
        Authorization: `Bearer ${tokens.accessToken()}`,
        'User-Agent': 'elysia-app'
      }
    })

    const token = await sign({
      sub: String(userInfo.id),
      email: userInfo.email,
      name: userInfo.name,
      provider: 'github',
    })

    return { token, user: userInfo }
  },

  async getMe(token: string, verify: Function) {
    const payload = await verify(token)
    if (!payload) return null
    return payload
  }
}