import { beforeEach, describe, expect, mock, test } from 'bun:test'
import { CACHE_KEYS } from '@libs/redis/cache-keys'
import { ERROR_MESSAGE } from 'src/constant'
import type { CreateUserInput, UpdateUserInput, User } from './users.type'

const redisStore = new Map<string, string>()

const calls = {
  findAll: [] as Array<object>,
  findById: [] as number[],
  findByEmail: [] as string[],
  findByPhone: [] as string[],
  create: [] as CreateUserInput[],
  update: [] as Array<{ rowId: number; patch: UpdateUserInput }>,
  softDelete: [] as Array<{ rowId: number; deletedAt: string }>,
  redisGet: [] as string[],
  redisDel: [] as Array<string | string[]>,
  deleteByPattern: [] as string[],
  publish: [] as Array<{ queue: string; message: any }>,
  sendMail: [] as Array<{ to: string; subject: string; html: string }>,
  sendSms: [] as Array<{ to: string; text: string }>,
}

const state = {
  findAllResult: {
    data: [] as User[],
    totalCount: 0,
    pageInfo: {
      hasNextPage: false,
      hasPreviousPage: false,
      startCursor: null,
      endCursor: null,
    },
  },
  findByIdResult: null as User | null,
  findByEmailResult: null as User | null,
  findByPhoneResult: null as User | null,
  createResult: null as User | null,
  updateResult: null as User | null,
  softDeleteResult: null as User | null,
}

function resetCalls() {
  for (const key of Object.keys(calls) as Array<keyof typeof calls>) {
    calls[key].length = 0
  }
}

function resetState() {
  state.findAllResult = {
    data: [],
    totalCount: 0,
    pageInfo: {
      hasNextPage: false,
      hasPreviousPage: false,
      startCursor: null,
      endCursor: null,
    },
  }
  state.findByIdResult = null
  state.findByEmailResult = null
  state.findByPhoneResult = null
  state.createResult = null
  state.updateResult = null
  state.softDeleteResult = null
}

const usersRepo = {
  async findAll(params: object) {
    calls.findAll.push(params)
    return state.findAllResult
  },
  async findById(id: number) {
    calls.findById.push(id)
    return state.findByIdResult
  },
  async findByEmail(email: string) {
    calls.findByEmail.push(email)
    return state.findByEmailResult
  },
  async findByPhone(phone: string) {
    calls.findByPhone.push(phone)
    return state.findByPhoneResult
  },
  async create(input: CreateUserInput) {
    calls.create.push(input)
    return state.createResult
  },
  async update(rowId: number, patch: UpdateUserInput) {
    calls.update.push({ rowId, patch })
    return state.updateResult
  },
  async softDelete(rowId: number, deletedAt: string) {
    calls.softDelete.push({ rowId, deletedAt })
    return state.softDeleteResult
  },
}

const redis = {
  async get(key: string) {
    calls.redisGet.push(key)
    return redisStore.get(key) ?? null
  },
  async set(...args: unknown[]) {
    const [key, value] = args as [string, string]
    redisStore.set(key, value)
    return 'OK'
  },
  async del(key: string | string[]) {
    calls.redisDel.push(key)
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

async function publish(queue: string, message: any) {
  calls.publish.push({ queue, message })
}

async function sendMail(message: { to: string; subject: string; html: string }) {
  calls.sendMail.push(message)
}

async function sendSms(to: string, text: string) {
  calls.sendSms.push({ to, text })
}

const QUEUES = {
  users: {
    created: 'users.created',
    updated: 'users.updated',
    deleted: 'users.deleted',
  },
}

mock.module('@graphql/users/users.repo', () => ({ usersRepo }))
mock.module('@libs/redis/redis', () => ({ redis, deleteByPattern }))
mock.module('@libs/logger', () => ({
  logger: {
    log() {},
    debug() {},
    warn() {},
    error() {},
  },
}))
mock.module('@libs/rabbit', () => ({ publish, QUEUES }))
mock.module('@libs/mailer/mailer', () => ({ sendMail }))
mock.module('@libs/mailer/template/otp', () => ({
  otpEmailChangeTemplate: (otp: string) => `OTP:${otp}`,
}))
mock.module('@libs/sms/stringee', () => ({ sendSms }))

beforeEach(() => {
  redisStore.clear()
  resetCalls()
  resetState()
})

const { usersService } = await import('./users.service')
mock.restore()

describe('usersService', () => {
  test('findAll with accented search normalizes and passes search to repo', async () => {
    await usersService.findAll({ search: 'Nguyễn' })

    expect(calls.findAll).toHaveLength(1)
    expect(calls.findAll[0]).toMatchObject({ search: 'nguyen' })
  })

  test('findAll with plain search passes it through unchanged', async () => {
    await usersService.findAll({ search: 'nguyen' })

    expect(calls.findAll).toHaveLength(1)
    expect(calls.findAll[0]).toMatchObject({ search: 'nguyen' })
  })

  test('findAll without search omits search from repo call', async () => {
    await usersService.findAll({ first: 5 })

    expect(calls.findAll).toHaveLength(1)
    expect((calls.findAll[0] as any).search).toBeUndefined()
  })

  test('findAll caches paginated results and reuses cached data', async () => {
    state.findAllResult = {
      data: [{ id: 1, email: 'alice@example.com', name: 'Alice', createdAt: '2024-01-01T00:00:00.000Z' }],
      totalCount: 1,
      pageInfo: {
        hasNextPage: false,
        hasPreviousPage: false,
        startCursor: null,
        endCursor: null,
      },
    }

    const first = await usersService.findAll({ first: 3 })
    const second = await usersService.findAll({ first: 3 })

    expect(first).toEqual(state.findAllResult)
    expect(second).toEqual(state.findAllResult)
    expect(calls.findAll).toHaveLength(1)
    expect(calls.redisGet).toEqual([
      CACHE_KEYS.users.paginated({ first: 3 }),
      CACHE_KEYS.users.paginated({ first: 3 }),
    ])
    expect(redisStore.get(CACHE_KEYS.users.paginated({ first: 3 }))).toBe(JSON.stringify(state.findAllResult))
  })

  test('create normalizes email, clears caches, and publishes created event', async () => {
    state.createResult = {
      id: 9,
      email: 'alice@example.com',
      name: 'Alice',
      createdAt: '2024-01-01T00:00:00.000Z',
    }

    const result = await usersService.create({
      email: '  Alice@Example.com ',
      name: 'Alice',
    })

    expect(result).toEqual(state.createResult)
    expect(calls.create).toEqual([{ email: 'alice@example.com', name: 'Alice' }])
    expect(calls.redisDel).toContain(CACHE_KEYS.users.all)
    expect(calls.deleteByPattern).toEqual([CACHE_KEYS.users.paginatedPattern])
    expect(calls.publish).toHaveLength(1)
    expect(calls.publish[0]?.queue).toBe(QUEUES.users.created)
    expect(calls.publish[0]?.message.event).toBe('users.created')
    expect(calls.publish[0]?.message.data).toEqual(state.createResult)
  })

  test('requestEmailChange stores OTP and sends mail to normalized email', async () => {
    const originalRandom = Math.random
    Math.random = () => 0

    try {
      const result = await usersService.requestEmailChange('42', '  Next@Example.com ')

      expect(result).toEqual({ message: ERROR_MESSAGE.OTP_SENT })
      expect(redisStore.get(CACHE_KEYS.auth.otpEmailChange('42'))).toBe(
        JSON.stringify({ otp: '100000', newEmail: 'next@example.com' }),
      )
      expect(calls.sendMail).toEqual([
        {
          to: 'next@example.com',
          subject: 'Xác nhận đổi email',
          html: 'OTP:100000',
        },
      ])
    } finally {
      Math.random = originalRandom
    }
  })

  test('findById throws when user does not exist', async () => {
    await expect(usersService.findById(404)).rejects.toThrow('Không tìm thấy user với id 404')
  })

  test('update normalizes changed email, clears caches, and publishes updated event', async () => {
    state.findByIdResult = {
      id: 5,
      email: 'old@example.com',
      name: 'Alice',
      createdAt: '2024-01-01T00:00:00.000Z',
    }
    state.updateResult = {
      id: 5,
      email: 'next@example.com',
      name: 'Alice Updated',
      createdAt: '2024-01-01T00:00:00.000Z',
    }

    const result = await usersService.update(5, {
      email: '  NEXT@Example.com ',
      name: 'Alice Updated',
    })

    expect(result).toEqual(state.updateResult)
    expect(calls.findByEmail).toEqual(['next@example.com'])
    expect(calls.update).toEqual([
      {
        rowId: 5,
        patch: {
          email: 'next@example.com',
          name: 'Alice Updated',
        },
      },
    ])
    expect(calls.redisDel).toContain(CACHE_KEYS.users.byId(5))
    expect(calls.deleteByPattern).toEqual([CACHE_KEYS.users.paginatedPattern])
    const lastPublish = calls.publish[calls.publish.length - 1]
    expect(lastPublish?.queue).toBe(QUEUES.users.updated)
    expect(lastPublish?.message.data).toEqual(state.updateResult)
  })

  test('update rejects when normalized email is already taken', async () => {
    state.findByIdResult = {
      id: 5,
      email: 'old@example.com',
      name: 'Alice',
      createdAt: '2024-01-01T00:00:00.000Z',
    }
    state.findByEmailResult = {
      id: 9,
      email: 'taken@example.com',
      name: 'Taken',
      createdAt: '2024-01-01T00:00:00.000Z',
    }

    await expect(
      usersService.update(5, { email: '  Taken@Example.com ' }),
    ).rejects.toThrow('Email taken@example.com đã tồn tại')

    expect(calls.update).toHaveLength(0)
    expect(calls.publish).toHaveLength(0)
  })

  test('verifyEmailChangeOtp updates email and clears OTP/cache on success', async () => {
    const currentUser: User = {
      id: 8,
      email: 'current@example.com',
      name: 'Alice',
      createdAt: '2024-01-01T00:00:00.000Z',
    }
    const updatedUser: User = {
      ...currentUser,
      email: 'next@example.com',
    }
    state.findByEmailResult = currentUser
    state.updateResult = updatedUser
    redisStore.set(
      CACHE_KEYS.auth.otpEmailChange('42'),
      JSON.stringify({ otp: '123456', newEmail: 'next@example.com' }),
    )

    const result = await usersService.verifyEmailChangeOtp('42', 'current@example.com', '123456')

    expect(result).toEqual(updatedUser)
    expect(calls.findByEmail).toEqual(['current@example.com'])
    expect(calls.update).toEqual([{ rowId: 8, patch: { email: 'next@example.com' } }])
    expect(redisStore.has(CACHE_KEYS.auth.otpEmailChange('42'))).toBe(false)
    expect(calls.redisDel).toContain(CACHE_KEYS.users.byId(8))
    expect(calls.deleteByPattern).toEqual([CACHE_KEYS.users.paginatedPattern])
  })

  test('verifyEmailChangeOtp rejects invalid OTP', async () => {
    redisStore.set(
      CACHE_KEYS.auth.otpEmailChange('42'),
      JSON.stringify({ otp: '123456', newEmail: 'next@example.com' }),
    )

    await expect(
      usersService.verifyEmailChangeOtp('42', 'current@example.com', '000000'),
    ).rejects.toThrow('OTP mismatch')

    expect(calls.update).toHaveLength(0)
  })

  test('verifyEmailChangeOtp rejects expired OTP payload', async () => {
    await expect(
      usersService.verifyEmailChangeOtp('42', 'current@example.com', '123456'),
    ).rejects.toThrow('OTP not found or expired')

    expect(calls.findByEmail).toHaveLength(0)
    expect(calls.update).toHaveLength(0)
  })

  test('requestPhoneChange stores pending phone and sends Stringee SMS', async () => {
    const originalRandom = Math.random
    Math.random = () => 0

    try {
      const result = await usersService.requestPhoneChange('42', '+84901234567')

      expect(result).toEqual({ message: ERROR_MESSAGE.OTP_SENT_SMS })
      expect(redisStore.get(CACHE_KEYS.auth.otpPhoneChange('42'))).toBe(
        JSON.stringify({ otp: '100000', newPhone: '+84901234567' }),
      )
      expect(calls.sendSms).toEqual([
        { to: '+84901234567', text: 'Ma OTP cua ban la 100000. Ma co hieu luc trong 10 phut.' },
      ])
    } finally {
      Math.random = originalRandom
    }
  })

  test('requestPhoneChange rejects when phone is already taken', async () => {
    state.findByPhoneResult = {
      id: 9,
      email: 'taken@example.com',
      name: 'Taken',
      phone: '+84901234567',
      createdAt: '2024-01-01T00:00:00.000Z',
    }

    await expect(
      usersService.requestPhoneChange('42', '+84901234567'),
    ).rejects.toThrow('Số điện thoại +84901234567 đã tồn tại')

    expect(calls.sendSms).toHaveLength(0)
  })

  test('verifyPhoneChangeOtp updates phone and clears pending state on success', async () => {
    const updatedUser: User = {
      id: 42,
      email: 'alice@example.com',
      name: 'Alice',
      phone: '+84901234567',
      createdAt: '2024-01-01T00:00:00.000Z',
    }
    state.updateResult = updatedUser
    redisStore.set(
      CACHE_KEYS.auth.otpPhoneChange('42'),
      JSON.stringify({ otp: '123456', newPhone: '+84901234567' }),
    )

    const result = await usersService.verifyPhoneChangeOtp('42', '123456')

    expect(result).toEqual(updatedUser)
    expect(calls.update).toEqual([{ rowId: 42, patch: { phone: '+84901234567' } }])
    expect(redisStore.has(CACHE_KEYS.auth.otpPhoneChange('42'))).toBe(false)
    expect(calls.redisDel).toContain(CACHE_KEYS.users.byId(42))
    expect(calls.deleteByPattern).toEqual([CACHE_KEYS.users.paginatedPattern])
  })

  test('verifyPhoneChangeOtp rejects invalid OTP', async () => {
    redisStore.set(
      CACHE_KEYS.auth.otpPhoneChange('42'),
      JSON.stringify({ otp: '123456', newPhone: '+84901234567' }),
    )

    await expect(
      usersService.verifyPhoneChangeOtp('42', '000000'),
    ).rejects.toThrow('OTP mismatch')

    expect(calls.update).toHaveLength(0)
  })

  test('verifyPhoneChangeOtp rejects when there is no pending phone change', async () => {
    await expect(
      usersService.verifyPhoneChangeOtp('42', '123456'),
    ).rejects.toThrow('OTP not found or expired')

    expect(calls.update).toHaveLength(0)
  })

  test('softDelete forwards ISO timestamp and publishes deleted event with id', async () => {
    state.findByIdResult = {
      id: 7,
      email: 'alice@example.com',
      name: 'Alice',
      createdAt: '2024-01-01T00:00:00.000Z',
    }

    await usersService.softDelete(7)

    expect(calls.softDelete).toHaveLength(1)
    expect(calls.softDelete[0]?.rowId).toBe(7)
    expect(calls.softDelete[0]?.deletedAt).toMatch(/^\d{4}-\d{2}-\d{2}T/)
    const lastPublish = calls.publish[calls.publish.length - 1]
    expect(lastPublish?.queue).toBe(QUEUES.users.deleted)
    expect(lastPublish?.message.data).toEqual({ id: 7 })
  })
})
