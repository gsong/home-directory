# On grey, stop a typed `sudo shutdown`, `reboot`, `halt` or `fdesetup authrestart`.
# They can kill Home Assistant's VM while it runs (home-assistant-setup issue #54).
# Scripts don't see this function. `command sudo ...` skips it on purpose.
if [[ ${HOSTNAME%%.*} == grey ]]; then
	sudo() {
		local args=("$@")
		# Skip sudo's own options and any VAR=value to reach the command.
		while (($#)); do
			case $1 in
			-[CDghpRTUu]) shift; (($#)) && shift ;;
			-* | *=*) shift ;;
			*) break ;;
			esac
		done
		case "${1##*/} ${2-}" in
		"shutdown "* | "reboot "* | "halt "* | "fdesetup authrestart")
			cat >&2 <<-'EOF'
				Not run: this can kill Home Assistant's VM while it runs.
				To restart grey:     ~/src/gsong/home-assistant-setup/scripts/restart-grey.sh
				To turn grey off:    ~/src/gsong/home-assistant-setup/scripts/shutdown-ha.sh && command sudo shutdown -h now
				To run it anyway:    put "command" in front of sudo
			EOF
			return 1
			;;
		esac
		command sudo "${args[@]}"
	}
fi
