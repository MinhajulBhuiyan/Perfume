// Usage: npm run setup-env -- <service-account-key.json> <sheet-id>
// Writes both apps' .env.local files. Prints no values.
import { chmodSync, existsSync, readFileSync, writeFileSync } from "node:fs";
import { randomBytes } from "node:crypto";
import { fileURLToPath } from "node:url";
import { parseEnv } from "node:util";

const [keyFile, sheetId] = process.argv.slice(2);
if (!keyFile || !sheetId) {
  console.error("Usage: npm run setup-env -- <service-account-key.json> <sheet-id>");
  process.exit(1);
}

let key;
try {
  key = JSON.parse(readFileSync(keyFile, "utf8"));
} catch {
  console.error("Could not read the key file."); // never show its contents
  process.exit(1);
}

const google = {
  GOOGLE_SHEET_ID: sheetId,
  GOOGLE_SERVICE_ACCOUNT_EMAIL: key.client_email,
  GOOGLE_PRIVATE_KEY: key.private_key,
};

const write = (app, values) => {
  const file = fileURLToPath(new URL(`../apps/${app}/.env.local`, import.meta.url));
  const old = existsSync(file) ? parseEnv(readFileSync(file, "utf8")) : {};
  // Keep what is already set, such as your password.
  const all = { ...old, ...Object.fromEntries(Object.entries(values).map(([k, v]) => [k, v.keep && old[k] !== undefined ? old[k] : (v.value ?? v)])) };
  const line = ([k, v]) => (k === "GOOGLE_PRIVATE_KEY" ? `${k}="${v.replace(/\r?\n/g, "\\n")}"` : `${k}='${v}'`);
  writeFileSync(file, Object.entries(all).map(line).join("\n") + "\n", { mode: 0o600 });
  chmodSync(file, 0o600);
  console.log(`Wrote apps/${app}/.env.local`);
};

write("store", google);
write("admin", {
  ...google,
  ADMIN_PASSWORD: { keep: true, value: "" },
  SESSION_SECRET: { keep: true, value: randomBytes(32).toString("hex") },
  STORE_URL: { keep: true, value: "http://localhost:3000" },
});
