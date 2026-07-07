import { PageInfo } from '@libs/type/type'

export interface User {
  id: number
  email: string
  name: string
  phone?: string | null
  createdAt: string
  updatedAt?: string | null
  deletedAt?: string | null
}

export interface PaginatedUsers {
  data: User[]
  totalCount: number
  pageInfo: PageInfo
}

export interface CreateUserInput {
  email: string
  name: string
}

export type UpdateUserInput = Partial<Omit<User, 'id' | 'createdAt'>>

export interface RequestEmailChangeInput {
  newEmail: string
}

export interface VerifyEmailOtpInput {
  otp: string
}

export interface EmailChangeOtpPayload {
  otp: string
  newEmail: string
}

export interface RequestPhoneChangeInput {
  newPhone: string
}

export interface PhoneChangeOtpPayload {
  otp: string
  newPhone: string
}

export interface VerifyPhoneOtpInput {
  otp: string
}

export interface UsersCreatedEvent {
  event: 'users.created'
  data: User
  timestamp: string
}

export interface UsersUpdatedEvent {
  event: 'users.updated'
  data: User
  timestamp: string
}

export interface UsersDeletedEvent {
  event: 'users.deleted'
  data: { id: number }
  timestamp: string
}
