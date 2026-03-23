import { Elysia } from 'elysia'
import { usersController } from '@modules/users/users.controller'
import { authController } from '@modules/auth/auth.controller'
import { authMiddleware } from '@modules/auth/auth.middleware'
// import { ordersController } from '@modules/orders/orders.controller'

export const router = new Elysia({ prefix: '/api' })
  .use(authController)
  .use(authMiddleware)
  .use(usersController)
  // .use(ordersController)