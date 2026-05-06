import { Elysia, t } from "elysia";
import { usersService } from "./users.service";
import {
  CreateUser,
  GetAllUsersQuery,
  GetUserByIdParams,
  UpdateUserDto,
  RequestEmailChangeDto,
  VerifyEmailOtpDto,
} from "src/schema/user.schema";

export const usersController = new Elysia({ prefix: "/users", tags: ["Users"] })
  .get(
    "/",
    ({ query }) =>
      usersService.findAll(query),
    {
      detail: { summary: "Get all users with cursor pagination" },
      query: GetAllUsersQuery,
    },
  )
  .get("/:id", ({ params }) => usersService.findById(Number(params.id)), {
    detail: { summary: "Get user by id" },
    params: GetUserByIdParams,
  })
  .post("/", ({ body }) => usersService.create(body), {
    body: CreateUser,
    detail: { summary: "Create user" },
  })
	.patch('/:id', ({ params, body }) => usersService.update(params.id, body), {
    params: GetUserByIdParams,
    body: UpdateUserDto,
    detail: { summary: 'Update user' }
  })
  .delete('/:id', ({ params }) => usersService.softDelete(params.id), {
    params: GetUserByIdParams,
    detail: { summary: 'Soft delete user' }
  })
  .post('/me/email/request-change', ({ body, user }: any) =>
    usersService.requestEmailChange(user.sub, body.newEmail), {
    body: RequestEmailChangeDto,
    detail: { summary: 'Request email change OTP' }
  })
  .post('/me/email/verify-otp', ({ body, user }: any) =>
    usersService.verifyEmailChangeOtp(user.sub, user.email, body.otp), {
    body: VerifyEmailOtpDto,
    detail: { summary: 'Verify OTP to confirm email change' }
  });
