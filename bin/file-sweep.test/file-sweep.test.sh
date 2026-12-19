#!/usr/bin/env bash
# Tests file-sweep's scope against a fake HOME, in dry-run mode so nothing
# moves. Ages come from the archive stamp xattr, which file-sweep reads before
# Spotlight, so the test does not depend on Spotlight indexing a temp folder.
# A stub logger keeps the test's lines out of the real system log.
#
#   bin/file-sweep.test/file-sweep.test.sh

set -uo pipefail

BIN=$(cd "$(dirname "$0")/.." && pwd)
FAILS=0
STAMP="local.file-sweep.archived-at"

main() {
	test_full_scope_sweeps_six_folders
	test_downloads_scope_sweeps_only_downloads_and_archive
	test_unknown_scope_fails_and_changes_nothing
	if ((FAILS)); then
		echo "$FAILS failed"
		exit 1
	fi
	echo "all passed"
}

test_full_scope_sweeps_six_folders() {
	setup
	run_sweep
	expect_out 'would archive old-download'
	expect_out "would trash $H/Library/Mobile Documents/com~apple~CloudDocs/temp/old-temp"
	expect_out 'done: 6 folders'
}

test_downloads_scope_sweeps_only_downloads_and_archive() {
	setup
	mkdir -p "$H/.config/file-sweep"
	echo downloads >"$H/.config/file-sweep/scope"
	run_sweep
	expect_out 'would archive old-download'
	expect_out "would trash $H/Downloads/Archive/old-archived"
	expect_no_out 'CloudDocs'
	expect_no_out 'Dropbox'
	expect_out 'done: 2 folders'
}

test_unknown_scope_fails_and_changes_nothing() {
	setup
	mkdir -p "$H/.config/file-sweep"
	echo everything >"$H/.config/file-sweep/scope"
	run_sweep
	expect_out 'FAILED: unknown scope "everything"'
	expect_no_out 'would'
	expect_status 1
}

# A fake HOME with all six folders, and one item older than its limit in
# Downloads, Archive and iCloud temp.
setup() {
	T=$(mktemp -d)
	H=$T/home
	local d
	for d in "Downloads/Archive" \
		"Library/Mobile Documents/iCloud~com~readdle~Scanner~PDF/Documents" \
		"Library/CloudStorage/Dropbox/Public" \
		"Library/CloudStorage/Dropbox/Personal/Notes/Trash" \
		"Library/Mobile Documents/com~apple~CloudDocs/temp"; do
		mkdir -p "$H/$d"
	done
	old_item "$H/Downloads/old-download"
	old_item "$H/Downloads/Archive/old-archived"
	old_item "$H/Library/Mobile Documents/com~apple~CloudDocs/temp/old-temp"
	printf '#!/bin/sh\nexit 0\n' >"$T/logger"
	chmod +x "$T/logger"
}

# An item stamped as added 60 days ago.
old_item() {
	touch "$1"
	/usr/bin/xattr -w "$STAMP" "$(($(date +%s) - 5184000))" "$1"
}

run_sweep() {
	HOME=$H FILE_SWEEP_LOGGER=$T/logger "$BIN/file-sweep" --dry-run >"$T/out" 2>&1
	STATUS=$?
}

expect_out() {
	grep -qF -- "$1" "$T/out" || fail "expected output to contain: $1"
}

expect_no_out() {
	! grep -qF -- "$1" "$T/out" || fail "expected output not to contain: $1"
}

expect_status() {
	[ "$STATUS" -eq "$1" ] || fail "expected exit $1, got $STATUS"
}

fail() {
	echo "FAIL ${FUNCNAME[2]}: $1"
	sed 's/^/    /' "$T/out"
	FAILS=$((FAILS + 1))
}

main
