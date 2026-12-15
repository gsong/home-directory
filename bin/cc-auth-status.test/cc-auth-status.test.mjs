import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { chmodSync, mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

const SCRIPT = join(
  dirname(fileURLToPath(import.meta.url)),
  "..",
  "cc-auth-status.mjs",
);

test("without ccp, the org name shows even when accounts.json maps it", () => {
  const out = run({}, { writeAccounts: true });
  assert.equal(out, "Acme Org");
});

test("under ccp, the profile label shows in its color", () => {
  const out = run({ CCP_LABEL: "work", CCP_COLOR: "green" });
  assert.equal(out, "\x1b[32mwork\x1b[0m");
});

test("under ccp, a login to another org shows a warning", () => {
  const out = run({ CCP_LABEL: "work", CCP_EXPECTED_ORG: "org-other" });
  assert.equal(out, "work \x1b[91m⚠ logged in to Acme Org\x1b[0m");
});

// Runs the script with a fake `claude` on PATH and a temp HOME, so the real
// login and caches are never touched.
function run(env, { writeAccounts = false } = {}) {
  const home = mkdtempSync(join(tmpdir(), "cc-auth-status-"));
  const binDir = join(home, "bin");
  mkdirSync(binDir);
  const status = { loggedIn: true, orgId: "org-acme", orgName: "Acme Org" };
  const fakeClaude = join(binDir, "claude");
  writeFileSync(fakeClaude, `#!/bin/sh\necho '${JSON.stringify(status)}'\n`);
  chmodSync(fakeClaude, 0o755);
  if (writeAccounts) {
    const configDir = join(home, ".config", "cc-auth-status");
    mkdirSync(configDir, { recursive: true });
    writeFileSync(
      join(configDir, "accounts.json"),
      JSON.stringify({ "org-acme": { label: "Mapped", color: "red" } }),
    );
  }
  const base = { ...process.env };
  for (const key of ["CCP_LABEL", "CCP_COLOR", "CCP_EXPECTED_ORG"]) {
    delete base[key];
  }
  return execFileSync(process.execPath, [SCRIPT, "--force-refresh"], {
    encoding: "utf8",
    env: {
      ...base,
      HOME: home,
      PATH: `${binDir}:${process.env.PATH}`,
      ...env,
    },
  });
}
