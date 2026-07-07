import { t } from "elysia"

export const CreateUser = t.Object({
  email: t.String({ format: 'email' }),
  name: t.String({ minLength: 2 })
})

export const GetAllUsersQuery = t.Object({
  first: t.Optional(t.Numeric()),
  after: t.Optional(t.String()),
  last: t.Optional(t.Numeric()),
  before: t.Optional(t.String()),
  search: t.Optional(t.String()),
})

export const GetUserByIdParams = t.Object({
  id: t.Numeric()
})

export const UpdateUserDto = t.Partial(CreateUser)

export const RequestEmailChangeDto = t.Object({
  newEmail: t.String({ format: 'email' }),
})

export const VerifyEmailOtpDto = t.Object({
  otp: t.String({ minLength: 6, maxLength: 6 }),
})

export const RequestPhoneChangeDto = t.Object({
  newPhone: t.String({ pattern: '^\\+[1-9]\\d{6,14}$' }),
})

export const VerifyPhoneOtpDto = t.Object({
  otp: t.String({ minLength: 6, maxLength: 6 }),
})
