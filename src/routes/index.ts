import { Elysia } from 'elysia'
import { usersController } from '@modules/users/users.controller'
// import { ordersController } from '@modules/orders/orders.controller'

export const router = new Elysia({ prefix: '/api' })
  .use(usersController)
  // .use(ordersController)