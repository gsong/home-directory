// Sources 10-agent-browser.bash in a clean bash. A fake `scutil` on PATH
// stands in for macOS: it prints the LocalHostName the test gives it.

import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { chmodSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { afterEach, test } from "node:test";
import { fileURLToPath } from "node:url";

const SNIPPET = join(
  dirname(fileURLToPath(import.meta.url)),
  "..",
  "10-agent-browser.bash",
);

let bin;
afterEach(() => rmSync(bin, { recursive: true, force: true }));

// The two variables a new shell on that host ends up with.
function startShell(hostName) {
  bin = mkdtempSync(join(tmpdir(), "shared-chrome-"));
  const fake = join(bin, "scutil");
  writeFileSync(
    fake,
    `#!/bin/bash
[ "$*" = "--get LocalHostName" ] || exit 1
echo '${hostName}'
`,
  );
  chmodSync(fake, 0o755);
  const result = spawnSync(
    "bash",
    [
      "--noprofile",
      "--norc",
      "-c",
      `source "$1" && printf '%s\\n' "\${AGENT_BROWSER_SHARE_TO-<unset>}" "\${AGENT_BROWSER_SHARED_FROM-<unset>}"`,
      "_",
      SNIPPET,
    ],
    { env: { PATH: `${bin}:${process.env.PATH}` }, encoding: "utf8" },
  );
  assert.equal(result.status, 0, result.stderr);
  const [shareTo, sharedFrom] = result.stdout.split("\n");
  return { shareTo, sharedFrom };
}

test("silver shares its Chrome to grey", () => {
  assert.deepEqual(startShell("silver-2"), {
    shareTo: "grey",
    sharedFrom: "<unset>",
  });
});

test("grey borrows Shared Chrome from silver", () => {
  assert.deepEqual(startShell("grey"), {
    shareTo: "<unset>",
    sharedFrom: "silver",
  });
});

test("sahaj borrows Shared Chrome from silver", () => {
  for (const hostName of ["sahaj", "sahaj-2"]) {
    assert.deepEqual(startShell(hostName), {
      shareTo: "<unset>",
      sharedFrom: "silver",
    });
  }
});

test("any other Mac sets neither variable", () => {
  assert.deepEqual(startShell("greyhound"), {
    shareTo: "<unset>",
    sharedFrom: "<unset>",
  });
});
