// Usage: npm run db:setup            runs the migration files that have not run yet
//        npm run db:setup -- --check tries them and then undoes everything
// Reads SUPABASE_DB_URL and SUPABASE_DB_PASSWORD from .env.local in the root (ignored by Git).
import { readdirSync, readFileSync } from "node:fs";
import { loadEnvFile } from "node:process";
import pg from "pg";

const file = (path) => new URL(`../${path}`, import.meta.url);
loadEnvFile(file(".env.local"));

const { SUPABASE_DB_URL: url, SUPABASE_DB_PASSWORD: password } = process.env;
if (!url || !password) {
  console.error("Set SUPABASE_DB_URL and SUPABASE_DB_PASSWORD in .env.local first.");
  process.exit(1);
}
const check = process.argv.includes("--check");

const client = new pg.Client({
  connectionString: url.replace("[YOUR-PASSWORD]", encodeURIComponent(password)),
  ssl: { rejectUnauthorized: false },
});

try {
  await client.connect();
  // All or nothing: if one file fails, nothing changes.
  await client.query("begin");
  const { rows: [{ old }] } = await client.query("select to_regclass('public.products') is not null as old");
  await client.query("create schema if not exists internal");
  await client.query("create table if not exists internal.migrations (name text primary key, ran_at timestamptz not null default now())");
  // This database was made before migrations were counted.
  if (old) await client.query("insert into internal.migrations (name) values ('0001_start.sql') on conflict do nothing");
  const ran = new Set((await client.query("select name from internal.migrations")).rows.map((r) => r.name));
  const todo = readdirSync(file("supabase/migrations")).filter((f) => f.endsWith(".sql") && !ran.has(f)).sort();
  for (const name of todo) {
    await client.query(readFileSync(file(`supabase/migrations/${name}`), "utf8"));
    await client.query("insert into internal.migrations (name) values ($1)", [name]);
    console.log(`${check ? "Tried" : "Ran"} ${name}`);
  }
  const { rows } = await client.query("select count(*)::int as n from public.products");
  await client.query(check ? "rollback" : "commit");
  console.log(check ? "Check passed. Nothing was changed." : `Done. ${todo.length || "No"} new migration files. The database has ${rows[0].n} products.`);
} catch (error) {
  console.error(`Failed, nothing was changed: ${error.message}${error.where ? `\n${error.where}` : ""}`);
  process.exitCode = 1;
} finally {
  await client.end();
}
