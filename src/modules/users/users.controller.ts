import { Elysia, t } from "elysia";
import { usersService } from "./users.service";
import {
  CreateUser,
  GetAllUsersQuery,
  GetUserByIdParams,
	UpdateUserDto,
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
  });
