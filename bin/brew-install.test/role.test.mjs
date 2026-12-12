// Runs bin/brew-install with stand-ins for brew, sudo and qlmanage first on
// the PATH. Each stand-in appends its command line to a log, so a test can
// see which steps ran. HOME is a throwaway directory holding the role file.

import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import {
  chmodSync,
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

const SCRIPT = join(
  dirname(fileURLToPath(import.meta.url)),
  "..",
  "brew-install",
);

let home;
afterEach(() => rmSync(home, { recursive: true, force: true }));

function stub(dir, name, log) {
  const path = join(dir, name);
  // `brew list` fails, as it does when ollama is not installed.
  writeFileSync(
    path,
    `#!/bin/bash\necho "${name} $*" >> "${log}"\n[[ $1 == list ]] && exit 1\nexit 0\n`,
  );
  chmodSync(path, 0o755);
}

function commandsRun(role) {
  home = mkdtempSync(join(tmpdir(), "brew-install-"));
  if (role !== undefined) {
    mkdirSync(join(home, ".config"));
    writeFileSync(join(home, ".config", "machine-role"), role);
  }
  const stubs = join(home, "stubs");
  mkdirSync(stubs);
  const log = join(home, "log");
  writeFileSync(log, "");
  for (const name of ["brew", "sudo", "qlmanage", "curl"])
    stub(stubs, name, log);
  // Google's install script puts gwscli here; the stand-in skips the download.
  const localBin = join(home, ".local", "bin");
  mkdirSync(localBin, { recursive: true });
  stub(localBin, "gwscli", log);

  const result = spawnSync("bash", [SCRIPT], {
    env: { HOME: home, PATH: `${stubs}:/usr/bin:/bin` },
    encoding: "utf8",
  });
  assert.equal(result.status, 0, result.stderr);
  return readFileSync(log, "utf8").trim().split("\n");
}

test("a workstation upgrades casks and resets Quick Look", () => {
  const commands = commandsRun();
  assert.ok(commands.includes("brew bundle --no-upgrade"));
  assert.ok(commands.includes("brew cu --force --yes --no-brew-update"));
  assert.ok(commands.includes("qlmanage -r"));
});

test("a remote machine installs its Brewfile but skips the desktop steps", () => {
  const commands = commandsRun("remote\n");
  assert.ok(commands.includes("brew bundle --no-upgrade"));
  assert.ok(commands.includes("brew upgrade"));
  assert.ok(!commands.some((c) => c.startsWith("brew cu")));
  assert.ok(!commands.some((c) => c.startsWith("qlmanage")));
});

test("every machine installs gwscli and refreshes its skill", () => {
  for (const role of [undefined, "remote\n"]) {
    const commands = commandsRun(role);
    assert.ok(
      commands.includes(
        "curl -fsSL https://dl.google.com/workspace-cli/install.sh",
      ),
    );
    assert.ok(
      commands.includes(
        `gwscli skills install --dir ${join(home, ".agents", "skills")} --overwrite`,
      ),
    );
    rmSync(home, { recursive: true, force: true });
  }
});
