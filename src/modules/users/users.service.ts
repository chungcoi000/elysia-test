import { usersRepo } from '@graphql/users/users.repo'
import { CACHE_KEYS } from '@libs/redis/cache-keys'
import { deleteByPattern, redis } from '@libs/redis/redis'
import { logger } from '@libs/logger'
import { CACHE_TTL, ERROR_MESSAGE, ERROR_STATUS } from 'src/constant'
import type {
  CreateUserInput,
  EmailChangeOtpPayload,
  PaginatedUsers,
  PhoneChangeOtpPayload,
  UpdateUserInput,
  User,
  UsersCreatedEvent,
  UsersDeletedEvent,
  UsersUpdatedEvent,
} from './users.type'
import { getAllParams } from '@libs/type/type'
import { throwError, normalizeEmail, normalizeSearch } from '@libs/helper'
import { publish, QUEUES } from '@libs/rabbit'
import { sendMail } from '@libs/mailer/mailer'
import { otpEmailChangeTemplate } from '@libs/mailer/template/otp'
import { sendSms } from '@libs/sms/stringee'

const OTP_TTL = 10 * 60 // 10 phút

function generateOtp(): string {
  return String(Math.floor(100000 + Math.random() * 900000))
}

export const usersService = {
  async findAll(query: getAllParams): Promise<PaginatedUsers> {
    const search = query.search ? normalizeSearch(query.search) : undefined
    const variables = {
      first: query.first ?? 2,
      ...(query.after && { after: query.after }),
      ...(query.last && { last: query.last }),
      ...(query.before && { before: query.before }),
      ...(search && { search }),
    }
    const cacheKey = CACHE_KEYS.users.paginated(variables)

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

  async create(data: CreateUserInput): Promise<User> {
    const normalized = { ...data, email: normalizeEmail(data.email) }
    const existing = await usersRepo.findByEmail(normalized.email).catch(() => null)

    if (existing) throwError(
      { statusCode: ERROR_STATUS.CONFLICT, message: ERROR_MESSAGE.EMAIL_ALREADY_EXISTS },
      `Email ${normalized.email} đã tồn tại`,
    )

    const user = await usersRepo.create(normalized)

    await Promise.all([
      redis.del(CACHE_KEYS.users.all),
      deleteByPattern(CACHE_KEYS.users.paginatedPattern),
    ])

    const event: UsersCreatedEvent = {
      event: 'users.created',
      data: user,
      timestamp: new Date().toISOString(),
    }
    await publish(QUEUES.users.created, event)

    return user
  },

  async update(rowId: number, patch: UpdateUserInput): Promise<User> {
    const existing = await this.findById(rowId)

    if (patch.email) {
      patch.email = normalizeEmail(patch.email)
      if (patch.email !== existing.email) {
        const conflict = await usersRepo.findByEmail(patch.email).catch(() => null)
        if (conflict) throwError(
          { statusCode: ERROR_STATUS.CONFLICT, message: ERROR_MESSAGE.EMAIL_ALREADY_EXISTS },
          `Email ${patch.email} đã tồn tại`,
        )
      }
    }

    const user = await usersRepo.update(rowId, patch)

    await Promise.all([
      redis.del(CACHE_KEYS.users.byId(rowId)),
      deleteByPattern(CACHE_KEYS.users.paginatedPattern),
    ])

    const event: UsersUpdatedEvent = {
      event: 'users.updated',
      data: user,
      timestamp: new Date().toISOString(),
    }
    await publish(QUEUES.users.updated, event)

    return user
  },

  async requestEmailChange(userId: string, newEmail: string): Promise<{ message: string }> {
    newEmail = normalizeEmail(newEmail)
    const existing = await usersRepo.findByEmail(newEmail).catch(() => null)
    if (existing) throwError(
      { statusCode: ERROR_STATUS.CONFLICT, message: ERROR_MESSAGE.EMAIL_ALREADY_EXISTS },
      `Email ${newEmail} đã tồn tại`,
    )

    const otp = generateOtp()
    const otpPayload: EmailChangeOtpPayload = { otp, newEmail }
    await redis.set(
      CACHE_KEYS.auth.otpEmailChange(userId),
      JSON.stringify(otpPayload),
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

    const { otp: storedOtp, newEmail } = JSON.parse(raw!) as EmailChangeOtpPayload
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

  async requestPhoneChange(userId: string, newPhone: string): Promise<{ message: string }> {
    const existing = await usersRepo.findByPhone(newPhone).catch(() => null)
    if (existing) throwError(
      { statusCode: ERROR_STATUS.CONFLICT, message: ERROR_MESSAGE.PHONE_ALREADY_EXISTS },
      `Số điện thoại ${newPhone} đã tồn tại`,
    )

    const otp = generateOtp()
    const otpPayload: PhoneChangeOtpPayload = { otp, newPhone }
    await redis.set(
      CACHE_KEYS.auth.otpPhoneChange(userId),
      JSON.stringify(otpPayload),
      'EX',
      OTP_TTL,
    )

    await sendSms(newPhone, `Ma OTP cua ban la ${otp}. Ma co hieu luc trong 10 phut.`)

    return { message: ERROR_MESSAGE.OTP_SENT_SMS }
  },

  async verifyPhoneChangeOtp(userId: string, otp: string): Promise<User> {
    const raw = await redis.get(CACHE_KEYS.auth.otpPhoneChange(userId))
    if (!raw) throwError(
      { statusCode: ERROR_STATUS.BAD_REQUEST, message: ERROR_MESSAGE.OTP_INVALID },
      'OTP not found or expired',
    )

    const { otp: storedOtp, newPhone } = JSON.parse(raw!) as PhoneChangeOtpPayload
    if (storedOtp !== otp) throwError(
      { statusCode: ERROR_STATUS.BAD_REQUEST, message: ERROR_MESSAGE.OTP_INVALID },
      'OTP mismatch',
    )

    const user = await usersRepo.update(Number(userId), { phone: newPhone })

    await Promise.all([
      redis.del(CACHE_KEYS.auth.otpPhoneChange(userId)),
      redis.del(CACHE_KEYS.users.byId(Number(userId))),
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

    await usersRepo.softDelete(rowId, new Date().toISOString())

    await Promise.all([
      redis.del(CACHE_KEYS.users.byId(rowId)),
      deleteByPattern(CACHE_KEYS.users.paginatedPattern),
    ])

    const event: UsersDeletedEvent = {
      event: 'users.deleted',
      data: { id: rowId },
      timestamp: new Date().toISOString(),
    }
    await publish(QUEUES.users.deleted, event)
  },
}
