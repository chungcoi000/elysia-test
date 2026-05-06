import { sendMail } from '@libs/mailer/mailer'
import { welcomeTemplate } from '@libs/mailer/template/welcome'
import { publish, consume, QUEUES } from '@libs/rabbit'
import { logger } from '@libs/logger'

export async function registerUsersConsumers() {
  await consume(QUEUES.users.created, async (message) => {
    logger.log(`User created event: ${JSON.stringify(message)}`, 'UsersConsumer')
    await sendMail({
      to: message.data.email,
      subject: 'Chào mừng bạn!',
      html: welcomeTemplate(message.data.name),
    })
  })

  await consume(QUEUES.users.updated, async (message) => {
    logger.log(`User updated event: ${JSON.stringify(message)}`, 'UsersConsumer')
  })

  await consume(QUEUES.users.deleted, async (message) => {
    logger.log(`User deleted event: ${JSON.stringify(message)}`, 'UsersConsumer')
  })
}