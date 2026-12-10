#!/usr/bin/env node
// Types a one-line message into another agent's Rex pane and presses Return,
// but only when that pane sits at an empty Claude Code prompt. A pane that is
// busy or showing a question dialog would take the text as an answer to
// whatever it is doing, so the message is refused instead.
//
// Usage: rex-tell [-S <host>] -b <block> <message>
// Exit codes: 0 sent, 1 refused (pane not idle), 2 usage error.

import { execFileSync } from "node:child_process";
import { realpathSync } from "node:fs";
import { fileURLToPath } from "node:url";

export function paneState(capture) {
  const tail = capture.trimEnd().split("\n").slice(-8);
  const text = tail.join("\n");
  if (
    /to navigate|enter to select|Enter to confirm|Esc to cancel/i.test(text)
  ) {
    return "dialog";
  }
  if (/esc to interrupt/i.test(text)) return "busy";
  const prompt = tail.findLast((line) => line.startsWith("❯"));
  if (prompt === undefined) return "unknown";
  return prompt.slice(1).trim() === "" ? "idle" : "typing";
}

export function parseArgs(argv) {
  const out = { host: undefined, block: undefined, message: undefined };
  const rest = [];
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === "-S") out.host = argv[++i];
    else if (argv[i] === "-b") out.block = argv[++i];
    else rest.push(argv[i]);
  }
  out.message = rest.join(" ");
  if (!out.block || !out.message) return undefined;
  if (out.message.includes("\n")) return undefined;
  return out;
}

function main() {
  const args = parseArgs(process.argv.slice(2));
  if (!args) {
    console.error("usage: rex-tell [-S <host>] -b <block> <one-line message>");
    process.exit(2);
  }
  const rex = (...cmd) =>
    execFileSync("rex", [...(args.host ? ["-S", args.host] : []), ...cmd], {
      encoding: "utf8",
    });
  const capture = () => rex("capture", "-b", args.block, "--trim");

  const state = paneState(capture());
  if (state !== "idle") {
    console.error(
      `rex-tell: not sent. The pane is ${state}, not at an empty prompt. ` +
        "Wait until it finishes, or ask the user.",
    );
    process.exit(1);
  }
  rex("send", "-b", args.block, args.message);
  rex("send-key", "-b", args.block, "enter");
  execFileSync("sleep", ["3"]);
  console.log(capture().trimEnd().split("\n").slice(-12).join("\n"));
}

// ~/bin holds a stow symlink, so compare real paths to detect a direct run.
if (realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) main();
