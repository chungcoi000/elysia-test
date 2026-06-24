import type { User } from '@modules/users/users.type'

export type AuthProvider = 'google' | 'github'

export interface AuthUserPayload {
  sub: string
  email: string
  name: string
  provider: AuthProvider
  sessionId: string
}

export interface RefreshTokenPayload extends AuthUserPayload {
  type: 'refresh'
  exp?: number
  jti: string
}

export interface AccessTokenPayload extends AuthUserPayload {
  exp?: number
  jti: string
  type?: undefined
}

export interface TokenPair {
  accessToken: string
  refreshToken: string
}

export interface OAuthAuthUrl {
  state: string
  url: string
}

export interface GoogleAuthUrl extends OAuthAuthUrl {
  codeVerifier: string
}

export interface GithubAuthUrl extends OAuthAuthUrl {}

export interface OAuthUserProfile {
  email: string
  name: string
}

export interface AuthResult extends TokenPair {
  user: User
}

export interface SessionInfo {
  sessionId: string
  expiresAt: string
}

export type JwtVerifyResult = AccessTokenPayload | RefreshTokenPayload | false | null
export type JwtVerify = (...args: any[]) => Promise<JwtVerifyResult>
export type JwtSign = (...args: any[]) => Promise<string>
