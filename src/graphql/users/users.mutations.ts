export const USER_MUTATIONS = {
	create: `
    mutation CreateUser($input: CreateUserInput!) {
      createUser(input: $input) {
        user {
          id: rowId
          email
          name
          createdAt
          deletedAt
        }
      }
    }
  `,

  update: `
    mutation UpdateUser($rowId: Int!, $userPatch: UserPatch!) {
      updateUserByRowId(input: { rowId: $rowId, userPatch: $userPatch }) {
        user {
          id: rowId
          email
          name
          createdAt
          updatedAt
          deletedAt
        }
      }
    }
  `,

  softDelete: `
    mutation SoftDeleteUser($rowId: Int!, $deletedAt: Datetime!) {
      updateUserByRowId(input: { 
        rowId: $rowId, 
        userPatch: { deletedAt: $deletedAt }
      }) {
        user {
          id: rowId
          email
          name
          createdAt
          updatedAt
          deletedAt
        }
      }
    }
  `
}
