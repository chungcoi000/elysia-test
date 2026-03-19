import { swagger } from '@elysiajs/swagger'

export const swaggerConfig = swagger({
  path: '/docs',
  documentation: {
    info: {
      title: 'My Service API',
      version: '1.0.0',
      description: 'REST API powered by Elysia + PostGraphile',
    },
    tags: [
      { name: 'Users', description: 'User management' },
      { name: 'Orders', description: 'Order management' },
    ],
  }
})