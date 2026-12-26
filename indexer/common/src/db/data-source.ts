import { DataSource } from "typeorm";
import { loadIndexerConfig } from "../config/index.js";

export const AppDataSource = new DataSource({
  type: "postgres",
  url: loadIndexerConfig().databaseUrl,
  synchronize: false,
  logging: true,
  entities: [`${__dirname}/../entities/*.ts`],
  migrations: [`${__dirname}/../migrations/*.ts`],
});
