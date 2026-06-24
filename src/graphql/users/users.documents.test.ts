import { describe, expect, test } from 'bun:test'
import { USER_MUTATIONS } from './users.mutations'
import { USERS_QUERIES } from './users.queries'

describe('user GraphQL documents', () => {
  test('maps PostGraphile rowId to id in all user reads', () => {
    expect(USERS_QUERIES.findAll).toContain('id: rowId')
    expect(USERS_QUERIES.findById).toContain('id: rowId')
    expect(USERS_QUERIES.findByEmail).toContain('id: rowId')
  })

  test('uses rowId variable only at GraphQL boundary for findById', () => {
    expect(USERS_QUERIES.findById).toContain('query GetUser($rowId: Int!)')
    expect(USERS_QUERIES.findById).toContain('userByRowId(rowId: $rowId)')
  })

  test('soft delete requires an explicit Datetime variable', () => {
    expect(USER_MUTATIONS.softDelete).toContain('mutation SoftDeleteUser($rowId: Int!, $deletedAt: Datetime!)')
    expect(USER_MUTATIONS.softDelete).toContain('userPatch: { deletedAt: $deletedAt }')
    expect(USER_MUTATIONS.softDelete).not.toContain('deletedAt: "now()"')
  })
})
