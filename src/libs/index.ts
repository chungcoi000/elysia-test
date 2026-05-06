import { testDBConnection } from './db'
import { testRabbitConnection } from './rabbit/rabbitmq'
import { testRedisConnection } from './redis/redis'
import { logger } from '@libs/logger'

export async function connectAll() {
  logger.log('Connecting to services...', 'Bootstrap')
  await Promise.all([
    testDBConnection(),
    testRedisConnection(),
    testRabbitConnection(),
  ])
  logger.log('All services connected!', 'Bootstrap')
}