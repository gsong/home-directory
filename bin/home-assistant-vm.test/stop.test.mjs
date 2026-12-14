// Runs bin/home-assistant-vm against a stand-in VBoxManage, then sends it
// TERM the way launchd does at logout or restart. The stand-in appends each
// command line to a log, so a test can see whether the script typed
// "host shutdown" into the VM's console.
//
// The stand-in reads the VM state from a file. Typing "host shutdown" sets it
// to "stopping", then to poweroff after `stopSeconds`, as Home Assistant OS
// does. savestate sets it to "saving", then to saved after a second. A "kills" file makes the next N
// showvminfo calls SIGKILL themselves, which is what happened to the real one
// on the 2026-12-11 restart (home-assistant-setup issue #5).

import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import {
  chmodSync,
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
  "home-assistant-vm",
);
const HOST_SHUTDOWN =
  "controlvm Home Assistant keyboardputstring host shutdown";
const SAVESTATE = "controlvm Home Assistant savestate";

let dir;
afterEach(() => rmSync(dir, { recursive: true, force: true }));

test("types host shutdown when showvminfo is killed once after TERM", async () => {
  const { commands, status } = await stopWith({ kills: 1 });
  assert.equal(status, 0);
  assert.ok(commands.includes(HOST_SHUTDOWN), commands.join("\n"));
});

test("waits past 'stopping' until the VM reports poweroff", async () => {
  const { status, finalState } = await stopWith({ kills: 0, stopSeconds: 2 });
  assert.equal(status, 0);
  assert.equal(finalState, "poweroff");
});

test("does not save a guest that is shutting down, even past the deadline", async () => {
  const { commands, status } = await stopWith({
    kills: 1000,
    env: { STOP_WAIT_SECONDS: "2" },
  });
  assert.equal(status, 0);
  assert.ok(commands.includes(HOST_SHUTDOWN), commands.join("\n"));
  assert.ok(!commands.includes(SAVESTATE), commands.join("\n"));
});

test("saves the VM's state when typing host shutdown fails", async () => {
  const { commands, status } = await stopWith({ kills: 0, typingFails: true });
  assert.equal(status, 0);
  assert.ok(commands.includes(SAVESTATE), commands.join("\n"));
});

// Starts the script with the VM running, makes the next `kills` showvminfo
// calls die, sends TERM and returns the commands the stand-in received and
// the VM state when the script exited.
async function stopWith({ kills, env = {}, stopSeconds = 0, typingFails = false }) {
  dir = mkdtempSync(join(tmpdir(), "home-assistant-vm-"));
  const log = join(dir, "log");
  writeFileSync(log, "");
  writeFileSync(join(dir, "state"), "running");
  const vbox = join(dir, "VBoxManage");
  writeFileSync(vbox, fakeVBoxManage(dir, log, { stopSeconds, typingFails }));
  chmodSync(vbox, 0o755);

  // detached gives the script its own process group, so cleanup can KILL it
  // with its background `sleep 60`. KILL, never TERM: TERM runs the stop trap.
  const child = spawn("bash", [SCRIPT], {
    env: { PATH: "/usr/bin:/bin", VBOX: vbox, ...env },
    stdio: ["ignore", "ignore", "pipe"],
    detached: true,
  });
  let stderr = "";
  child.stderr.on("data", (d) => (stderr += d));
  // `exit`, not `close`: the script's background `sleep 60` keeps stderr open.
  const exited = new Promise((resolve) => child.on("exit", resolve));

  try {
    // Two showvminfo calls (exists, state) mean the TERM trap is set. If
    // they never reach the log, the script is not using the stand-in.
    await until(() => lines(log).length >= 2);
    writeFileSync(join(dir, "kills"), String(kills));
    child.kill("SIGTERM");
    const status = await within(exited, 20_000);
    const finalState = readFileSync(join(dir, "state"), "utf8").trim();
    return { commands: lines(log), status, stderr, finalState };
  } finally {
    try {
      process.kill(-child.pid, "SIGKILL");
    } catch {}
  }
}

function within(promise, ms) {
  return Promise.race([
    promise,
    new Promise((_, reject) =>
      setTimeout(
        () => reject(new Error(`no exit within ${ms} ms`)),
        ms,
      ).unref(),
    ),
  ]);
}

function fakeVBoxManage(dir, log, { stopSeconds, typingFails }) {
  const state = join(dir, "state");
  return `#!/bin/bash
echo "$*" >> "${log}"
case $1 in
showvminfo)
	kills=$(cat "${dir}/kills" 2>/dev/null || echo 0)
	if ((kills > 0)); then
		echo $((kills - 1)) > "${dir}/kills"
		kill -9 $$
	fi
	echo "VMState=\\"$(cat "${state}")\\""
	;;
controlvm)
	case $3 in
	keyboardputscancode) ${typingFails ? "exit 1" : ":"} ;;
	keyboardputstring)
		echo stopping > "${state}"
		(sleep ${stopSeconds}; echo poweroff > "${state}") </dev/null >/dev/null 2>&1 &
		;;
	savestate)
		echo saving > "${state}"
		sleep 1
		echo saved > "${state}"
		;;
	esac
	;;
esac
exit 0
`;
}

function lines(path) {
  return readFileSync(path, "utf8").split("\n").filter(Boolean);
}

async function until(check, timeoutMs = 5000) {
  const end = Date.now() + timeoutMs;
  while (!check()) {
    if (Date.now() > end) throw new Error("timed out waiting");
    await new Promise((r) => setTimeout(r, 20));
  }
}
