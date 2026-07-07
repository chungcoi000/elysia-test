import { Elysia, t } from "elysia";
import { authMiddleware } from "@modules/auth/auth.middleware";
import { usersService } from "./users.service";
import {
  CreateUser,
  GetAllUsersQuery,
  GetUserByIdParams,
  UpdateUserDto,
  RequestEmailChangeDto,
  VerifyEmailOtpDto,
  RequestPhoneChangeDto,
  VerifyPhoneOtpDto,
} from "src/schema/user.schema";

const userSchema = t.Object({
  id: t.Number(),
  email: t.String({ format: 'email' }),
  name: t.String(),
  phone: t.Optional(t.Nullable(t.String())),
  createdAt: t.String(),
  updatedAt: t.Optional(t.Nullable(t.String())),
  deletedAt: t.Optional(t.Nullable(t.String())),
})

const paginatedUsersSchema = t.Object({
  data: t.Array(userSchema),
  totalCount: t.Number(),
  pageInfo: t.Object({
    hasNextPage: t.Boolean(),
    hasPreviousPage: t.Boolean(),
    startCursor: t.Nullable(t.String()),
    endCursor: t.Nullable(t.String()),
  }),
})

const messageSchema = t.Object({
  message: t.String(),
})

export const usersController = new Elysia({ prefix: "/users", tags: ["Users"] })
  .use(authMiddleware)
  .get(
    "/",
    ({ query }) =>
      usersService.findAll(query),
    {
      detail: { summary: "Get all users with cursor pagination" },
      query: GetAllUsersQuery,
      response: { 200: paginatedUsersSchema },
    },
  )
  .get("/:id", ({ params }) => usersService.findById(Number(params.id)), {
    detail: { summary: "Get user by id" },
    params: GetUserByIdParams,
    response: { 200: userSchema },
  })
  .post("/", ({ body }) => usersService.create(body), {
    body: CreateUser,
    detail: { summary: "Create user" },
    response: { 200: userSchema },
  })
	.patch('/:id', ({ params, body }) => usersService.update(params.id, body), {
    params: GetUserByIdParams,
    body: UpdateUserDto,
    detail: { summary: 'Update user' },
    response: { 200: userSchema },
  })
  .delete('/:id', ({ params }) => usersService.softDelete(params.id), {
    params: GetUserByIdParams,
    detail: { summary: 'Soft delete user' },
  })
  .post('/me/email/request-change', ({ body, user }) =>
    usersService.requestEmailChange(user.sub, body.newEmail), {
    body: RequestEmailChangeDto,
    detail: { summary: 'Request email change OTP' },
    response: { 200: messageSchema },
  })
  .post('/me/email/verify-otp', ({ body, user }) =>
    usersService.verifyEmailChangeOtp(user.sub, user.email, body.otp), {
    body: VerifyEmailOtpDto,
    detail: { summary: 'Verify OTP to confirm email change' },
    response: { 200: userSchema },
  })
  .post('/me/phone/request-change', ({ body, user }) =>
    usersService.requestPhoneChange(user.sub, body.newPhone), {
    body: RequestPhoneChangeDto,
    detail: { summary: 'Request phone change OTP via SMS' },
    response: { 200: messageSchema },
  })
  .post('/me/phone/verify-otp', ({ body, user }) =>
    usersService.verifyPhoneChangeOtp(user.sub, body.otp), {
    body: VerifyPhoneOtpDto,
    detail: { summary: 'Verify OTP to confirm phone change' },
    response: { 200: userSchema },
  });
