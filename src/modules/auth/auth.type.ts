import type { User } from '@modules/users/users.type'

export type AuthProvider = 'google' | 'github'

export interface AuthUserPayload {
  sub: string
  email: string
  name: string
  provider: AuthProvider
}

export interface RefreshTokenPayload extends AuthUserPayload {
  type: 'refresh'
  exp?: number
}

export interface AccessTokenPayload extends AuthUserPayload {
  exp?: number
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

export type JwtVerifyResult = AccessTokenPayload | RefreshTokenPayload | false | null
export type JwtVerify = (...args: any[]) => Promise<JwtVerifyResult>
export type JwtSign = (...args: any[]) => Promise<string>
