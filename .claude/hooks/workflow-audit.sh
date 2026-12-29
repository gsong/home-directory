#!/usr/bin/env bash
# PostToolUse audit. Runs zizmor on a GitHub Actions workflow or action Claude
# just wrote, and hands any findings back, so they are fixed before CI fails on
# them. It runs only in a repo that already mentions zizmor: one that never
# chose the audit would get findings nobody asked for.
#
# Exit 2 shows stderr to Claude. The write has already landed, so nothing is
# undone. Any failure other than a finding stays silent.
set -uo pipefail

file=$(jq -r '.tool_input.file_path // ""' 2>/dev/null)
case $file in
*/.github/workflows/*.yml | */.github/workflows/*.yaml | */action.yml | */action.yaml) ;;
*) exit 0 ;;
esac
[[ -f $file ]] || exit 0

root=$(git -C "$(dirname "$file")" rev-parse --show-toplevel 2>/dev/null) || exit 0
cd "$root" || exit 0
git grep -qI --untracked zizmor 2>/dev/null || exit 0

# mise names the version the repo pins, which is the one its CI runs.
zizmor=$(mise which zizmor 2>/dev/null || command -v zizmor) || exit 0

# Offline skips the audits that need a GitHub token and keeps each edit quick.
findings=$("$zizmor" --quiet --offline --color never "$file" 2>/dev/null)
status=$?

# zizmor exits 11 to 14 for findings, by severity. Other codes are its errors.
((status >= 11 && status <= 14)) || exit 0
{
  echo "zizmor found problems in $file. The edit is saved. Fix the ones this change caused:"
  echo
  echo "$findings"
} >&2
exit 2
