import assert from "node:assert/strict";
import { test } from "node:test";

import { configDirScope } from "../cc-time-left.mjs";

// Claude Code names a config dir's Keychain entry after the first 8 hex of
// sha256(NFC path). This hash matches a real login made under ccp.
test("a config dir gets Claude Code's hashed Keychain service and its own cache", () => {
  const scope = configDirScope("/Users/george/.claude-profiles/costmine");
  assert.equal(scope.keychainService, "Claude Code-credentials-7eb4a912");
  assert.equal(scope.cacheName, "usage-data-7eb4a912.json");
});

test("no config dir keeps the plain Keychain service and the old cache", () => {
  for (const dir of [undefined, ""]) {
    const scope = configDirScope(dir);
    assert.equal(scope.keychainService, "Claude Code-credentials");
    assert.equal(scope.cacheName, "usage-data.json");
  }
});

test("the path is NFC-normalized before hashing", () => {
  const composed = configDirScope("/Users/x/café");
  const decomposed = configDirScope("/Users/x/café");
  assert.equal(composed.keychainService, decomposed.keychainService);
});
