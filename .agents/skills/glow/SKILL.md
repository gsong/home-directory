---
name: glow
description: Opens a Markdown file in glow in a new Rex tab or pane that re-renders whenever the file changes. Use when the user asks to view, preview or open a file in glow, or to watch a document while it is written.
---

# Glow

Show one file in glow, in a new Rex tab or pane, live.

## 1. Resolve the file

The user names the file by path or by description ("the plan", "the handoff", "the README for bash-guard").

- **A path:** use it. Make it absolute.
- **A description:** match it against files this conversation wrote or read first, then search the repo: `rg --files -g '*.md' . | rg -i <words>`, plus `ai-swap/` and the scratchpad. Pick the one file that clearly fits. When several fit, ask with AskUserQuestion, the paths as choices. When none fits, tell the user what you searched.

Done when you hold one absolute path to a file that exists.

## 2. Open the view

A new tab is the default:

```sh
rex window new "<basename>" --json -- glow -t "<absolute path>"
```

When the user asks for a pane ("bottom pane", "beside you"), split your own pane instead. Use `--split=below` or `--split=right` to match their words:

```sh
rex split -b "$REX_BLOCK" --split=below --json -- glow -t "<absolute path>"
```

`-t` is the switch that keeps the view live: glow's TUI watches the file and re-renders on every save, including an editor's save-by-rename. Use `-t`; the `-p` pager and plain `glow` render once and go stale.

A tab opens in the user's current Rex session. Pressing `q` quits glow and closes the tab or pane. Pressing `e` opens the file in `$EDITOR`; quitting the editor returns to glow, which shows the saved changes.

## 3. Confirm

Read the view with `rex capture -b <block_id from the JSON> --trim | head`. Done when it shows the rendered document, not an error. Tell the user where it opened: the tab's name, or the pane's position.
