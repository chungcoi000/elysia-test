function required(key: string): string {
  const value = process.env[key]
  if (!value) {
    console.error(`❌ Missing required env variable: ${key}`)
    process.exit(1)
  }
  return value
}

export const env = {
  DATABASE_URL: required('DATABASE_URL'),
  REDIS_URL: required('REDIS_URL'),
  RABBITMQ_URL: required('RABBITMQ_URL'),
  PORT: Number(process.env.PORT) || 3000,
  NODE_ENV: process.env.NODE_ENV || 'development',
	GRAPHQL_PORT: Number(process.env.GRAPHQL_PORT) || 4000,
}