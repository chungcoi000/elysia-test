import { Elysia } from 'elysia'
import { cors } from '@elysiajs/cors'
import { connectAll } from './libs'
import { env } from '@config/env'
import { errorHandler } from '@libs/error-handler'
import { swaggerConfig } from '@libs/swagger/swagger'
import { router } from './routes'
import { rateLimitPlugin } from '@libs/rate-limit-plugin'

await connectAll()

const app = new Elysia()
  .use(cors())
  .use(swaggerConfig)
  .use(errorHandler)
  .use(rateLimitPlugin({ limit: 5, window: 60 }))
  .use(router)
  .listen(env.PORT)

console.log(`🦊 Elysia at http://localhost:${env.PORT}`)
console.log(`📖 Swagger at http://localhost:${env.PORT}/docs`)