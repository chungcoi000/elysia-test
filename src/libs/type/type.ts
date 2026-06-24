export interface PageInfo {
  hasNextPage: boolean
  hasPreviousPage: boolean
  startCursor: string | null
  endCursor: string | null
}

export interface getAllParams {
  first?: number
  after?: string
  last?: number
  before?: string
  search?: string
}