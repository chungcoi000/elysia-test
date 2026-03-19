import amqp from 'amqplib'
import { env } from '../../config/env'

let channel: amqp.Channel | null = null

export async function getRabbitChannel() {
  if (channel) return channel
  const conn = await amqp.connect(env.RABBITMQ_URL)
  channel = await conn.createChannel()

  conn.on('close', () => {
    console.warn('⚠️ RabbitMQ disconnected, reconnecting...')
    channel = null
    setTimeout(getRabbitChannel, 3000)
  })

  conn.on('error', (err) => {
    console.error('❌ RabbitMQ error:', err.message)
  })

  return channel
}

export async function testRabbitConnection(retries = 5, delay = 3000) {
  for (let i = 1; i <= retries; i++) {
    try {
      await getRabbitChannel()
      console.log('✅ RabbitMQ connected')
      return
    } catch (err: any) {
      console.error(`❌ RabbitMQ connection failed (attempt ${i}/${retries}):`, err.message)
      if (i === retries) {
        console.error('🔴 RabbitMQ max retries reached. Exiting...')
        process.exit(1)
      }
      console.log(`⏳ Retrying in ${delay / 1000}s...`)
      await Bun.sleep(delay)
    }
  }
}

export async function publish(queue: string, message: object) {
  const ch = await getRabbitChannel()
  await ch.assertQueue(queue, { durable: true })
  ch.sendToQueue(queue, Buffer.from(JSON.stringify(message)))
}