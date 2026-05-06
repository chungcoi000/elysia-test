import { registerUsersConsumers } from '@modules/users/users.consumer'
import { logger } from '@libs/logger'
// import { registerOrdersConsumers } from '@modules/orders/orders.consumer'

export async function registerAllConsumers() {
  await Promise.all([
    registerUsersConsumers(),
    // registerOrdersConsumers(),
  ])
  logger.log('All consumers registered!', 'Consumer')
}