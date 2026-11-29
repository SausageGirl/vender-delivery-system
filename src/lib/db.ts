import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import { PGlite } from "@electric-sql/pglite";
import pg from "pg";

export type QueryFn = <T = Record<string, unknown>>(
  text: string,
  params?: unknown[],
) => Promise<T[]>;

const globalForDb = globalThis as unknown as {
  __tubTrackerPgPool?: pg.Pool;
  __tubTrackerPglite?: Promise<PGlite>;
};

function getDatabaseUrl(): string {
  return process.env.DATABASE_URL?.trim() ?? "";
}

function getPool(): pg.Pool {
  const url = getDatabaseUrl();
  if (!globalForDb.__tubTrackerPgPool) {
    globalForDb.__tubTrackerPgPool = new pg.Pool({
      connectionString: url,
      max: 5,
    });
  }
  return globalForDb.__tubTrackerPgPool;
}

async function startLocal(): Promise<PGlite> {
  const db = new PGlite();
  const migrationsDir = path.join(process.cwd(), "migrations");
  const files = (await readdir(migrationsDir).catch(() => []))
    .filter((f) => f.endsWith(".sql"))
    .sort();
  for (const file of files) {
    const content = await readFile(path.join(migrationsDir, file), "utf8");
    await db.exec(content);
  }
  return db;
}

async function getLocalDb(): Promise<PGlite> {
  if (!globalForDb.__tubTrackerPglite) {
    globalForDb.__tubTrackerPglite = startLocal().catch((error: unknown) => {
      globalForDb.__tubTrackerPglite = undefined;
      throw error;
    });
  }
  return globalForDb.__tubTrackerPglite;
}

export async function sql<T = Record<string, unknown>>(
  text: string,
  params: unknown[] = [],
): Promise<T[]> {
  if (getDatabaseUrl() !== "") {
    const result = await getPool().query(text, params);
    return result.rows as T[];
  }
  const db = await getLocalDb();
  const result = await db.query<T>(text, params);
  return result.rows;
}

export async function withTransaction<R>(
  fn: (query: QueryFn) => Promise<R>,
): Promise<R> {
  if (getDatabaseUrl() !== "") {
    const client = await getPool().connect();
    try {
      await client.query("BEGIN");
      const query: QueryFn = async <T = Record<string, unknown>>(
        text: string,
        params: unknown[] = [],
      ): Promise<T[]> => {
        const res = await client.query(text, params);
        return res.rows as T[];
      };
      const result = await fn(query);
      await client.query("COMMIT");
      return result;
    } catch (error) {
      await client.query("ROLLBACK").catch(() => {});
      throw error;
    } finally {
      client.release();
    }
  }

  const db = await getLocalDb();
  return db.transaction(async (tx) => {
    const query: QueryFn = async <T = Record<string, unknown>>(
      text: string,
      params: unknown[] = [],
    ): Promise<T[]> => {
      const res = await tx.query<T>(text, params);
      return res.rows;
    };
    return fn(query);
  });
}
