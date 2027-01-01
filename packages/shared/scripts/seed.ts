// Creates the Sheet tabs and fills them once. Safe to run again: it never overwrites rows.
import { loadEnvFile } from "node:process";
import { fileURLToPath } from "node:url";
import { sheetCatalog } from "../src/sheets.ts";

loadEnvFile(fileURLToPath(new URL("../../../apps/admin/.env.local", import.meta.url)));

try {
  console.log(await sheetCatalog({ write: true }).seed());
} catch (error) {
  console.error(error instanceof Error ? error.message : "Seeding failed.");
  process.exitCode = 1;
}
