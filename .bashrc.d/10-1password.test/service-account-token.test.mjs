// Sources 10-1password.bash in a clean bash with a throwaway HOME. A fake
// `security` on PATH stands in for the macOS keychain: it logs each call and
// prints the token, or exits 44 (item not found) when there is no token.

import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import {
  chmodSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { afterEach, test } from "node:test";
import { fileURLToPath } from "node:url";

const SNIPPET = join(
  dirname(fileURLToPath(import.meta.url)),
  "..",
  "10-1password.bash",
);

let home;
afterEach(() => rmSync(home, { recursive: true, force: true }));

function startShell({ role, token }) {
  home = mkdtempSync(join(tmpdir(), "op-token-"));
  if (role !== undefined) {
    mkdirSync(join(home, ".config"));
    writeFileSync(join(home, ".config", "machine-role"), role);
  }
  const bin = join(home, "bin");
  mkdirSync(bin);
  const log = join(home, "security.log");
  const fake = join(bin, "security");
  writeFileSync(
    fake,
    `#!/bin/bash
printf '%s\\n' "$*" >> "${log}"
${token === undefined ? `echo "security: SecKeychainSearchCopyNext: The specified item could not be found in the keychain." >&2; exit 44` : `printf '%s\\n' '${token}'`}
`,
  );
  chmodSync(fake, 0o755);
  const result = spawnSync(
    "bash",
    [
      "--noprofile",
      "--norc",
      "-c",
      `source "$1" && printf %s "\${OP_SERVICE_ACCOUNT_TOKEN-<unset>}"`,
      "_",
      SNIPPET,
    ],
    {
      env: { HOME: home, USER: "george", PATH: `${bin}:${process.env.PATH}` },
      encoding: "utf8",
    },
  );
  return {
    status: result.status,
    stderr: result.stderr,
    token: result.stdout,
    securityCalls: existsSync(log) ? readFileSync(log, "utf8") : "",
  };
}

test("a remote machine exports the token from the op-service-account keychain item", () => {
  const shell = startShell({ role: "remote\n", token: "ops_dummy" });
  assert.equal(shell.status, 0, shell.stderr);
  assert.equal(shell.token, "ops_dummy");
  assert.equal(
    shell.securityCalls,
    "find-generic-password -s op-service-account -a george -w\n",
  );
});

test("a machine with no role file does not read the keychain", () => {
  const shell = startShell({ token: "ops_dummy" });
  assert.equal(shell.status, 0, shell.stderr);
  assert.equal(shell.token, "<unset>");
  assert.equal(shell.securityCalls, "");
});

test("a workstation role does not read the keychain", () => {
  const shell = startShell({ role: "workstation\n", token: "ops_dummy" });
  assert.equal(shell.status, 0, shell.stderr);
  assert.equal(shell.token, "<unset>");
  assert.equal(shell.securityCalls, "");
});

test("a remote machine with no keychain item starts silently and leaves the token unset", () => {
  const shell = startShell({ role: "remote\n" });
  assert.equal(shell.status, 0, shell.stderr);
  assert.equal(shell.stderr, "");
  assert.equal(shell.token, "<unset>");
});
