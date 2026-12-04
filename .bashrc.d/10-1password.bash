# On a remote machine, load the 1Password service-account token from the login
# keychain, so `op` works without the 1Password app. Store the token once with:
#
#   security add-generic-password -s op-service-account -a "$USER" -w
#
# A workstation (no ~/.config/machine-role, or any other role) signs in through
# the app and never reads the keychain here.
machine_role=$(cat "${HOME}/.config/machine-role" 2>/dev/null || echo workstation)
if [[ $machine_role == remote ]]; then
	# A missing item leaves the token unset, so the shell starts without noise.
	if op_token=$(security find-generic-password -s op-service-account -a "$USER" -w 2>/dev/null); then
		export OP_SERVICE_ACCOUNT_TOKEN=$op_token
	fi
	unset -v op_token
fi
unset -v machine_role
