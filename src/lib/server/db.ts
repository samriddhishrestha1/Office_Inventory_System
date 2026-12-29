import mysql, { type Pool, type PoolConnection } from "mysql2/promise";
import { env } from "node:process";

let pool: Pool | undefined;

/** Lazily create one connection pool per server process. Never import this from browser code. */
export function getDb(): Pool {
  if (typeof window !== "undefined") throw new Error("The MySQL connection is server-only");
  if (!pool) {
    const required = ["DATABASE_HOST", "DATABASE_NAME", "DATABASE_USER", "DATABASE_PASSWORD"] as const;
    for (const key of required) {
      if (!process.env[key]) throw new Error(`Missing required environment variable: ${key}`);
    }
    pool = mysql.createPool({
      host: env.DATABASE_HOST,
      port: Number(process.env.DATABASE_PORT ?? 3306),
      database: process.env.DATABASE_NAME,
      user: process.env.DATABASE_USER,
      password: process.env.DATABASE_PASSWORD,
      waitForConnections: true,
      connectionLimit: 10,
      queueLimit: 0,
      charset: "utf8mb4",
      timezone: "Z",
      decimalNumbers: true,
    });
  }
  return pool;
}

export async function withTransaction<T>(work: (connection: PoolConnection) => Promise<T>): Promise<T> {
  const connection = await getDb().getConnection();
  try {
    await connection.beginTransaction();
    const result = await work(connection);
    await connection.commit();
    return result;
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }
}
