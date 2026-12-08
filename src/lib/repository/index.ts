import type { Pool } from "pg";
import type { Repository } from "@/lib/repository/interface";
import { MemoryRepository } from "@/lib/repository/memory";
import { PostgresRepository } from "@/lib/repository/postgres";

interface DbGlobal {
  __ndRepository?: Repository;
  __ndPool?: Pool;
}

const globalForDb = globalThis as unknown as DbGlobal;

/**
 * Local preview mode.
 *
 * `DEV_MEMORY_REPOSITORY=1` lets the UI run without Postgres during
 * development (`next dev`). It is hard-disabled in any other environment, so a
 * production deployment can never silently fall back to in-memory data.
 */
export function isDevMemoryEnabled(): boolean {
  return (
    process.env.NODE_ENV === "development" &&
    process.env.DEV_MEMORY_REPOSITORY === "1"
  );
}

export function isDatabaseConfigured(): boolean {
  return Boolean(process.env.DATABASE_URL?.trim()) || isDevMemoryEnabled();
}

export function getRepository(): Repository | null {
  if (!globalForDb.__ndRepository) {
    if (process.env.DATABASE_URL?.trim()) {
      globalForDb.__ndRepository = new PostgresRepository(process.env.DATABASE_URL);
    } else if (isDevMemoryEnabled()) {
      globalForDb.__ndRepository = new MemoryRepository();
    }
  }

  return globalForDb.__ndRepository ?? null;
}

export type { Repository };
