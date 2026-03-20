import { publish, consume, QUEUES } from '@libs/rabbit'

export async function registerUsersConsumers() {
  await consume(QUEUES.users.created, async (message) => {
    console.log('📨 User created event:', message)
    // xử lý logic ở đây — gửi email, sync service khác...
  })

  await consume(QUEUES.users.updated, async (message) => {
    console.log('📨 User updated event:', message)
  })

  await consume(QUEUES.users.deleted, async (message) => {
    console.log('📨 User deleted event:', message)
  })
}