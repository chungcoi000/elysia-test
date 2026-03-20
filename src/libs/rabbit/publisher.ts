import { getRabbitChannel } from './rabbitmq'

export async function publish(queue: string, message: object) {
  const ch = await getRabbitChannel()
  await ch.assertQueue(queue, { durable: true })
  ch.sendToQueue(
    queue,
    Buffer.from(JSON.stringify(message)),
    { persistent: true }
  )
  console.log(`📤 Published to ${queue}:`, message)
}