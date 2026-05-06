import postgres from 'postgres'
import { env } from '../config/env'
import { logger } from './logger'

export const sql = postgres(env.DATABASE_URL, {
  max: 10,
  idle_timeout: 20,
  connect_timeout: 10,
  onnotice: () => {},
})

export async function testDBConnection(retries = 5, delay = 3000) {
  for (let i = 1; i <= retries; i++) {
    try {
      const result = await sql`SELECT current_database(), current_schema()`
      logger.log(`DB connected: ${JSON.stringify(result[0])}`, 'Database')
      return
    } catch (err: any) {
      logger.error(`DB connection failed (attempt ${i}/${retries}): ${err.message}`, undefined, 'Database')
      if (i === retries) {
        logger.error('DB max retries reached. Exiting...', undefined, 'Database')
        process.exit(1)
      }
      logger.log(`Retrying in ${delay / 1000}s...`, 'Database')
      await Bun.sleep(delay)
    }
  }
}