import { gqlFetch } from '@libs/axios/axiosInterceptor'
import { USER_MUTATIONS } from './users.mutations'
import { USERS_QUERIES } from './users.queries'
import type { PaginatedUsers, User } from '@modules/users/users.type'
import { getAllParams, PageInfo } from '@libs/type/type'

export const usersRepo = {
  async findAll(params: getAllParams): Promise<PaginatedUsers> {
    const res = await gqlFetch<{
      allUsers: {
        nodes: User[]
        totalCount: number
        pageInfo: PageInfo
      }
    }>(USERS_QUERIES.findAll, params)
    return {
      data: res.allUsers.nodes,
      totalCount: res.allUsers.totalCount,
      pageInfo: res.allUsers.pageInfo,
    }
  },

  async findById(id: number): Promise<User> {
    const res = await gqlFetch<{ userByRowId: User }>(USERS_QUERIES.findById, { id })
    return res.userByRowId
  },

  async findByEmail(email: string): Promise<User> {
    const res = await gqlFetch<{ userByEmail: User }>(USERS_QUERIES.findByEmail, {email})
    return res.userByEmail
  },

  async create(input: { email: string; name: string }): Promise<User> {
    const res = await gqlFetch<{ createUser: { user: User } }>(
      USER_MUTATIONS.create,
      { input: { user: input } }
    )
    return res.createUser.user
  },

  async update(rowId: number, patch: Partial<Omit<User, 'rowId' | 'createdAt'>>): Promise<User> {
    const res = await gqlFetch<{ updateUserByRowId: { user: User } }>(
      USER_MUTATIONS.update,
      { rowId, userPatch: patch }
    )
    return res.updateUserByRowId.user
  },

  async softDelete(rowId: number): Promise<User> {
    const res = await gqlFetch<{ updateUserByRowId: { user: User } }>(
      USER_MUTATIONS.softDelete,
      { rowId }
    )
    return res.updateUserByRowId.user
  }
}