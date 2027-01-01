// The pane captures below are trimmed copies of real Claude Code panes seen
// through `rex capture` on 2026-12-10, including the dialog that took a stray
// message as its answer and went on to move money.

import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

import { paneState, parseArgs, targetFlags } from "../rex-tell.mjs";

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

// Styled captures (`rex capture --format=vt`) of real panes, taken on
// 2026-12-14. Claude Code draws its suggestion in dim text after a turn.
const styled = (name) =>
  readFileSync(new URL(`fixtures/${name}.vt`, import.meta.url), "utf8");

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

test("a styled empty prompt is idle", () => {
  assert.equal(paneState(styled("idle")), "idle");
});

test("a styled running turn is busy", () => {
  assert.equal(paneState(styled("busy")), "busy");
});

test("an escape sequence before typed text does not hide the text", () => {
  // A private-mode sequence (show cursor) once swallowed the text after it.
  assert.equal(paneState("❯ \x1b[0m\x1b[?25hhello"), "typing");
  assert.equal(paneState("❯ \x1b[38:2::255:0:0mhello\x1b[0m"), "typing");
  assert.equal(paneState("❯ \x1b(Bhello"), "typing");
});

test("an escape sequence inside dialog text does not hide the dialog", () => {
  assert.equal(
    paneState("\x1b[?25l↑/↓ to navigate · enter to select\n❯ 1. Yes"),
    "dialog",
  );
});

test("a dim suggestion at the prompt is idle, not typing", () => {
  assert.equal(paneState(styled("suggestion")), "idle");
});

test("styled text the user typed at the prompt is refused", () => {
  assert.equal(paneState(styled("typing")), "typing");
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

test("a full block ID reaches a pane in any session", () => {
  const id = "block:01a2d01f-45c4-76ab-bf9b-5d8de6974854";
  assert.deepEqual(targetFlags(id), ["-s", id, "-b", id]);
});

test("a short ID or label stays in the caller's session", () => {
  assert.deepEqual(targetFlags("4c89c3"), ["-b", "4c89c3"]);
});
