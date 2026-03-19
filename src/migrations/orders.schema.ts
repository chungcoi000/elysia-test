import { pgTable, serial, integer, numeric, text, timestamp } from 'drizzle-orm/pg-core'
import { users } from './users.schema'

export const orders = pgTable('orders', {
  id: serial('id').primaryKey(),
  userId: integer('user_id').references(() => users.id),
  total: numeric('total', { precision: 10, scale: 2 }).notNull(),
  status: text('status').default('pending'),
  createdAt: timestamp('created_at').defaultNow(),
})