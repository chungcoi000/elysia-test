import { describe, expect, test } from 'bun:test'
import { normalizeEmail, throwError } from './helper'

describe('normalizeEmail', () => {
  test('trims whitespace and lowercases email', () => {
    expect(normalizeEmail('  Alice.Example@Example.COM  ')).toBe('alice.example@example.com')
  })
})

describe('throwError', () => {
  test('throws an Error with statusCode and custom message', () => {
    expect(() =>
      throwError(
        { statusCode: 409, message: 'Default message' },
        'Email already exists',
      )
    ).toThrow('Email already exists')

    try {
      throwError({ statusCode: 401, message: 'Unauthorized' })
    } catch (error) {
      expect(error).toBeInstanceOf(Error)
      expect((error as Error).message).toBe('Unauthorized')
      expect((error as Error & { statusCode?: number }).statusCode).toBe(401)
    }
  })
})
