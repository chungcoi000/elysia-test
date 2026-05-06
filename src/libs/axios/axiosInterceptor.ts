import axios from 'axios'
import { env } from '@config/env'
import { logger } from '@libs/logger'

const GRAPHQL_URL = `http://localhost:${env.GRAPHQL_PORT}/graphql`

export const gqlClient = axios.create({
  baseURL: GRAPHQL_URL,
  headers: { 'Content-Type': 'application/json' },
})

// Request interceptor
gqlClient.interceptors.request.use(
  (config) => {
    if (env.NODE_ENV === 'development') {
      const operation = config.data?.query?.trim().split('\n')[0]
      logger.log(`GraphQL: ${operation}`, 'GraphQL')
    }
    return config
  },
  (error) => {
    logger.error(`Request error: ${error.message}`, undefined, 'GraphQL')
    return Promise.reject(error)
  }
)

// Response interceptor
gqlClient.interceptors.response.use(
  (response) => {
    if (response.data.errors?.length) {
      const message = response.data.errors[0].message
      logger.error(`GraphQL error: ${message}`, undefined, 'GraphQL')
      throw new Error(message)
    }
    return response
  },
  (error) => {
    if (error.response) {
      logger.error(`HTTP ${error.response.status}: ${JSON.stringify(error.response.data)}`, undefined, 'GraphQL')
    } else {
      logger.error(`Network error: ${error.message}`, undefined, 'GraphQL')
    }
    return Promise.reject(error)
  }
)

export async function gqlFetch<T>(query: string, variables?: object): Promise<T> {
  const { data } = await gqlClient.post<{ data: T }>('', { query, variables })
  return data.data
}