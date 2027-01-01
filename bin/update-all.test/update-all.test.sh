#!/usr/bin/env bash
# Tests update-all with a stub for every tool it calls. Each stub logs its
# arguments, and one named in FAIL_CMD exits 1, so nothing is installed.
#
#   bin/update-all.test/update-all.test.sh

set -uo pipefail

BIN=$(cd "$(dirname "$0")/.." && pwd)
FAILS=0
TOOLS=(brew-install brew tailscaled-install mise uv-install npx gh npm pnpm nvim claude update-plugins cc-prune)

main() {
	test_every_step_runs_in_order
	test_a_failed_step_does_not_stop_the_rest
	test_named_steps_run_alone
	test_gh_step_upgrades_every_extension
	test_unknown_step_prints_usage
	test_busy_uv_cache_skips_the_prune
	test_failed_uv_prune_with_no_uv_running_fails
	test_unused_npx_folders_are_deleted
	test_changes_in_home_directory_are_named
	test_nvim_step_syncs_plugins
	test_nvim_step_updates_tools_after_plugins
	test_claude_step_updates_plugins_before_pruning
	test_failed_plugin_update_fails_the_claude_step
	if ((FAILS)); then
		echo "$FAILS failed"
		exit 1
	fi
	echo "all passed"
}

test_every_step_runs_in_order() {
	setup
	run_update
	expect_status 0
	expect_out '^update-all: ok$'
	local calls
	calls=$(cut -d' ' -f1 "$T/log" | uniq | paste -sd' ' -)
	[[ $calls == 'brew-install brew tailscaled-install mise uv-install mise npx gh npm pnpm nvim claude update-plugins cc-prune' ]] ||
		fail "calls ran as: $calls"
}

test_a_failed_step_does_not_stop_the_rest() {
	setup
	FAIL_CMD=npx run_update
	expect_status 1
	expect_out '^update-all: failed: skills$'
	expect_log '^cc-prune'
}

test_named_steps_run_alone() {
	setup
	run_update claude
	expect_status 0
	expect_log '^claude update$'
	expect_no_log '^brew'
}

test_gh_step_upgrades_every_extension() {
	setup
	run_update gh
	expect_status 0
	expect_log '^gh extension upgrade --all$'
}

test_unknown_step_prints_usage() {
	setup
	run_update nope
	expect_status 2
	expect_no_log .
}

test_busy_uv_cache_skips_the_prune() {
	setup
	PGREP_STATUS=0 FAIL_CMD=mise run_update uv
	expect_status 0
	expect_out "^uv cache prune skipped"
}

test_failed_uv_prune_with_no_uv_running_fails() {
	setup
	PGREP_STATUS=1 FAIL_CMD=mise run_update uv
	expect_status 1
	expect_out "^update-all: failed: uv\$"
}

test_unused_npx_folders_are_deleted() {
	setup
	mkdir -p "$T/npm-cache/_npx/idle/node_modules" "$T/npm-cache/_npx/busy/node_modules"
	echo "node $T/npm-cache/_npx/busy/node_modules/.bin/server" >"$T/ps-out"
	run_update npm
	expect_status 0
	[[ ! -e $T/npm-cache/_npx/idle ]] || fail "idle npx folder stayed"
	[[ -e $T/npm-cache/_npx/busy ]] || fail "busy npx folder was deleted"
}

test_changes_in_home_directory_are_named() {
	setup
	git init -q "$T/home/.home-directory"
	touch "$T/home/.home-directory/new-skill.md"
	run_update pnpm
	expect_out '^update-all: ~/.home-directory has changes to commit:$'
	expect_out '^new-skill.md$'
}

test_nvim_step_syncs_plugins() {
	setup
	run_update nvim
	expect_status 0
	expect_log '^nvim --headless \+Lazy! sync \+qa$'
}

test_nvim_step_updates_tools_after_plugins() {
	setup
	run_update nvim
	expect_status 0
	local calls
	calls=$(paste -sd'|' - <"$T/log")
	[[ $calls == "nvim --headless +Lazy! sync +qa|nvim --headless +try | execute 'lua require(\"update_tools\").run()' | catch | call writefile([v:exception], '/dev/stderr') | cquit 1 | endtry +qa" ]] ||
		fail "nvim ran as: $calls"
}

test_claude_step_updates_plugins_before_pruning() {
	setup
	run_update claude
	expect_status 0
	local calls
	calls=$(paste -sd'|' - <"$T/log")
	[[ $calls == 'claude update|update-plugins --clean|cc-prune ' ]] ||
		fail "claude step ran as: $calls"
}

test_failed_plugin_update_fails_the_claude_step() {
	setup
	FAIL_CMD=update-plugins run_update claude
	expect_status 1
	expect_out '^update-all: failed: claude$'
}

setup() {
	T=$(mktemp -d)
	mkdir -p "$T/stubs" "$T/home" "$T/npm-cache"
	: >"$T/log"
	: >"$T/ps-out"
	local tool
	for tool in "${TOOLS[@]}"; do
		cat >"$T/stubs/$tool" <<-EOF
			#!/bin/sh
			echo "$tool \$*" >>"$T/log"
			[ "$tool \$1 \$2" = "npm config get" ] && echo "$T/npm-cache"
			[ "\${FAIL_CMD:-}" = "$tool" ] && exit 1
			exit 0
		EOF
		chmod +x "$T/stubs/$tool"
	done
	printf '#!/bin/sh\ncat %q\n' "$T/ps-out" >"$T/stubs/ps"
	# shellcheck disable=SC2016 # the stub expands PGREP_STATUS when it runs
	printf '#!/bin/sh\nexit ${PGREP_STATUS:-1}\n' >"$T/stubs/pgrep"
	chmod +x "$T/stubs/ps"
	chmod +x "$T/stubs/pgrep"
}

run_update() {
	STATUS=0
	HOME=$T/home PATH="$T/stubs:$PATH" "$BIN/update-all" "$@" >"$T/out" 2>"$T/err" || STATUS=$?
}

expect_status() {
	((STATUS == $1)) || fail "status $STATUS, want $1\n$(cat "$T/out" "$T/err")"
}

expect_out() {
	grep -qE -- "$1" "$T/out" || fail "stdout lacks /$1/:\n$(cat "$T/out")"
}

expect_log() {
	grep -qE -- "$1" "$T/log" || fail "log lacks /$1/:\n$(cat "$T/log")"
}

expect_no_log() {
	! grep -qE -- "$1" "$T/log" || fail "log has /$1/:\n$(cat "$T/log")"
}

fail() {
	FAILS=$((FAILS + 1))
	printf '%s: %b\n' "${FUNCNAME[2]}" "$1"
}

main
