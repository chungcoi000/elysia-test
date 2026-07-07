function required(key: string): string {
  const value = process.env[key]
  if (!value) {
    process.stderr.write(`Missing required env variable: ${key}\n`)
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
  GOOGLE_CLIENT_ID: required('GOOGLE_CLIENT_ID'),
  GOOGLE_CLIENT_SECRET: required('GOOGLE_CLIENT_SECRET'),
  GITHUB_CLIENT_ID: required('GITHUB_CLIENT_ID'),
  GITHUB_CLIENT_SECRET: required('GITHUB_CLIENT_SECRET'),
  JWT_SECRET: required('JWT_SECRET'),
  SMTP_HOST: required('SMTP_HOST'),
  SMTP_PORT: Number(process.env.SMTP_PORT) || 587,
  SMTP_USER: required('SMTP_USER'),
  SMTP_PASS: required('SMTP_PASS'),
  SMTP_FROM: required('SMTP_FROM'),
  STRINGEE_API_KEY_SID: required('STRINGEE_API_KEY_SID'),
  STRINGEE_API_KEY_SECRET: required('STRINGEE_API_KEY_SECRET'),
  STRINGEE_BRANDNAME: required('STRINGEE_BRANDNAME'),
}