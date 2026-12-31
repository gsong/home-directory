// Runs bin/auth0-tenant with stand-ins for op and auth0 first on the PATH. The
// op stand-in fills each reference with a value naming it. The auth0 stand-in
// prints its arguments and the AUTH0_ variables it was given.

import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { chmodSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { afterEach, beforeEach, test } from "node:test";
import { fileURLToPath } from "node:url";

const SCRIPT = join(
  dirname(fileURLToPath(import.meta.url)),
  "..",
  "auth0-tenant",
);
const OP_FILLS_REFERENCES = `sed -E 's/[{][{] (.*) [}][}]/value of \\1/'`;

let stubs;
beforeEach(() => {
  stubs = mkdtempSync(join(tmpdir(), "auth0-tenant-"));
  stub("auth0", `printf 'arg=%s\\n' "$@"; env | grep ^AUTH0_ | sort`);
  stub("op", OP_FILLS_REFERENCES);
});
afterEach(() => rmSync(stubs, { recursive: true, force: true }));

function stub(name, body) {
  const path = join(stubs, name);
  writeFileSync(path, `#!/bin/bash\n${body}\n`);
  chmodSync(path, 0o755);
}

function run(args, env = {}) {
  return spawnSync(SCRIPT, args, {
    env: { PATH: `${stubs}:/usr/bin:/bin`, ...env },
    encoding: "utf8",
  });
}

for (const [tenant, domain] of [
  ["glacierrig", "glacierrig.us.auth0.com"],
  ["stage", "costmine-stage.us.auth0.com"],
]) {
  test(`${tenant} runs the command with that tenant's credentials`, () => {
    const result = run([tenant, "apps", "list", "--query", "a b"]);
    assert.equal(result.status, 0, result.stderr);
    assert.deepEqual(result.stdout.trim().split("\n"), [
      "arg=apps",
      "arg=list",
      "arg=--query",
      "arg=a b",
      "AUTH0_CLIENT_ID=value of op://Costmine/Auth0/mcp/" +
        `${tenant}_client_id`,
      "AUTH0_CLIENT_SECRET=value of op://Costmine/Auth0/mcp/" +
        `${tenant}_client_secret`,
      "AUTH0_CLI_ANALYTICS=false",
      "AUTH0_CLI_AUTH_MODE=env",
      `AUTH0_DOMAIN=${domain}`,
    ]);
  });
}

test("a token left in the shell does not reach the CLI", () => {
  const result = run(["stage", "apps", "list"], { AUTH0_API_TOKEN: "other" });
  assert.equal(result.status, 0, result.stderr);
  assert.doesNotMatch(result.stdout, /AUTH0_API_TOKEN/);
});

test("the CLI's exit status is kept", () => {
  stub("auth0", "exit 7");
  assert.equal(run(["stage", "apps", "list"]).status, 7);
});

test("an unknown or missing tenant stops before 1Password is read", () => {
  stub("op", "echo op-ran >&2");
  for (const args of [["prod", "apps", "list"], []]) {
    const result = run(args);
    assert.equal(result.status, 1);
    assert.match(result.stderr, /unknown tenant.*glacierrig\|stage/);
    assert.doesNotMatch(result.stderr, /op-ran/);
    assert.equal(result.stdout, "");
  }
});

test("credentials that can't be read stop the command", () => {
  stub("op", "exit 1");
  const result = run(["stage", "apps", "list"]);
  assert.equal(result.status, 1);
  assert.match(result.stderr, /could not read .*stage_client_id/);
  assert.equal(result.stdout, "");
});

test("an empty secret stops the command and is named", () => {
  stub("op", "echo some-id; echo");
  const result = run(["stage", "apps", "list"]);
  assert.equal(result.status, 1);
  assert.match(result.stderr, /stage_client_secret is empty/);
  assert.equal(result.stdout, "");
});
