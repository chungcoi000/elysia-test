import { getRabbitChannel } from './rabbitmq'
import { logger } from '@libs/logger'

export async function publish(queue: string, message: object) {
  const ch = await getRabbitChannel()
  await ch.assertQueue(queue, { durable: true })
  ch.sendToQueue(
    queue,
    Buffer.from(JSON.stringify(message)),
    { persistent: true }
  )
  logger.log(`Published to ${queue}: ${JSON.stringify(message)}`, 'RabbitMQ')
}