export const USER_MUTATIONS = {
	create: `
    mutation CreateUser($input: input!) {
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
    mutation UpdateUser($rowId: Int!, $patch: UserPatch!) {
      updateUserByRowId(input: { rowId: $rowId, patch: $patch }) {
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
        patch: { deletedAt: "now()" }
      }) {
        user {
          rowId
          deletedAt
        }
      }
    }
  `
}