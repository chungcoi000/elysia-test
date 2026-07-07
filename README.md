# test-project

Bun + TypeScript backend with two runtime surfaces:

- REST API via [Elysia](https://elysiajs.com/) (`src/index.ts`)
- GraphQL API via [PostGraphile](https://www.graphile.org/postgraphile/) (`graphql-server.ts`)

The REST app does not talk to PostgreSQL directly for user CRUD. Instead, the service layer calls GraphQL repository adapters in `src/graphql/users/*`, which send requests to the GraphQL server.

## Local infra

```bash
docker compose up -d
```

Starts:

- PostgreSQL on `5433 -> 5432`
- Redis on `6379`
- RabbitMQ on `5672`
- RabbitMQ management UI on `15672`

## Development

```bash
# Start both REST API and GraphQL server
bun run dev

# Start only REST API
bun run dev:elysia

# Start only GraphQL server
bun run dev:graphql
```

REST API listens on `http://localhost:3000` (routes under `/api`, Swagger UI at `/docs`).

GraphQL server listens on `http://localhost:4000` (`/graphql`, GraphiQL at `/graphiql` in development).

## Database

```bash
# Generate Drizzle migration files
bun run generate

# Apply migrations
bun run migrate
```

## Quality checks

```bash
# Static type checking
bun run typecheck

# Tests
bun run test

# Type checking + tests
bun run check
```

## Environment variables

Validated in `src/config/env.ts`.

Required:

```bash
DATABASE_URL
REDIS_URL
RABBITMQ_URL
GOOGLE_CLIENT_ID
GOOGLE_CLIENT_SECRET
GITHUB_CLIENT_ID
GITHUB_CLIENT_SECRET
JWT_SECRET
SMTP_HOST
SMTP_USER
SMTP_PASS
SMTP_FROM
TWILIO_ACCOUNT_SID
TWILIO_AUTH_TOKEN
TWILIO_VERIFY_SERVICE_SID
```

Optional (with defaults):

```bash
PORT=3000
GRAPHQL_PORT=4000
NODE_ENV=development
SMTP_PORT=587
```
