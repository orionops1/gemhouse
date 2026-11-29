import { Pool, neonConfig } from "@neondatabase/serverless";
import { drizzle } from "drizzle-orm/neon-serverless";
import ws from "ws";
import * as schema from "./schema";

function createTransactionalDatabase() {
  const url=process.env.DATABASE_URL;
  if(!url) throw new Error("DATABASE_URL is not configured.");
  neonConfig.webSocketConstructor=ws;
  const pool=new Pool({connectionString:url,max:1});
  return drizzle(pool,{schema});
}

type TransactionalDatabase=ReturnType<typeof createTransactionalDatabase>;
let database:TransactionalDatabase|null=null;

export function getTransactionalDb() {
  if(!database) database=createTransactionalDatabase();
  return database;
}
