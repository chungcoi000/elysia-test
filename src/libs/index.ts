import { testDBConnection } from './db'
import { testRabbitConnection } from './rabbit/rabbitmq'
import { testRedisConnection } from './redis/redis'

export async function connectAll() {
  console.log('🔌 Connecting to services...')
  await Promise.all([
    testDBConnection(),
    testRedisConnection(),
    testRabbitConnection(),
  ])
  console.log('🚀 All services connected!')
}