# Shared Chrome: silver shares a repo's Chrome, with its sign-ins, with grey.
# `mise run browser:share` on silver forwards the repo's Chrome to the Rex host
# in AGENT_BROWSER_SHARE_TO. That manual share is the fallback: the share
# watcher (bin/share-watcher) answers requests without it, using its own
# allowlist. The browser plugin's `connect` on grey or sahaj
# drives it when AGENT_BROWSER_SHARED_FROM is set. macOS adds -2, -3 to a
# LocalHostName that clashes on the network, so match the name as a prefix.
case $(scutil --get LocalHostName 2>/dev/null) in
silver | silver-*) export AGENT_BROWSER_SHARE_TO=grey ;;
grey | grey-* | sahaj | sahaj-*) export AGENT_BROWSER_SHARED_FROM=silver ;;
esac
