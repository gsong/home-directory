// Runs bin/share-watcher with HOME set to a temp folder that holds fake
// browser plugin installs. Each fake share-watcher prints its own path and
// arguments, so the test sees which install ran.

import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import {
  chmodSync,
  mkdirSync,
  mkdtempSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { afterEach, test } from "node:test";
import { fileURLToPath } from "node:url";

const WRAPPER = join(
  dirname(fileURLToPath(import.meta.url)),
  "..",
  "share-watcher",
);

let home;
afterEach(() => rmSync(home, { recursive: true, force: true }));

test("runs the newest installed watcher, across ~/.claude and every ccp profile", () => {
  home = mkdtempSync(join(tmpdir(), "share-watcher-"));
  install(".claude", "2.9.0");
  install(".claude-profiles/aip", "2.10.0");
  install(".claude-profiles/sahaj", "1.5.4");

  const result = run("--flag");

  assert.equal(result.status, 0, result.stderr);
  assert.equal(
    result.stdout.trim(),
    `${pluginScript(".claude-profiles/aip", "2.10.0")} --flag`,
  );
});

test("fails and says so when no install holds the watcher", () => {
  home = mkdtempSync(join(tmpdir(), "share-watcher-"));
  // 1.5.4 predates the watcher: its version folder has no share-watcher.
  mkdirSync(
    join(home, ".claude/plugins/cache/gsong-marketplace/browser/1.5.4"),
    {
      recursive: true,
    },
  );

  const result = run();

  assert.notEqual(result.status, 0);
  assert.match(result.stderr, /No installed browser plugin has share-watcher/);
});

function pluginScript(configDir, version) {
  return join(
    home,
    configDir,
    "plugins/cache/gsong-marketplace/browser",
    version,
    "skills/chrome/scripts/share-watcher",
  );
}

function install(configDir, version) {
  const script = pluginScript(configDir, version);
  mkdirSync(dirname(script), { recursive: true });
  writeFileSync(script, `#!/bin/bash\necho "$0 $*"\n`);
  chmodSync(script, 0o755);
}

function run(...args) {
  return spawnSync(WRAPPER, args, {
    env: { HOME: home, PATH: "/usr/bin:/bin" },
    encoding: "utf8",
  });
}
