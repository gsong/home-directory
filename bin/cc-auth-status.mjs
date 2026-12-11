#!/usr/bin/env node

import { execSync } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";

const CONFIG_FILE = join(
  homedir(),
  ".config",
  "cc-auth-status",
  "accounts.json",
);
const CACHE_DIR = join(homedir(), ".cache", "cc-auth-status");
// One cache per CLAUDE_CONFIG_DIR: each config dir holds its own login.
const CACHE_FILE = join(CACHE_DIR, cacheName(process.env.CLAUDE_CONFIG_DIR));
const CACHE_TTL = 60_000; // 60 seconds

const flags = {
  debug: process.argv.includes("--debug"),
  forceRefresh: process.argv.includes("--force-refresh"),
};

function debug(...args) {
  if (flags.debug) console.error(...args);
}

const ANSI_COLORS = {
  black: 30,
  red: 31,
  green: 32,
  yellow: 33,
  blue: 34,
  magenta: 35,
  cyan: 36,
  white: 37,
  brightBlack: 90,
  brightRed: 91,
  brightGreen: 92,
  brightYellow: 93,
  brightBlue: 94,
  brightMagenta: 95,
  brightCyan: 96,
  brightWhite: 97,
};

function colorize(text, colorName) {
  const code = ANSI_COLORS[colorName];
  if (code == null) return text;
  return `\x1b[${code}m${text}\x1b[0m`;
}

function cacheName(configDir) {
  if (!configDir) return "status.json";
  const hash = createHash("sha256")
    .update(configDir.normalize("NFC"))
    .digest("hex")
    .slice(0, 8);
  return `status-${hash}.json`;
}

// Under ccp, the profile's own label and color win, and a login to the wrong
// org shows a warning. Without ccp, accounts.json maps the org to a label.
function describe(status) {
  const ccpLabel = process.env.CCP_LABEL;
  if (ccpLabel) {
    const text = colorize(ccpLabel, process.env.CCP_COLOR);
    const expected = process.env.CCP_EXPECTED_ORG;
    if (expected && status.orgId !== expected) {
      const actual = status.orgName || status.orgId || "?";
      return `${text} ${colorize(`⚠ logged in to ${actual}`, "brightRed")}`;
    }
    return text;
  }
  const entry = loadAccountMap()[status.orgId];
  return colorize(entry?.label || status.orgName || "?", entry?.color);
}

function readCache() {
  try {
    const cache = JSON.parse(readFileSync(CACHE_FILE, "utf8"));
    if (Date.now() - cache.timestamp < CACHE_TTL) {
      debug("Cache hit");
      return cache.data;
    }
    debug("Cache expired");
    return null;
  } catch {
    return null;
  }
}

function writeCache(data) {
  try {
    mkdirSync(CACHE_DIR, { recursive: true });
    writeFileSync(CACHE_FILE, JSON.stringify({ timestamp: Date.now(), data }));
  } catch {}
}

function loadAccountMap() {
  try {
    return JSON.parse(readFileSync(CONFIG_FILE, "utf8"));
  } catch {
    debug("No accounts config found at", CONFIG_FILE);
    return {};
  }
}

function getAuthStatus() {
  try {
    // Unset ANTHROPIC_API_KEY so claude reports OAuth identity, not API key auth
    const env = { ...process.env };
    delete env.ANTHROPIC_API_KEY;
    const output = execSync("claude auth status", {
      encoding: "utf8",
      timeout: 5000,
      env,
      stdio: ["pipe", "pipe", "ignore"],
    }).trim();
    return JSON.parse(output);
  } catch (err) {
    debug("Failed to get auth status:", err.message);
    return null;
  }
}

try {
  let status = flags.forceRefresh ? null : readCache();

  if (!status) {
    status = getAuthStatus();
    if (status) writeCache(status);
  }

  if (!status?.loggedIn) {
    process.stdout.write("?");
    process.exit(0);
  }

  debug("Auth status:", JSON.stringify(status, null, 2));

  process.stdout.write(describe(status));
} catch {
  process.stdout.write("?");
}
