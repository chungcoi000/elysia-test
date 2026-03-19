import { PageInfo } from '@libs/type/type'

export interface User {
  id: number
  email: string
  name: string
  createdAt: string
}

export interface PaginatedUsers {
  data: User[]
  totalCount: number
  pageInfo: PageInfo
}
