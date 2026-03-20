import { getRabbitChannel } from './rabbitmq'

type Handler = (message: any) => Promise<void>

export async function consume(queue: string, handler: Handler) {
  const ch = await getRabbitChannel()
  await ch.assertQueue(queue, { durable: true })
  ch.prefetch(1)

  console.log(`👂 Listening on queue: ${queue}`)

  ch.consume(queue, async (msg) => {
    if (!msg) return
    try {
      const content = JSON.parse(msg.content.toString())
      await handler(content)
      ch.ack(msg)
    } catch (err: any) {
      console.error(`❌ Error processing message from ${queue}:`, err.message)
      ch.nack(msg, false, false)
    }
  })
}