import { createServerFn } from "@tanstack/react-start";
import { env } from "node:process";
import { getDb } from "./db";

/** A safe local-development check; it never returns credentials or query data. */
export const checkDatabaseConnection = createServerFn({ method: "GET" }).handler(async () => {
  if (env.NODE_ENV === "production") {
    throw new Error("The database diagnostic is available only during local development.");
  }

  const [rows] = await getDb().query("SELECT DATABASE() AS databaseName");
  const first = (rows as Array<{ databaseName?: string }>)[0];

  return {
    connected: true,
    database: first?.databaseName ?? "connected",
  };
});
