// Sources 01-homebrew.bash in a clean bash with a throwaway HOME, then reads
// HOMEBREW_BUNDLE_FILE. The role file at ~/.config/machine-role picks the
// Brewfile; with no role file the machine is a workstation.

import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { afterEach, test } from "node:test";
import { fileURLToPath } from "node:url";

const SNIPPET = join(
  dirname(fileURLToPath(import.meta.url)),
  "..",
  "01-homebrew.bash",
);

let home;
afterEach(() => rmSync(home, { recursive: true, force: true }));

function bundleFile(role) {
  home = mkdtempSync(join(tmpdir(), "homebrew-role-"));
  if (role !== undefined) {
    mkdirSync(join(home, ".config"));
    writeFileSync(join(home, ".config", "machine-role"), role);
  }
  const result = spawnSync(
    "bash",
    ["--noprofile", "--norc", "-c", `source "$1" && printf %s "$HOMEBREW_BUNDLE_FILE"`, "_", SNIPPET],
    { env: { HOME: home, PATH: process.env.PATH }, encoding: "utf8" },
  );
  assert.equal(result.status, 0, result.stderr);
  return result.stdout;
}

test("a machine with no role file uses ~/.Brewfile", () => {
  assert.equal(bundleFile(), `${home}/.Brewfile`);
});

test("a workstation role uses ~/.Brewfile", () => {
  assert.equal(bundleFile("workstation\n"), `${home}/.Brewfile`);
});

test("a remote role uses ~/.Brewfile.remote", () => {
  assert.equal(bundleFile("remote\n"), `${home}/.Brewfile.remote`);
});
