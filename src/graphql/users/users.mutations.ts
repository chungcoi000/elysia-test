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
          rowId
          email
          name
          createdAt
          deletedAt
        }
      }
    }
  `,

  softDelete: `
    mutation SoftDeleteUser($rowId: Int!) {
      updateUserByRowId(input: { 
        rowId: $rowId, 
        userPatch: { deletedAt: "now()" }
      }) {
        user {
          rowId
          deletedAt
        }
      }
    }
  `
}