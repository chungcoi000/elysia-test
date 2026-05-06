import { usersRepo } from '@graphql/users/users.repo'
import { CACHE_KEYS } from '@libs/redis/cache-keys'
import { deleteByPattern, redis } from '@libs/redis/redis'
import { logger } from '@libs/logger'
import { CACHE_TTL, ERROR_MESSAGE, ERROR_STATUS } from 'src/constant'
import { PaginatedUsers, User } from './users.type'
import { getAllParams } from '@libs/type/type'
import { throwError } from '@libs/helper'
import { publish, QUEUES } from '@libs/rabbit'
import { sendMail } from '@libs/mailer/mailer'
import { otpEmailChangeTemplate } from '@libs/mailer/template/otp'

const OTP_TTL = 10 * 60 // 10 phút

function generateOtp(): string {
  return String(Math.floor(100000 + Math.random() * 900000))
}

export const usersService = {
  async findAll(query: getAllParams): Promise<PaginatedUsers> {
    const variables = {
      first: query.first ?? 2,
      ...(query.after && { after: query.after }),
      ...(query.last && { last: query.last }),
      ...(query.before && { before: query.before }),
    }
    const cacheKey = `users:cursor:${JSON.stringify(variables)}`

    const cached = await redis.get(cacheKey)
    if (cached) {
      logger.debug(`Cache hit: ${cacheKey}`, 'UsersService')
      return JSON.parse(cached)
    }

    const result = await usersRepo.findAll(variables)
    await redis.set(cacheKey, JSON.stringify(result), 'EX', CACHE_TTL)
    return result
  },

  async findById(id: number): Promise<User> {
    const cacheKey = CACHE_KEYS.users.byId(id)
    const cached = await redis.get(cacheKey)
    if (cached) return JSON.parse(cached)

    const user = await usersRepo.findById(id)
    if (!user) throwError(
      { statusCode: ERROR_STATUS.NOT_FOUND, message: ERROR_MESSAGE.USER_NOT_FOUND },
      `Không tìm thấy user với id ${id}`,
    )

    await redis.set(cacheKey, JSON.stringify(user), 'EX', CACHE_TTL)
    return user
  },

  async create(data: { email: string; name: string }): Promise<User> {
    const existing = await usersRepo.findByEmail(data.email).catch(() => null)

    if (existing) throwError(
      { statusCode: ERROR_STATUS.CONFLICT, message: ERROR_MESSAGE.EMAIL_ALREADY_EXISTS },
      `Email ${data.email} đã tồn tại`,
    )

    const user = await usersRepo.create(data)

    await Promise.all([
      redis.del(CACHE_KEYS.users.all),
      deleteByPattern(CACHE_KEYS.users.paginatedPattern),
    ])

    await publish(QUEUES.users.created, {
      event: 'users.created',
      data: user,
      timestamp: new Date().toISOString(),
    })

    return user
  },

  async update(rowId: number, patch: Partial<Omit<User, 'rowId' | 'createdAt'>>): Promise<User> {
    const existing = await this.findById(rowId)
    if (!existing) throwError(
      { statusCode: ERROR_STATUS.NOT_FOUND, message: ERROR_MESSAGE.USER_NOT_FOUND },
      `Không tìm thấy user với id ${rowId}`,
    )

    const emailRes = await usersRepo.findByEmail(existing.email).catch(() => null)
    
    if (existing) throwError(
      { statusCode: ERROR_STATUS.CONFLICT, message: ERROR_MESSAGE.EMAIL_ALREADY_EXISTS },
      `Email ${emailRes} đã tồn tại`,
    )

    const user = await usersRepo.update(rowId, patch)

    await Promise.all([
      redis.del(CACHE_KEYS.users.byId(rowId)),
      deleteByPattern(CACHE_KEYS.users.paginatedPattern),
    ])

    await publish(QUEUES.users.updated, {
      event: 'users.updated',
      data: user,
      timestamp: new Date().toISOString(),
    })

    return user
  },

  async requestEmailChange(userId: string, newEmail: string): Promise<{ message: string }> {
    const existing = await usersRepo.findByEmail(newEmail).catch(() => null)
    if (existing) throwError(
      { statusCode: ERROR_STATUS.CONFLICT, message: ERROR_MESSAGE.EMAIL_ALREADY_EXISTS },
      `Email ${newEmail} đã tồn tại`,
    )

    const otp = generateOtp()
    await redis.set(
      CACHE_KEYS.auth.otpEmailChange(userId),
      JSON.stringify({ otp, newEmail }),
      'EX',
      OTP_TTL,
    )

    await sendMail({
      to: newEmail,
      subject: 'Xác nhận đổi email',
      html: otpEmailChangeTemplate(otp),
    })

    return { message: ERROR_MESSAGE.OTP_SENT }
  },

  async verifyEmailChangeOtp(userId: string, currentEmail: string, otp: string): Promise<User> {
    const raw = await redis.get(CACHE_KEYS.auth.otpEmailChange(userId))
    if (!raw) throwError(
      { statusCode: ERROR_STATUS.BAD_REQUEST, message: ERROR_MESSAGE.OTP_INVALID },
      'OTP not found or expired',
    )

    const { otp: storedOtp, newEmail } = JSON.parse(raw!)
    if (storedOtp !== otp) throwError(
      { statusCode: ERROR_STATUS.BAD_REQUEST, message: ERROR_MESSAGE.OTP_INVALID },
      'OTP mismatch',
    )

    const existing = await usersRepo.findByEmail(currentEmail)
    if (!existing) throwError(
      { statusCode: ERROR_STATUS.NOT_FOUND, message: ERROR_MESSAGE.USER_NOT_FOUND },
      `User with email ${currentEmail} not found`,
    )

    const user = await usersRepo.update(existing!.id, { email: newEmail })

    await Promise.all([
      redis.del(CACHE_KEYS.auth.otpEmailChange(userId)),
      redis.del(CACHE_KEYS.users.byId(existing!.id)),
      deleteByPattern(CACHE_KEYS.users.paginatedPattern),
    ])

    return user
  },

  async softDelete(rowId: number): Promise<void> {
    const existing = await this.findById(rowId)
    if (!existing) throwError(
      { statusCode: ERROR_STATUS.NOT_FOUND, message: ERROR_MESSAGE.USER_NOT_FOUND },
      `Không tìm thấy user với id ${rowId}`,
    )

    await usersRepo.softDelete(rowId)

    await Promise.all([
      redis.del(CACHE_KEYS.users.byId(rowId)),
      deleteByPattern(CACHE_KEYS.users.paginatedPattern),
    ])

    await publish(QUEUES.users.deleted, {
      event: 'users.deleted',
      data: { rowId },
      timestamp: new Date().toISOString(),
    })
  },
}