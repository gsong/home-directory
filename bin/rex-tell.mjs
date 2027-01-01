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

// The flags that pick the pane. Rex looks for a block only in one session, by
// default the caller's own. A full block ID also names the session that holds
// it, so this reaches panes in every session. A label stays in the caller's.
export function targetFlags(block) {
  return block.startsWith("block:")
    ? ["-s", block, "-b", block]
    : ["-b", block];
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
  const target = targetFlags(args.block);
  const capture = (...flags) => rex("capture", ...target, "--trim", ...flags);

  const state = paneState(capture("--format=vt"));
  if (state !== "idle") {
    console.error(
      `rex-tell: not sent. The pane is ${state}, not at an empty prompt. ` +
        "Wait until it finishes, or ask the user.",
    );
    process.exit(1);
  }
  rex("send", ...target, args.message);
  rex("send-key", ...target, "enter");
  execFileSync("sleep", ["3"]);
  console.log(capture().trimEnd().split("\n").slice(-12).join("\n"));
}

// Matches one escape sequence: CSI (ESC [ ... final byte), OSC (ESC ] ...
// BEL or ST), a DCS, SOS, PM or APC string, any other ESC sequence, or a
// lone ESC. Every ESC lands in a match, so no text after one is lost.
const ESCAPE =
  // biome-ignore lint/suspicious/noControlCharactersInRegex: terminal escapes start with ESC
  /(\x1b\[[0-?]*[ -/]*[@-~]|\x1b\][^\x07\x1b]*(?:\x07|\x1b\\)|\x1b[PX^_][^\x1b]*\x1b\\|\x1b[ -/]*[0-~]|\x1b)/;
// biome-ignore lint/suspicious/noControlCharactersInRegex: terminal escapes start with ESC
const CSI = /^\x1b\[([0-?]*)[ -/]*([@-~])$/;

// Turns one line of a styled capture into the text it shows. Rex writes runs
// of spaces as cursor moves (ESC[nC), so those become spaces. With
// skipDim, text drawn with the dim attribute (SGR 2) is left out.
function visibleText(line, { skipDim = false } = {}) {
  let out = "";
  let dimmed = false;
  line
    .split("\r")
    .join("")
    .split(ESCAPE)
    .forEach((part, i) => {
      // split() puts captured escapes at odd indexes and text at even ones.
      if (i % 2 === 0) {
        if (!(skipDim && dimmed)) out += part;
        return;
      }
      const csi = CSI.exec(part);
      if (!csi || csi[1].startsWith("?")) return;
      if (csi[2] === "C") out += " ".repeat(Number(csi[1] || 1));
      if (csi[2] === "m") dimmed = dimAfterSgr(csi[1], dimmed);
    });
  return out;
}

// Returns whether text is dim after an SGR sequence with these parameters.
// Colour parameters (38;5;n and 38;2;r;g;b) are skipped, so their numbers
// are not read as attributes. A colon-form parameter (38:2::r:g:b) carries
// its own arguments, so only its first number counts.
function dimAfterSgr(params, dimmed) {
  const fields = params === "" ? ["0"] : params.split(";");
  for (let i = 0; i < fields.length; i++) {
    const code = Number(fields[i].split(":")[0] || 0);
    if (
      (code === 38 || code === 48 || code === 58) &&
      !fields[i].includes(":")
    ) {
      i += fields[i + 1] === "2" ? 4 : 2;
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
