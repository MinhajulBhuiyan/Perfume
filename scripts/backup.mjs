// Usage: npm run backup. Saves every table and every uploaded picture to a new folder next to the project.
import { existsSync, mkdirSync, writeFileSync, copyFileSync, cpSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { loadEnvFile } from "node:process";
import { fileURLToPath } from "node:url";
import pg from "pg";

const root = fileURLToPath(new URL("..", import.meta.url));
loadEnvFile(join(root, ".env.local"));
loadEnvFile(join(root, "apps/admin/.env.local"));

const stamp = new Date().toISOString().slice(0, 19).replace("T", "_").replaceAll(":", "");
const out = join(homedir(), "Desktop", "Sporshiya-backups", stamp);
if (existsSync(out)) throw new Error(`${out} already exists`);
mkdirSync(join(out, "tables"), { recursive: true });
mkdirSync(join(out, "pictures"));

const url = new URL(process.env.SUPABASE_DB_URL);
url.password = encodeURIComponent(process.env.SUPABASE_DB_PASSWORD);
const db = new pg.Client({ connectionString: url.toString(), ssl: { rejectUnauthorized: false } });
await db.connect();
// One snapshot, so the tables agree with each other.
await db.query("begin isolation level repeatable read read only");
const counts = {};
const { rows: tables } = await db.query("select table_name from information_schema.tables where table_schema = 'public' and table_type = 'BASE TABLE' order by 1");
for (const { table_name: table } of tables) {
  const { rows } = await db.query(`select coalesce(json_agg(t), '[]') as all from public."${table}" t`);
  writeFileSync(join(out, "tables", `${table}.json`), JSON.stringify(rows[0].all, null, 1));
  counts[table] = rows[0].all.length;
}
const { rows: files } = await db.query("select name from storage.objects where bucket_id = 'product-photos' order by name");
await db.query("commit");
await db.end();

// The instructions that built the database.
cpSync(join(root, "supabase"), join(out, "supabase"), { recursive: true });

const missing = [];
let next = 0;
const worker = async () => {
  while (next < files.length) {
    const { name } = files[next++];
    const res = await fetch(`${process.env.SUPABASE_URL}/storage/v1/object/public/product-photos/${name.split("/").map(encodeURIComponent).join("/")}`);
    if (!res.ok) { missing.push(name); continue; }
    mkdirSync(join(out, "pictures", name, ".."), { recursive: true });
    writeFileSync(join(out, "pictures", name), Buffer.from(await res.arrayBuffer()));
  }
};
await Promise.all(Array.from({ length: 6 }, worker));

writeFileSync(join(out, "summary.json"), JSON.stringify({ made: stamp, rows: counts, pictures: files.length - missing.length, missing }, null, 2));
console.log("Saved to", out);
console.log(counts, `pictures ${files.length - missing.length} of ${files.length}`);
if (missing.length) process.exit(1);
