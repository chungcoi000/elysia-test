import amqp from 'amqplib'
import { env } from '../../config/env'
import { logger } from '../logger'

let channel: amqp.Channel | null = null

export async function getRabbitChannel() {
  if (channel) return channel
  const conn = await amqp.connect(env.RABBITMQ_URL)
  channel = await conn.createChannel()

  conn.on('close', () => {
    logger.warn('RabbitMQ disconnected, reconnecting...', 'RabbitMQ')
    channel = null
    setTimeout(getRabbitChannel, 3000)
  })

  conn.on('error', (err) => {
    logger.error(`RabbitMQ error: ${err.message}`, undefined, 'RabbitMQ')
  })

  return channel
}

export async function testRabbitConnection(retries = 5, delay = 3000) {
  for (let i = 1; i <= retries; i++) {
    try {
      await getRabbitChannel()
      logger.log('RabbitMQ connected', 'RabbitMQ')
      return
    } catch (err: any) {
      logger.error(`RabbitMQ connection failed (attempt ${i}/${retries}): ${err.message}`, undefined, 'RabbitMQ')
      if (i === retries) {
        logger.error('RabbitMQ max retries reached. Exiting...', undefined, 'RabbitMQ')
        process.exit(1)
      }
      logger.log(`Retrying in ${delay / 1000}s...`, 'RabbitMQ')
      await Bun.sleep(delay)
    }
  }
}

export async function publish(queue: string, message: object) {
  const ch = await getRabbitChannel()
  await ch.assertQueue(queue, { durable: true })
  ch.sendToQueue(queue, Buffer.from(JSON.stringify(message)))
}