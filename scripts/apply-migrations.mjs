#!/usr/bin/env node
/**
 * One-off: apply the latest migrations to the linked Supabase project via the
 * Management API query endpoint (used when the Supabase CLI isn't reachable).
 *
 * Enum `ADD VALUE` statements are run first, each on its own, so the new values
 * are committed before any later statement references them.
 *
 * Reads SUPABASE_PROJECT_ID + SUPABASE_ACCESS_TOKEN from .env (like the
 * email:* scripts). Idempotent: uses IF NOT EXISTS / CREATE OR REPLACE.
 */
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");

try {
  for (const line of readFileSync(join(root, ".env"), "utf8").split("\n")) {
    const m = line.match(/^\s*([A-Za-z0-9_]+)\s*=\s*(.*?)\s*$/);
    if (m && process.env[m[1]] === undefined) {
      process.env[m[1]] = m[2].replace(/^["']|["']$/g, "");
    }
  }
} catch {
  /* rely on environment */
}

const ref = process.env.SUPABASE_PROJECT_ID;
const token = process.env.SUPABASE_ACCESS_TOKEN;
if (!ref || !token) {
  console.error("Missing SUPABASE_PROJECT_ID or SUPABASE_ACCESS_TOKEN in .env");
  process.exit(1);
}

const FILES = [
  "20260808100000_needs_revision_status.sql",
  "20260808110000_lifecycle_status_history.sql",
  "20260808120000_progress_update_review_thread.sql",
  "20260808130000_decline_action.sql",
];

async function run(query, label) {
  const res = await fetch(`https://api.supabase.com/v1/projects/${ref}/database/query`, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    body: JSON.stringify({ query }),
  });
  const text = await res.text();
  if (!res.ok) {
    console.error(`✗ ${label} -> ${res.status} ${text}`);
    process.exit(1);
  }
  console.log(`✓ ${label}`);
}

const addValueRe = /ALTER TYPE[^;]*ADD VALUE[^;]*;/gi;

// Pass 1: every ADD VALUE, each in its own request.
for (const file of FILES) {
  const sql = readFileSync(join(root, "supabase/migrations", file), "utf8");
  for (const stmt of sql.match(addValueRe) ?? []) {
    await run(stmt, `${file} :: ${stmt.trim()}`);
  }
}

// Pass 2: the rest of each file (ADD VALUE lines removed).
for (const file of FILES) {
  const sql = readFileSync(join(root, "supabase/migrations", file), "utf8");
  const rest = sql.replace(addValueRe, "").trim();
  const meaningful = rest
    .split("\n")
    .filter((l) => l.trim() && !l.trim().startsWith("--"))
    .join("\n")
    .trim();
  if (meaningful) await run(rest, `${file} (body)`);
}

console.log("\nAll migrations applied.");
