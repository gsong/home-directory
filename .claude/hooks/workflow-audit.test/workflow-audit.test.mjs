// Drives workflow-audit.sh as a subprocess, the way Claude Code invokes it:
// the hook payload arrives on stdin, naming the file Claude just wrote. Each
// case builds a throwaway repo. zizmor is the real one on the PATH, run
// offline, so these tests also catch a change in its exit codes.

import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { afterEach, test } from "node:test";
import { fileURLToPath } from "node:url";

const HOOK = join(
  dirname(fileURLToPath(import.meta.url)),
  "..",
  "workflow-audit.sh",
);

const JOB = "    runs-on: ubuntu-latest\n    steps:\n      - run: echo hi\n";
// The finding that failed CI: a workflow-wide token that both jobs receive.
const BROAD = `on: push\npermissions:\n  id-token: write\njobs:\n  a:\n${JOB}  b:\n${JOB}`;
const CLEAN = `on: push\npermissions: {}\njobs:\n  a:\n${JOB}`;
const USES_ZIZMOR = { "mise.toml": '[tools]\nzizmor = "latest"\n' };
const WORKFLOW = ".github/workflows/deploy.yml";

const made = [];

afterEach(() => {
  while (made.length) rmSync(made.pop(), { recursive: true, force: true });
});

test("a finding goes back to Claude", () => {
  const result = audit(makeRepo({ ...USES_ZIZMOR, [WORKFLOW]: BROAD }));
  assert.equal(result.status, 2);
  assert.match(result.stderr, /excessive-permissions/);
  assert.match(result.stderr, /deploy\.yml:3/);
});

test("a clean workflow says nothing", () => {
  assertSilent(audit(makeRepo({ ...USES_ZIZMOR, [WORKFLOW]: CLEAN })));
});

test("a repo that never mentions zizmor is left alone", () => {
  assertSilent(audit(makeRepo({ [WORKFLOW]: BROAD })));
});

test("a finding the repo ignores says nothing", () => {
  const ignored = BROAD.replace(
    "id-token: write",
    "id-token: write # zizmor: ignore[excessive-permissions]",
  );
  assertSilent(audit(makeRepo({ [WORKFLOW]: ignored })));
});

test("a composite action is audited", () => {
  const file = ".github/actions/setup/action.yml";
  const action =
    'name: x\ndescription: x\ninputs:\n  who:\n    description: x\nruns:\n  using: composite\n  steps:\n    - shell: bash\n      run: echo "${{ inputs.who }}"\n';
  const result = audit(makeRepo({ ...USES_ZIZMOR, [file]: action }), file);
  assert.equal(result.status, 2);
  assert.match(result.stderr, /template-injection/);
});

test("another YAML file is not audited", () => {
  const file = "config/deploy.yml";
  assertSilent(audit(makeRepo({ ...USES_ZIZMOR, [file]: BROAD }), file));
});

test("a workflow zizmor cannot parse is not reported as a finding", () => {
  assertSilent(audit(makeRepo({ ...USES_ZIZMOR, [WORKFLOW]: "on: [push\n" })));
});

test("a payload with no file says nothing", () => {
  assertSilent(run({ tool_input: {} }));
});

function assertSilent(result) {
  assert.equal(result.stderr, "");
  assert.equal(result.stdout, "");
  assert.equal(result.status, 0);
}

function audit(repo, file = WORKFLOW) {
  return run({ tool_input: { file_path: join(repo, file) } });
}

function run(payload) {
  return spawnSync(HOOK, {
    input: JSON.stringify(payload),
    encoding: "utf-8",
    cwd: tmpdir(),
  });
}

function makeRepo(files) {
  const repo = mkdtempSync(join(tmpdir(), "workflow-audit-"));
  made.push(repo);
  spawnSync("git", ["init", "-q", repo]);
  for (const [name, text] of Object.entries(files)) {
    mkdirSync(dirname(join(repo, name)), { recursive: true });
    writeFileSync(join(repo, name), text);
  }
  return repo;
}
