import 'dotenv/config'
import { postgraphile } from 'postgraphile'
import { grafserv } from 'postgraphile/grafserv/node'
import { createServer } from 'node:http'
import preset from './graphile.config.ts'

const pgl = postgraphile(preset)
const serv = pgl.createServ(grafserv)
const server = createServer()

await serv.addTo(server)

const PORT = Number(process.env.GRAPHQL_PORT) || 4000

server.listen(PORT, () => {
  console.log(`🔮 GraphQL at http://localhost:${PORT}/graphql`)
  console.log(`🔮 GraphiQL at http://localhost:${PORT}/graphiql`)
})