import type {} from "postgraphile"
import { PostGraphileAmberPreset } from "postgraphile/presets/amber"
import { makePgService } from "postgraphile/adaptors/pg"

const preset: GraphileConfig.Preset = {
  extends: [PostGraphileAmberPreset],
  pgServices: [
    makePgService({
      connectionString: process.env.DATABASE_URL!,
      schemas: ["public"],
    })
  ],
  grafserv: {
    graphiql: process.env.NODE_ENV === "development",
  },
}

export default preset