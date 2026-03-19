
import { usersRepo } from '@graphql/users/users.repo'
import { CACHE_KEYS } from '@libs/redis/cache-keys'
import { deleteByPattern, redis } from '@libs/redis/redis'
import { CACHE_TTL } from 'src/constant'
import { PaginatedUsers, User } from './users.type'
import { getAllParams } from '@libs/type/type'

export const usersService = {
  async findAll(query: getAllParams): Promise<PaginatedUsers> {
    const variables = {
      first: query.first ?? 2,
      ...(query.after && { after: query.after }),
      ...(query.last && { last: query.last }),
      ...(query.before && { before:query.before }),
    }
    const cacheKey = `users:cursor:${JSON.stringify(variables)}`

    const cached = await redis.get(cacheKey)
    if (cached) {
      console.log(`🎯 Cache hit: ${cacheKey}`)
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
    if (!user) throw new Error(`User ${id} not found`)
    await redis.set(cacheKey, JSON.stringify(user), 'EX', CACHE_TTL)
    return user
  },

  async create(data: { email: string; name: string }): Promise<User> {
    const user = await usersRepo.create(data)
    await redis.del(CACHE_KEYS.users.all)
    return user
  },

  async update(rowId: number, patch: Partial<Omit<User, 'rowId' | 'createdAt'>>): Promise<User> {
    const user = await usersRepo.update(rowId, patch)
    await Promise.all([
      redis.del(CACHE_KEYS.users.byId(rowId)),
      deleteByPattern(CACHE_KEYS.users.paginatedPattern),
    ])
    return user
  },

  async softDelete(rowId: number): Promise<void> {
    await usersRepo.softDelete(rowId)
    await Promise.all([
      redis.del(CACHE_KEYS.users.byId(rowId)),
      deleteByPattern(CACHE_KEYS.users.paginatedPattern),
    ])
  }
}