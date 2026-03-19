export const USERS_QUERIES = {
  findAll: `
    query GetAllUsers($first: Int, $after: Cursor, $last: Int, $before: Cursor) {
      allUsers(first: $first, after: $after, last: $last, before: $before, filter: { deletedAt: { isNull: true } }) {
        totalCount
        nodes {
          rowId
          email
          name
          createdAt
        }
        pageInfo {
          hasNextPage
          hasPreviousPage
          startCursor
          endCursor
        }
      }
    }
  `,

  findById: `
    query GetUser($id: Int!) {
      userByRowId(rowId: $id) {
        id: rowId
        email
        name
        createdAt
      }
    }
  `,

  findByEmail: `
    query GetUserByEmail($email: String!) {
      userByEmail(email: $email) {
        id: rowId
        email
        name
        createdAt
      }
    }
  `,
};
