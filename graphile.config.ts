import type {} from "postgraphile"
import { PostGraphileAmberPreset } from "postgraphile/presets/amber"
import { makePgService } from "postgraphile/adaptors/pg"
import { PostGraphileConnectionFilterPreset } from "postgraphile-plugin-connection-filter"

const preset: GraphileConfig.Preset = {
  extends: [PostGraphileAmberPreset, PostGraphileConnectionFilterPreset],
  pgServices: [
    makePgService({
      connectionString: process.env.DATABASE_URL!,
      schemas: ["public"],
    })
  ],
  grafserv: {
    graphiql: process.env.NODE_ENV === "development",
  },
  schema: {
    connectionFilterComputedColumns: true,
  },
}

export default preset