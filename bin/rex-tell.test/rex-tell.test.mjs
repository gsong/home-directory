// The pane captures below are trimmed copies of real Claude Code panes seen
// through `rex capture` on 2026-12-10, including the dialog that took a stray
// message as its answer and went on to move money.

import assert from "node:assert/strict";
import { test } from "node:test";

import { paneState, parseArgs } from "../rex-tell.mjs";

const RULE = "─".repeat(60);

const idle = `⏺ Wi-Fi Onboard $8.00: it's still pending on the Alaska card.

✻ Cogitated for 6m 58s · done 8:01 AM

${RULE}
❯
${RULE}
  Sahaj | Opus 5.5 | 53.0% (210.2k) | ⟳ 🟢11am 🟢13h
  .../gsong/personal-finance | 0 • main
  ⏵⏵ auto mode on (shift+tab to cycle)`;

const busy = `⏺ Reading how a saved trip decides it covers a charge

● Fiddle-faddling… (15s · ↓ 1.5k tokens · thinking)
  ⎿  Tip: Send a message mid-task to steer Claude

${RULE}
❯
${RULE}
  Sahaj | Opus 5.5 | 34.0% (134.9k) | ⟳ 🟢11am 🟢14h
  .../gsong/personal-finance | 0 • main
  ⏵⏵ auto mode on (shift+tab to cycle) · esc to interrupt`;

const dialog = ` Click "Transfer money"?

❯ 1. Yes, click it
       I click Transfer money and keep the confirmation code.
    2. No, cancel
       I close the dialog without sending.
    3. Type something else

  ↑/↓ to navigate · enter to select · esc to cancel`;

const typing = idle.replace(/^❯ ?$/m, "❯ half-typed note from George");

test("an empty prompt with no work running is idle", () => {
  assert.equal(paneState(idle), "idle");
});

test("a running turn is busy even though its prompt is empty", () => {
  assert.equal(paneState(busy), "busy");
});

test("a question dialog is refused, though its first option starts with ❯", () => {
  assert.equal(paneState(dialog), "dialog");
});

test("text the user is typing at the prompt is refused", () => {
  assert.equal(paneState(typing), "typing");
});

test("dialog words far up in the scrollback do not block an idle pane", () => {
  const old = "  ↑/↓ to navigate · enter to select · esc to cancel\n".repeat(3);
  assert.equal(paneState(old + "\n".repeat(5) + idle), "idle");
});

test("a pane that is not Claude Code is unknown", () => {
  assert.equal(paneState("george@grey ~ % "), "unknown");
});

test("arguments need a block and a one-line message", () => {
  assert.deepEqual(
    parseArgs(["-S", "grey", "-b", "4c89c3", "hello", "there"]),
    {
      host: "grey",
      block: "4c89c3",
      message: "hello there",
    },
  );
  assert.equal(parseArgs(["hello"]), undefined);
  assert.equal(parseArgs(["-b", "4c89c3", "line one\nline two"]), undefined);
});
