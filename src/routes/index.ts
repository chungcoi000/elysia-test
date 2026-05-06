import { Elysia } from 'elysia'
import { usersController } from '@modules/users/users.controller'
import { authController } from '@modules/auth/auth.controller'
import { authMiddleware } from '@modules/auth/auth.middleware'
import { authService } from '@modules/auth/auth.service'
// import { ordersController } from '@modules/orders/orders.controller'

const protectedRoutes = new Elysia()
  .use(authMiddleware)
  .post('/auth/logout', ({ user, accessToken }: any) => authService.logout(accessToken, user.sub))
  .use(usersController)
  // .use(ordersController)

export const router = new Elysia({ prefix: '/api' })
  .use(authController)
  .use(protectedRoutes)
