import postgres from 'postgres'
import { env } from '../config/env'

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
      console.log('✅ DB connected:', result[0])
      return
    } catch (err: any) {
      console.error(`❌ DB connection failed (attempt ${i}/${retries}):`, err.message)
      if (i === retries) {
        console.error('🔴 DB max retries reached. Exiting...')
        process.exit(1)
      }
      console.log(`⏳ Retrying in ${delay / 1000}s...`)
      await Bun.sleep(delay)
    }
  }
}