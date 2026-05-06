import { getRabbitChannel } from './rabbitmq'
import { logger } from '@libs/logger'

type Handler = (message: any) => Promise<void>

export async function consume(queue: string, handler: Handler) {
  const ch = await getRabbitChannel()
  await ch.assertQueue(queue, { durable: true })
  ch.prefetch(1)

  logger.log(`Listening on queue: ${queue}`, 'RabbitMQ')

  ch.consume(queue, async (msg) => {
    if (!msg) return
    try {
      const content = JSON.parse(msg.content.toString())
      await handler(content)
      ch.ack(msg)
    } catch (err: any) {
      logger.error(`Error processing message from ${queue}: ${err.message}`, undefined, 'RabbitMQ')
      ch.nack(msg, false, false)
    }
  })
}