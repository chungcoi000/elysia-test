import { Elysia } from 'elysia'
import { cors } from '@elysiajs/cors'
import { connectAll } from './libs'
import { env } from '@config/env'
import { errorHandler } from '@libs/error-handler'
import { swaggerConfig } from '@libs/swagger/swagger'
import { router } from './routes'
import { rateLimitPlugin } from '@libs/rate-limit-plugin'
import { registerAllConsumers } from './consumer'
import { logger } from 'elysia-logger'

await connectAll()
await registerAllConsumers()

const app = new Elysia()
  .use(cors())
  .use(logger())
  .use(swaggerConfig)
  .use(errorHandler)
  .use(rateLimitPlugin({ limit: 5, window: 60 }))
  .use(router)
  .listen(env.PORT)

import { logger as appLogger } from '@libs/logger'
appLogger.log(`Elysia at http://localhost:${env.PORT}`, 'Bootstrap')
appLogger.log(`Swagger at http://localhost:${env.PORT}/docs`, 'Bootstrap')