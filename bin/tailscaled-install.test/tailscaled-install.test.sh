#!/usr/bin/env bash
# Tests tailscaled-install in a temporary folder, with stubs for brew, sudo,
# chown, launchctl and tailscale, so nothing outside that folder changes.
#
#   bin/tailscaled-install.test/tailscaled-install.test.sh

set -uo pipefail

BIN=$(cd "$(dirname "$0")/.." && pwd)
FAILS=0

main() {
	test_does_nothing_without_the_formula
	test_first_run_replaces_the_homebrew_service
	test_second_run_needs_no_password
	test_new_version_is_copied_and_restarted
	test_broken_program_leaves_the_running_one_alone
	test_fails_when_tailscale_does_not_come_back
	if ((FAILS)); then
		echo "$FAILS failed"
		exit 1
	fi
	echo "all passed"
}

test_does_nothing_without_the_formula() {
	setup
	rm -r "$T/brew/opt"
	run_install
	expect_status 0
	expect_no_log '^sudo'
}

test_first_run_replaces_the_homebrew_service() {
	setup
	run_install
	expect_status 0
	cmp -s "$SOURCE" "$DEST" || fail "the program was not copied"
	[[ ! -e $OLD_PLIST ]] || fail "Homebrew's plist stayed"
	plutil -lint -s "$PLIST" || fail "the new plist is not valid"
	[[ $(plutil -extract ProgramArguments.0 raw "$PLIST") == "$DEST" ]] || fail "the plist runs another program"
	! grep -q "$T/brew" "$PLIST" || fail "the plist still names Homebrew's folder"
	expect_log "^chown root:wheel $DEST.new\$"
	expect_log '^launchctl bootout system/sh.brew.tailscale$'
	expect_log "^launchctl bootstrap system $PLIST\$"
}

test_second_run_needs_no_password() {
	setup
	run_install
	: >"$T/log"
	run_install
	expect_status 0
	expect_no_log '^sudo'
}

test_new_version_is_copied_and_restarted() {
	setup
	run_install
	: >"$T/log"
	echo '# newer' >>"$SOURCE"
	run_install
	expect_status 0
	cmp -s "$SOURCE" "$DEST" || fail "the newer program was not copied"
	expect_log '^launchctl bootout system/com.tailscale.tailscaled$'
	expect_log "^launchctl bootstrap system $PLIST\$"
}

test_broken_program_leaves_the_running_one_alone() {
	setup
	printf '#!/bin/sh\nexit 1\n' >"$SOURCE"
	run_install
	expect_status 1
	[[ -e $OLD_PLIST ]] || fail "Homebrew's plist was removed"
	[[ ! -e $DEST ]] || fail "the broken program was installed"
	expect_no_log '^launchctl bootout'
}

test_fails_when_tailscale_does_not_come_back() {
	setup
	TAILSCALE_STATUS=1 run_install
	expect_status 1
	grep -q 'did not reconnect' "$T/err" || fail "stderr does not say why"
}

setup() {
	T=$(mktemp -d)
	SOURCE=$T/brew/opt/tailscale/bin/tailscaled
	DEST=$T/root/usr/local/bin/tailscaled
	PLIST=$T/root/Library/LaunchDaemons/com.tailscale.tailscaled.plist
	OLD_PLIST=$T/root/Library/LaunchDaemons/sh.brew.tailscale.plist
	mkdir -p "$T/stubs" "$(dirname "$SOURCE")" "$(dirname "$PLIST")" "$T/loaded"
	: >"$T/log"
	: >"$OLD_PLIST"
	touch "$T/loaded/sh.brew.tailscale"
	printf '#!/bin/sh\nexit 0\n' >"$SOURCE"
	chmod +x "$SOURCE"
	stub brew "echo '$T/brew'"
	printf '#!/bin/sh\necho sudo >>%q\nexec "$@"\n' "$T/log" >"$T/stubs/sudo"
	chmod +x "$T/stubs/sudo"
	stub chown ''
	# shellcheck disable=SC2016 # the stub expands TAILSCALE_STATUS when it runs
	stub tailscale 'exit ${TAILSCALE_STATUS:-0}'
	# Keeps one file per loaded service, so print and bootout answer truthfully.
	stub launchctl "
		case \$1 in
		print) test -e '$T/loaded/'\"\${2#system/}\" ;;
		bootout) rm '$T/loaded/'\"\${2#system/}\" ;;
		bootstrap) touch '$T/loaded/'\"\$(basename \"\$3\" .plist)\" ;;
		esac"
}

stub() {
	printf '#!/bin/sh\necho "%s $*" >>%q\n%s\n' "$1" "$T/log" "$2" >"$T/stubs/$1"
	chmod +x "$T/stubs/$1"
}

run_install() {
	STATUS=0
	PATH="$T/stubs:$PATH" TAILSCALED_INSTALL_ROOT=$T/root TAILSCALED_INSTALL_WAIT=1 \
		TAILSCALED_INSTALL_PATH="$T/stubs:/usr/bin:/bin:/usr/sbin:/sbin" \
		"$BIN/tailscaled-install" >"$T/out" 2>"$T/err" || STATUS=$?
}

expect_status() {
	((STATUS == $1)) || fail "status $STATUS, want $1\n$(cat "$T/out" "$T/err")"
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
