// Runs bin/brew-install with stand-ins for brew, sudo, qlmanage, ollama, pgrep
// and open first on the PATH. Each stand-in appends its command line to a log, so a
// test can see which steps ran. HOME is a throwaway directory holding the
// role file, any pulled Ollama models, and a stand-in BetterDisplay.app.

import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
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

const SCRIPT = join(
  dirname(fileURLToPath(import.meta.url)),
  "..",
  "brew-install",
);

// The test PATH leaves out Homebrew, so find the modern bash the script needs
// (macOS's own bash 3.2 has no mapfile) before narrowing it.
const BASH = execFileSync("bash", ["-c", "echo $BASH"], {
  encoding: "utf8",
}).trim();

let home;
afterEach(() => rmSync(home, { recursive: true, force: true }));

function stub(dir, name, log, body = "") {
  const path = join(dir, name);
  writeFileSync(
    path,
    `#!/bin/bash\necho "${name} $*" >> "${log}"\n${body}exit 0\n`,
  );
  chmodSync(path, 0o755);
}

// ollama: whether the formula is installed (`brew list` fails when it is
// not), and the models pulled into ~/.ollama. betterDisplay: whether
// BetterDisplay is running when the script starts. failUpgrade: whether the
// cask upgrade fails, which must fail the script too. slowQuit: how many more
// times pgrep finds the old BetterDisplay after the upgrade replaces the app.
// neverOpens: whether `open` reports success without starting the app.
function commandsRun(...args) {
  const { status, stderr, commands } = run(...args);
  assert.equal(status, args[1]?.failUpgrade ? 1 : 0, stderr);
  return commands;
}

function run(
  role,
  {
    ollama = false,
    models = [],
    betterDisplay = false,
    failUpgrade = false,
    slowQuit = 0,
    neverOpens = false,
  } = {},
) {
  home = mkdtempSync(join(tmpdir(), "brew-install-"));
  for (const model of models) {
    const [name, tag = "latest"] = model.split(":");
    const dir = join(
      home,
      ".ollama",
      "models",
      "manifests",
      "registry.ollama.ai",
      "library",
      name,
    );
    mkdirSync(dir, { recursive: true });
    writeFileSync(join(dir, tag), "{}");
  }
  if (role !== undefined) {
    mkdirSync(join(home, ".config"));
    writeFileSync(join(home, ".config", "machine-role"), role);
  }
  const stubs = join(home, "stubs");
  mkdirSync(stubs);
  const log = join(home, "log");
  writeFileSync(log, "");
  for (const name of ["sudo", "qlmanage", "curl", "sleep"]) {
    stub(stubs, name, log);
  }
  // `running` holds BetterDisplay's process ID while it runs. `quitting` holds
  // how many more pgrep calls find it before it is gone.
  const app = join(home, "BetterDisplay.app");
  mkdirSync(app);
  const running = join(home, "running");
  const quitting = join(home, "quitting");
  if (betterDisplay) writeFileSync(running, "100\n");
  stub(
    stubs,
    "brew",
    log,
    [
      ollama ? "" : "[[ $1 == list ]] && exit 1\n",
      "[[ $1 == outdated ]] && echo betterdisplay\n",
      failUpgrade ? '[[ "$1 $2" == "upgrade --cask" ]] && exit 1\n' : "",
      // A new modification time stands in for the replaced app.
      `if [[ "$1 $2" == "upgrade --cask" ]]; then touch -t 203001010000 "${app}"; echo ${slowQuit} > "${quitting}"; fi\n`,
    ].join(""),
  );
  stub(
    stubs,
    "pgrep",
    log,
    `if [[ -f "${quitting}" ]]; then
  left=$(<"${quitting}")
  if ((left == 0)); then rm -f "${running}" "${quitting}"; else echo $((left - 1)) > "${quitting}"; fi
fi
[[ -f "${running}" ]] || exit 1
cat "${running}"
`,
  );
  // Like the real one, `open` does nothing while the app is still running.
  stub(
    stubs,
    "open",
    log,
    neverOpens ? "" : `[[ -f "${running}" ]] || echo 200 > "${running}"\n`,
  );
  const listing = [
    "NAME ID SIZE MODIFIED",
    ...models.map((m) => `${m} abc 1GB now`),
  ];
  stub(
    stubs,
    "ollama",
    log,
    `[[ $1 == list ]] && printf '%s\\n' ${listing.map((l) => `'${l}'`).join(" ")}\n`,
  );
  // Google's install script puts gwscli here; the stand-in skips the download.
  const localBin = join(home, ".local", "bin");
  mkdirSync(localBin, { recursive: true });
  stub(localBin, "gwscli", log);

  const result = spawnSync(BASH, [SCRIPT], {
    env: {
      HOME: home,
      PATH: `${stubs}:/usr/bin:/bin`,
      BETTERDISPLAY_APP: app,
    },
    encoding: "utf8",
  });
  return {
    status: result.status,
    stderr: result.stderr,
    commands: readFileSync(log, "utf8").trim().split("\n"),
    running: existsSync(running) ? readFileSync(running, "utf8").trim() : null,
  };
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
  assert.ok(commands.includes("brew upgrade --formula"));
  assert.ok(!commands.some((c) => c.startsWith("brew cu")));
  assert.ok(!commands.some((c) => c.startsWith("qlmanage")));
});

test("every machine installs gwscli without its skill", () => {
  for (const role of [undefined, "remote\n"]) {
    const commands = commandsRun(role);
    assert.ok(
      commands.includes(
        "curl -fsSL https://dl.google.com/workspace-cli/install.sh",
      ),
    );
    assert.ok(!commands.some((c) => c.startsWith("gwscli skills")));
    rmSync(home, { recursive: true, force: true });
  }
});

test("a Mac without the ollama formula leaves Ollama alone", () => {
  const commands = commandsRun("remote\n");
  assert.ok(
    !commands.some((c) => c.includes("services") && c.includes("ollama")),
  );
  assert.ok(!commands.some((c) => c.startsWith("ollama")));
});

test("a Mac with no models stops the Ollama service", () => {
  const commands = commandsRun("remote\n", { ollama: true });
  assert.ok(commands.includes("brew services stop ollama"));
  assert.ok(!commands.includes("brew services restart ollama"));
  assert.ok(!commands.some((c) => c.startsWith("ollama pull")));
});

test("a Mac with models restarts Ollama and pulls each model", () => {
  const commands = commandsRun(undefined, {
    ollama: true,
    models: ["clef:latest", "pplx-decider:27b-nvfp4"],
  });
  assert.ok(commands.includes("brew services restart ollama"));
  assert.ok(!commands.includes("brew services stop ollama"));
  assert.ok(commands.includes("ollama pull clef:latest"));
  assert.ok(commands.includes("ollama pull pplx-decider:27b-nvfp4"));
});

test("BetterDisplay reopens after the upgrade when it was running", () => {
  const commands = commandsRun("remote\n", { betterDisplay: true });
  const upgrade = commands.indexOf("brew upgrade --cask betterdisplay");
  const reopen = commands.indexOf("open -g -a BetterDisplay");
  assert.ok(upgrade >= 0);
  assert.ok(reopen > upgrade);
});

test("BetterDisplay reopens even when the upgrade fails", () => {
  const commands = commandsRun("remote\n", {
    betterDisplay: true,
    failUpgrade: true,
  });
  assert.ok(commands.includes("open -g -a BetterDisplay"));
});

test("BetterDisplay reopens after an old copy that is slow to quit", () => {
  const result = run("remote\n", { betterDisplay: true, slowQuit: 5 });
  assert.equal(result.status, 0, result.stderr);
  assert.equal(result.running, "200");
});

test("the script fails when the old BetterDisplay never quits", () => {
  const result = run("remote\n", { betterDisplay: true, slowQuit: 1000 });
  assert.equal(result.status, 1);
  assert.match(result.stderr, /brew-install: BetterDisplay did not quit/);
});

test("the script fails when BetterDisplay does not reopen", () => {
  const result = run("remote\n", { betterDisplay: true, neverOpens: true });
  assert.equal(result.status, 1);
  assert.match(result.stderr, /brew-install: could not reopen BetterDisplay/);
});

test("an app that was not replaced is not waited for", () => {
  const commands = commandsRun("remote\n", {
    betterDisplay: true,
    failUpgrade: true,
  });
  assert.ok(!commands.some((c) => c.startsWith("sleep")));
});

test("BetterDisplay stays closed when it was not running", () => {
  const commands = commandsRun("remote\n");
  assert.ok(!commands.some((c) => c.startsWith("open")));
});
