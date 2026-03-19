import axios from 'axios'
import { env } from '@config/env'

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
      console.log(`📤 GraphQL:`, operation)
    }
    return config
  },
  (error) => {
    console.error('❌ Request error:', error.message)
    return Promise.reject(error)
  }
)

// Response interceptor
gqlClient.interceptors.response.use(
  (response) => {
    if (response.data.errors?.length) {
      const message = response.data.errors[0].message
      console.error('❌ GraphQL error:', message)
      throw new Error(message)
    }
    return response
  },
  (error) => {
    if (error.response) {
      console.error(`❌ HTTP ${error.response.status}:`, error.response.data)
    } else {
      console.error('❌ Network error:', error.message)
    }
    return Promise.reject(error)
  }
)

export async function gqlFetch<T>(query: string, variables?: object): Promise<T> {
  const { data } = await gqlClient.post<{ data: T }>('', { query, variables })
  return data.data
}