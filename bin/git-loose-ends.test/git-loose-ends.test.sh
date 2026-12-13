#!/usr/bin/env bash
# Tests git-loose-ends and git-loose-ends-scan against real git repos in a
# temp folder. A stub `ssh` on PATH runs the remote scan locally, so no Mac is
# reached.
#
#   bin/git-loose-ends.test/git-loose-ends.test.sh

set -uo pipefail

BIN=$(cd "$(dirname "$0")/.." && pwd)
FAILS=0

main() {
	setup_repos
	test_clean_repo_is_not_listed
	test_uncommitted_and_untracked_files_are_listed
	test_unpushed_commits_are_listed
	test_branch_without_upstream_is_listed
	test_repo_without_remote_is_listed_under_its_folder
	test_stash_is_listed
	test_repos_inside_node_modules_are_skipped
	test_each_host_gets_its_own_section
	test_unreachable_host_is_reported
	test_narrow_terminal_puts_problems_under_the_name
	test_hide_no_remote_drops_repos_with_only_that_problem
	if ((FAILS)); then
		echo "$FAILS failed"
		exit 1
	fi
	echo "all passed"
}

test_clean_repo_is_not_listed() {
	run_loose_ends
	expect_no_out 'clean'
}

test_uncommitted_and_untracked_files_are_listed() {
	run_loose_ends
	expect_out '^  dirty +1 changed · 1 untracked$'
}

test_unpushed_commits_are_listed() {
	run_loose_ends
	expect_out '^  ahead +1 unpushed on main$'
}

test_branch_without_upstream_is_listed() {
	run_loose_ends
	expect_out '^  wip +no upstream: wip$'
}

test_repo_without_remote_is_listed_under_its_folder() {
	run_loose_ends
	expect_out '^group/$'
	expect_out '^  local-only +no remote$'
}

test_stash_is_listed() {
	run_loose_ends
	expect_out '^  stashed +1 stash$'
}

test_repos_inside_node_modules_are_skipped() {
	run_loose_ends
	expect_no_out 'node_modules|pkg'
}

test_each_host_gets_its_own_section() {
	LOOSE_ENDS_HOSTS="silver fakehost" run_loose_ends
	expect_out '^ ?silver +5 repos need attention'
	expect_out '^ ?fakehost +5 repos need attention'
}

test_unreachable_host_is_reported() {
	LOOSE_ENDS_HOSTS="silver downhost" run_loose_ends
	expect_out '^ ?downhost +unreachable'
	expect_status 0
}

test_narrow_terminal_puts_problems_under_the_name() {
	COLUMNS=50 run_loose_ends
	expect_out '^  dirty$'
	expect_out '^    1 changed · 1 untracked$'
}

test_hide_no_remote_drops_repos_with_only_that_problem() {
	echo new >"$ROOT/group/local-only/untracked"
	run_loose_ends --hide-no-remote
	rm -f "$ROOT/group/local-only/untracked"
	expect_out '^  local-only +1 untracked$'
	expect_no_out 'no remote'
	git init -q "$ROOT/group/bare-local"
	commit "$ROOT/group/bare-local" first
	run_loose_ends --hide-no-remote
	rm -rf "$ROOT/group/bare-local"
	expect_no_out 'bare-local'
	expect_out 'silver +4 repos need attention'
}

# --- helpers ---

setup_repos() {
	TMP=$(mktemp -d)
	trap 'rm -rf "$TMP"' EXIT
	ROOT=$TMP/src
	export GIT_CONFIG_GLOBAL=$TMP/gitconfig
	git config --global user.name test
	git config --global user.email test@example.com
	git config --global init.defaultBranch main
	mkdir -p "$ROOT/group" "$TMP/bin"

	git init -q --bare "$TMP/origin.git"
	git -C "$TMP" clone -q origin.git seed 2>/dev/null
	commit "$TMP/seed" first
	git -C "$TMP/seed" push -q origin main

	for name in clean dirty ahead wip stashed; do
		git -C "$ROOT" clone -q "$TMP/origin.git" "$name"
	done
	echo change >"$ROOT/dirty/first"
	echo new >"$ROOT/dirty/untracked"
	commit "$ROOT/ahead" second
	git -C "$ROOT/wip" switch -q -c wip
	echo change >"$ROOT/stashed/first"
	git -C "$ROOT/stashed" stash -q

	git init -q "$ROOT/group/local-only"
	commit "$ROOT/group/local-only" first

	mkdir -p "$ROOT/clean/node_modules/pkg"
	git init -q "$ROOT/clean/node_modules/pkg"
	echo node_modules >"$ROOT/clean/.git/info/exclude"

	# The stub runs the scan script from stdin locally; downhost fails like
	# an ssh that can't connect.
	cat >"$TMP/bin/ssh" <<-'EOF'
		#!/usr/bin/env bash
		# ssh [options] HOST bash -s -- [ROOT]
		while [[ $1 != bash ]]; do host=$1; shift; done
		[[ $host == downhost ]] && { echo "ssh: connect to host downhost: timed out" >&2; exit 255; }
		shift
		exec bash "$@"
	EOF
	chmod +x "$TMP/bin/ssh"
}

commit() {
	echo "$2" >"$1/$2"
	git -C "$1" add "$2"
	git -C "$1" commit -q -m "$2"
}

run_loose_ends() {
	STATUS=0
	OUT=$(PATH="$TMP/bin:$PATH" LOOSE_ENDS_ROOT="$ROOT" LOOSE_ENDS_HOSTS="${LOOSE_ENDS_HOSTS:-silver}" \
		LOOSE_ENDS_LOCAL=silver COLUMNS="${COLUMNS:-120}" "$BIN/git-loose-ends" "$@" 2>&1) || STATUS=$?
	# shellcheck disable=SC2001 # strips every line
	OUT=$(sed "s/[[:space:]]*$//" <<<"$OUT") # rich pads table cells
}

fail() {
	echo "FAIL ${FUNCNAME[2]}: $1"
	# shellcheck disable=SC2001 # indents every line
	echo "$OUT" | sed 's/^/    /'
	FAILS=$((FAILS + 1))
}

expect_out() { grep -qE -- "$1" <<<"$OUT" || fail "output lacks /$1/"; }
expect_no_out() { ! grep -qE -- "$1" <<<"$OUT" || fail "output has /$1/"; }
expect_status() { [[ $STATUS == "$1" ]] || fail "status $STATUS, want $1"; }

main "$@"
