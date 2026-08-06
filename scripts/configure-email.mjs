#!/usr/bin/env node
/**
 * Configure Supabase Auth: SMTP provider + redirect/site URLs.
 *
 *   node scripts/configure-email.mjs resend     # send auth emails via Resend
 *   node scripts/configure-email.mjs supabase   # clear SMTP -> built-in mailer
 *
 * On every run it also applies the auth redirect URLs (needed for
 * password-reset and signup-confirmation links to return to the app) when the
 * APP_SITE_URL / APP_REDIRECT_URLS vars are present.
 *
 * Reads from .env (or the environment):
 *   SUPABASE_PROJECT_ID       - target project ref
 *   SUPABASE_ACCESS_TOKEN     - Supabase personal access token (sbp_...)
 *   RESEND_API_KEY            - Resend API key (used as the SMTP password)
 *   RESEND_FROM               - verified sender address, e.g. no-reply@yourdomain
 *   RESEND_FROM_NAME          - optional display name (default "Haryana CER Portal")
 *   APP_SITE_URL              - optional; the auth Site URL (e.g. the prod origin)
 *   APP_REDIRECT_URLS         - optional; comma-separated allow list (supports ** wildcards)
 */
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");

// Minimal .env loader (does not override already-set env vars).
try {
  for (const line of readFileSync(join(root, ".env"), "utf8").split("\n")) {
    const m = line.match(/^\s*([A-Za-z0-9_]+)\s*=\s*(.*?)\s*$/);
    if (m && process.env[m[1]] === undefined) {
      process.env[m[1]] = m[2].replace(/^["']|["']$/g, "");
    }
  }
} catch {
  /* no .env file — rely on the environment */
}

const mode = process.argv[2] || "resend";
const ref = process.env.SUPABASE_PROJECT_ID;
const token = process.env.SUPABASE_ACCESS_TOKEN;

if (!ref) fail("SUPABASE_PROJECT_ID is not set (.env or environment).");
if (!token) fail("SUPABASE_ACCESS_TOKEN is not set. Export it or add it to .env.");

let body;
if (mode === "resend") {
  const key = process.env.RESEND_API_KEY;
  const from = process.env.RESEND_FROM;
  if (!key) fail("RESEND_API_KEY is not set in .env.");
  if (!from) fail("RESEND_FROM is not set in .env (the verified sender address).");
  body = {
    external_email_enabled: true,
    smtp_host: "smtp.resend.com",
    smtp_port: "465",
    smtp_user: "resend",
    smtp_pass: key,
    smtp_sender_name: process.env.RESEND_FROM_NAME || "Haryana CER Portal",
    smtp_admin_email: from,
  };
} else if (mode === "supabase") {
  // Empty strings clear the custom SMTP -> Supabase's built-in (rate-limited) mailer.
  body = {
    smtp_host: "",
    smtp_port: "",
    smtp_user: "",
    smtp_pass: "",
    smtp_sender_name: "",
    smtp_admin_email: "",
  };
} else {
  fail(`Unknown mode "${mode}". Use "resend" or "supabase".`);
}

// Redirect / site URLs — applied on every run so reset & confirmation links
// return to the app. Only sent when the corresponding var is set.
if (process.env.APP_SITE_URL) body.site_url = process.env.APP_SITE_URL;
if (process.env.APP_REDIRECT_URLS) {
  body.uri_allow_list = process.env.APP_REDIRECT_URLS.split(",")
    .map((u) => u.trim())
    .filter(Boolean)
    .join(",");
}

// Password-reset email: link straight to /reset-password carrying a token_hash
// the app verifies with an explicit verifyOtp() call. This survives email link
// prefetching/scanning that would otherwise consume the default single-use link.
body.mailer_subjects_recovery = "Reset your Haryana CER Portal password";
body.mailer_templates_recovery_content = [
  "<h2>Reset your password</h2>",
  "<p>Click the link below to set a new password for the Haryana CER Portal.</p>",
  '<p><a href="{{ .RedirectTo }}?token_hash={{ .TokenHash }}&type=recovery">Reset password</a></p>',
  "<p>If you didn't request this, you can safely ignore this email.</p>",
].join("\n");

const res = await fetch(`https://api.supabase.com/v1/projects/${ref}/config/auth`, {
  method: "PATCH",
  headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
  body: JSON.stringify(body),
});

if (!res.ok) {
  fail(`Supabase API ${res.status}: ${await res.text()}`);
}
console.log(
  mode === "resend"
    ? `Auth email configured to send via Resend as "${process.env.RESEND_FROM}".`
    : "Auth email reset to the built-in Supabase mailer.",
);
if (body.uri_allow_list) console.log(`Redirect allow list: ${body.uri_allow_list}`);
if (body.site_url) console.log(`Site URL: ${body.site_url}`);

function fail(msg) {
  console.error(`configure-email: ${msg}`);
  process.exit(1);
}
