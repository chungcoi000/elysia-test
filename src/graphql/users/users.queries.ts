export const USERS_QUERIES = {
  findAll: `
    query GetAllUsers($first: Int, $after: Cursor, $last: Int, $before: Cursor, $search: String) {
      allUsers(
        first: $first, after: $after, last: $last, before: $before,
        filter: {
          deletedAt: { isNull: true }
          or: [
            { nameSearchable: { includesInsensitive: $search } }
            { email: { includesInsensitive: $search } }
          ]
        }
      ) {
        totalCount
        nodes {
          id: rowId
          email
          name
          phone
          createdAt
          updatedAt
          deletedAt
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
    query GetUser($rowId: Int!) {
      userByRowId(rowId: $rowId) {
        id: rowId
        email
        name
        phone
        createdAt
        updatedAt
        deletedAt
      }
    }
  `,

  findByEmail: `
    query GetUserByEmail($email: String!) {
      userByEmail(email: $email) {
        id: rowId
        email
        name
        phone
        createdAt
        updatedAt
        deletedAt
      }
    }
  `,

  findByPhone: `
    query GetUserByPhone($phone: String!) {
      userByPhone(phone: $phone) {
        id: rowId
        email
        name
        phone
        createdAt
        updatedAt
        deletedAt
      }
    }
  `,
};
