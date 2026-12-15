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

// Takes a styled capture (`rex capture --format=vt`); plain text works too.
// Claude Code draws a suggestion at the prompt in dim text, which a plain
// capture cannot tell apart from typed text, so dim text does not count.
export function paneState(capture) {
  const lines = capture.trimEnd().split("\n").slice(-8);
  const text = lines.map((line) => visibleText(line)).join("\n");
  if (
    /to navigate|enter to select|Enter to confirm|Esc to cancel/i.test(text)
  ) {
    return "dialog";
  }
  if (/esc to interrupt/i.test(text)) return "busy";
  const prompt = lines.findLast((line) => visibleText(line).startsWith("❯"));
  if (prompt === undefined) return "unknown";
  return visibleText(prompt, { skipDim: true }).slice(1).trim() === ""
    ? "idle"
    : "typing";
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
  const capture = (...flags) =>
    rex("capture", "-b", args.block, "--trim", ...flags);

  const state = paneState(capture("--format=vt"));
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

// Turns one line of a styled capture into the text it shows. Rex writes runs
// of spaces as cursor moves (ESC[nC), so those become spaces. With
// skipDim, text drawn with the dim attribute (SGR 2) is left out.
function visibleText(line, { skipDim = false } = {}) {
  let out = "";
  let dimmed = false;
  const parts = line
    .replace(/\r/g, "")
    .split(/(\x1b\[[0-9;]*[A-Za-z]|\x1b\][^\x07\x1b]*(?:\x07|\x1b\\))/);
  for (const part of parts) {
    const csi = /^\x1b\[([0-9;]*)([A-Za-z])$/.exec(part);
    if (csi) {
      if (csi[2] === "C") out += " ".repeat(Number(csi[1] || 1));
      if (csi[2] === "m") dimmed = applySgr(csi[1], dimmed);
    } else if (!part.startsWith("\x1b") && !(skipDim && dimmed)) {
      out += part;
    }
  }
  return out;
}

// Returns whether text is dim after an SGR sequence with these parameters.
// Colour parameters (38;5;n and 38;2;r;g;b) are skipped, so their numbers
// are not read as attributes.
function applySgr(params, dimmed) {
  const codes = params === "" ? [0] : params.split(";").map(Number);
  for (let i = 0; i < codes.length; i++) {
    const code = codes[i];
    if (code === 38 || code === 48 || code === 58) {
      i += codes[i + 1] === 2 ? 4 : 2;
    } else if (code === 0 || code === 22) {
      dimmed = false;
    } else if (code === 2) {
      dimmed = true;
    }
  }
  return dimmed;
}

// ~/bin holds a stow symlink, so compare real paths to detect a direct run.
if (realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) main();
