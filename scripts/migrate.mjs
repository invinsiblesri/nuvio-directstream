import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import { Client } from "pg";
import { safeHost, sslConfigFor } from "./db-ssl.mjs";

const connectionString = process.env.DATABASE_URL;

if (!connectionString) {
  console.error("DATABASE_URL is not set.");
  console.error("Copy .env.example to .env and add your Postgres connection string.");
  process.exit(1);
}

const migrationsDir = path.join(process.cwd(), "migrations");
const client = new Client({
  connectionString,
  ssl: sslConfigFor(connectionString),
  application_name: "nuvio-directstream-migrate",
});

try {
  await client.connect();
  console.log(`Connected to ${safeHost(connectionString)}`);

  await client.query(`
    create table if not exists schema_migrations (
      name text primary key,
      applied_at timestamptz not null default now()
    )
  `);

  const files = (await readdir(migrationsDir))
    .filter((name) => name.endsWith(".sql"))
    .sort();

  for (const file of files) {
    const already = await client.query(
      "select 1 from schema_migrations where name = $1",
      [file],
    );
    if (already.rowCount) {
      console.log(`skip ${file}`);
      continue;
    }

    const sql = await readFile(path.join(migrationsDir, file), "utf8");
    console.log(`apply ${file}`);
    await client.query("begin");
    try {
      await client.query(sql);
      await client.query("insert into schema_migrations (name) values ($1)", [file]);
      await client.query("commit");
    } catch (error) {
      await client.query("rollback");
      throw error;
    }
  }

  console.log("Migrations complete.");
} catch (error) {
  console.error("Migration failed.");
  console.error(error instanceof Error ? error.message : String(error));
  process.exitCode = 1;
} finally {
  await client.end().catch(() => undefined);
}
