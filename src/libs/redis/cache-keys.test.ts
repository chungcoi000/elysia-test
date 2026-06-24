import { describe, expect, test } from 'bun:test'
import { CACHE_KEYS } from './cache-keys'

describe('CACHE_KEYS', () => {
  test('builds stable auth keys', () => {
    expect(CACHE_KEYS.auth.blacklist('token-123')).toBe('auth:blacklist:token-123')
    expect(CACHE_KEYS.auth.refreshSession('42', 'session-1')).toBe('auth:refresh:42:session-1')
    expect(CACHE_KEYS.auth.refreshSessionPattern('42')).toBe('auth:refresh:42:*')
    expect(CACHE_KEYS.auth.otpEmailChange('42')).toBe('auth:otp:email-change:42')
  })

  test('builds user cache keys', () => {
    expect(CACHE_KEYS.users.byId(7)).toBe('users:7')
    expect(CACHE_KEYS.users.byEmail('a@example.com')).toBe('users:email:a@example.com')
    expect(CACHE_KEYS.users.paginated({ first: 2, after: 'abc' })).toBe(
      'users:paginated:{"first":2,"after":"abc"}',
    )
    expect(CACHE_KEYS.users.paginatedPattern).toBe('users:paginated:*')
  })
})
