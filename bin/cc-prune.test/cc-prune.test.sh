#!/usr/bin/env bash
# Tests cc-prune against a fake HOME. Stub `ps` and `lsof` on PATH stand in for
# the running processes, so no real Claude files are touched.
#
#   bin/cc-prune.test/cc-prune.test.sh

set -uo pipefail

BIN=$(cd "$(dirname "$0")/.." && pwd)
FAILS=0

main() {
	test_unlisted_plugin_version_is_deleted
	test_listed_plugin_versions_stay
	test_version_marked_in_use_by_a_live_session_stays
	test_version_marked_by_a_dead_session_is_deleted
	test_version_a_process_runs_from_stays
	test_profiles_are_pruned_by_their_own_list
	test_profile_with_unreadable_list_is_skipped
	test_old_temp_git_folder_is_deleted_and_new_one_stays
	test_emptied_plugin_folder_is_removed
	test_old_claude_binaries_are_deleted
	test_open_claude_binary_stays
	test_dry_run_deletes_nothing
	if ((FAILS)); then
		echo "$FAILS failed"
		exit 1
	fi
	echo "all passed"
}

test_unlisted_plugin_version_is_deleted() {
	setup
	run_prune
	expect_gone "$H/.claude/plugins/cache/mkt/tool/1.0.0"
	expect_out '^deleted ~/.claude/plugins/cache/mkt/tool/1.0.0$'
}

test_listed_plugin_versions_stay() {
	setup
	run_prune
	expect_kept "$H/.claude/plugins/cache/mkt/tool/2.0.0"
	expect_kept "$H/.claude/plugins/cache/mkt/other/1.1.0"
}

test_version_marked_in_use_by_a_live_session_stays() {
	setup
	mkdir -p "$H/.claude/plugins/cache/mkt/tool/1.0.0/.in_use"
	touch "$H/.claude/plugins/cache/mkt/tool/1.0.0/.in_use/$$"
	run_prune
	expect_kept "$H/.claude/plugins/cache/mkt/tool/1.0.0"
}

test_version_marked_by_a_dead_session_is_deleted() {
	setup
	mkdir -p "$H/.claude/plugins/cache/mkt/tool/1.0.0/.in_use"
	touch "$H/.claude/plugins/cache/mkt/tool/1.0.0/.in_use/999999"
	run_prune
	expect_gone "$H/.claude/plugins/cache/mkt/tool/1.0.0"
}

test_version_a_process_runs_from_stays() {
	setup
	echo "bash $H/.claude/plugins/cache/mkt/tool/1.0.0/scripts/watcher" >"$T/ps-out"
	run_prune
	expect_kept "$H/.claude/plugins/cache/mkt/tool/1.0.0"
}

test_profiles_are_pruned_by_their_own_list() {
	setup
	local p=$H/.claude-profiles/work/plugins
	mkdir -p "$p/cache/mkt/tool/1.0.0" "$p/cache/mkt/tool/2.0.0"
	installed "$p" "$p/cache/mkt/tool/1.0.0"
	run_prune
	expect_kept "$p/cache/mkt/tool/1.0.0"
	expect_gone "$p/cache/mkt/tool/2.0.0"
}

test_profile_with_unreadable_list_is_skipped() {
	setup
	local p=$H/.claude-profiles/broken/plugins
	mkdir -p "$p/cache/mkt/tool/1.0.0"
	echo 'not json' >"$p/installed_plugins.json"
	run_prune
	expect_kept "$p/cache/mkt/tool/1.0.0"
	expect_err 'skipping ~/.claude-profiles/broken'
}

test_old_temp_git_folder_is_deleted_and_new_one_stays() {
	setup
	local c=$H/.claude/plugins/cache
	mkdir -p "$c/temp_git_old/.git/objects" "$c/temp_git_new/.git/objects"
	touch -t 202001010000 "$c/temp_git_old"
	run_prune
	expect_gone "$c/temp_git_old"
	expect_kept "$c/temp_git_new"
}

test_emptied_plugin_folder_is_removed() {
	setup
	mkdir -p "$H/.claude/plugins/cache/gone-mkt/dropped/0.1.0"
	run_prune
	expect_gone "$H/.claude/plugins/cache/gone-mkt"
}

test_old_claude_binaries_are_deleted() {
	setup
	run_prune
	expect_gone "$H/.local/share/claude/versions/1.0.0"
	expect_kept "$H/.local/share/claude/versions/3.0.0"
}

test_open_claude_binary_stays() {
	setup
	echo "n$H/.local/share/claude/versions/2.0.0" >"$T/lsof-out"
	run_prune
	expect_kept "$H/.local/share/claude/versions/2.0.0"
	expect_gone "$H/.local/share/claude/versions/1.0.0"
}

test_dry_run_deletes_nothing() {
	setup
	run_prune --dry-run
	expect_kept "$H/.claude/plugins/cache/mkt/tool/1.0.0"
	expect_kept "$H/.local/share/claude/versions/1.0.0"
	expect_out '^would delete ~/.claude/plugins/cache/mkt/tool/1.0.0$'
	expect_out '^cc-prune: would free '
}

# A fake HOME with ~/.claude listing tool 2.0.0 and other 1.1.0, an unlisted
# tool 1.0.0, and three Claude binaries with 3.0.0 current.
setup() {
	T=$(mktemp -d)
	H=$T/home
	local p=$H/.claude/plugins v
	mkdir -p "$p/cache/mkt/tool/1.0.0" "$p/cache/mkt/tool/2.0.0" "$p/cache/mkt/other/1.1.0"
	installed "$p" "$p/cache/mkt/tool/2.0.0" "$p/cache/mkt/other/1.1.0"
	mkdir -p "$H/.local/share/claude/versions" "$H/.local/bin"
	for v in 1.0.0 2.0.0 3.0.0; do
		echo "binary $v" >"$H/.local/share/claude/versions/$v"
	done
	ln -s "$H/.local/share/claude/versions/3.0.0" "$H/.local/bin/claude"
	mkdir -p "$T/stubs"
	: >"$T/ps-out"
	: >"$T/lsof-out"
	printf '#!/bin/sh\ncat %q\n' "$T/ps-out" >"$T/stubs/ps"
	printf '#!/bin/sh\ncat %q\n' "$T/lsof-out" >"$T/stubs/lsof"
	chmod +x "$T/stubs/ps" "$T/stubs/lsof"
}

# Writes PLUGINS/installed_plugins.json listing each INSTALL-PATH.
installed() {
	local p=$1
	shift
	printf '%s\n' "$@" | jq -R . | jq -s '{version: 2, plugins: {"x@mkt": [.[] | {scope: "user", installPath: .}]}}' \
		>"$p/installed_plugins.json"
}

run_prune() {
	HOME=$H PATH="$T/stubs:$PATH" "$BIN/cc-prune" "$@" >"$T/out" 2>"$T/err"
}

expect_gone() {
	[[ ! -e $1 ]] || fail "expected $1 to be deleted"
}

expect_kept() {
	[[ -e $1 ]] || fail "expected $1 to stay"
}

expect_out() {
	grep -qE -- "$1" "$T/out" || fail "stdout lacks /$1/:\n$(cat "$T/out")"
}

expect_err() {
	grep -qE -- "$1" "$T/err" || fail "stderr lacks /$1/:\n$(cat "$T/err")"
}

fail() {
	FAILS=$((FAILS + 1))
	printf '%s: %b\n' "${FUNCNAME[2]}" "$1"
}

main
