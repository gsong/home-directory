# ${HOME} Setup

macOS dotfiles for JS/Python development.

> **Reading this as a reference?** This is one person's personal setup. The
> steps below are his, for his machines — don't run them. If you're new to
> macOS, start with
> [docs/macos-for-windows-devs.md](docs/macos-for-windows-devs.md) instead. It
> explains the concepts and points back at the files here as examples.

## What's Included

Shell (bash), git, and editor configs.

## Prerequisites

- macOS
- [Homebrew](https://brew.sh/)

## Setup

1. `brew install stow`
2. `git clone <this repo> ~/.home-directory && cd ~/.home-directory`, then set
   up the filter that keeps `autoMode` and `modelSettings` out of commits:

   ```bash
   git config filter.strip-local-settings.clean "jq --indent 2 'del(.autoMode, .modelSettings)'"
   git config filter.strip-local-settings.smudge cat
   git config filter.strip-local-settings.required true
   ```

   Keep the `smudge` line: with `required` set and no `smudge`, `git checkout`
   of `.claude/settings.json` fails and deletes the file.

   `autoMode` in `.claude/settings.json` describes the environments you work
   in, and this repo is public. Claude Code rewrites `modelSettings` whenever
   you change a model's effort level. The filter drops both when the file is
   staged. Your copy keeps them. A checkout, stash, or reset writes the
   committed file back without them, so save those blocks first.
3. `git submodule update --init --recursive`
4. `stow -R --no-folding --adopt -t ~ .`
   Note: `--adopt` moves any pre-existing files in `~` into the repo, overwriting
   the tracked versions. Check `git status` / `git diff` afterwards and reset
   anything you didn't mean to keep.
5. Start a new shell (so `.bashrc.d` sets `HOMEBREW_BUNDLE_FILE`), then run
   `bin/brew-install`.

   Remote machine (a lid-closed Mac you reach over the network): first run
   `mkdir -p ~/.config && echo remote > ~/.config/machine-role`, then start
   the new shell. Homebrew then installs `.Brewfile.remote`, and
   `bin/brew-install` skips the desktop-only steps (`brew cu` and
   `qlmanage -r`). Without the file, the machine uses `.Brewfile`.

   On a remote machine, new shells also export `OP_SERVICE_ACCOUNT_TOKEN`
   from the login keychain, so `op` works without the 1Password app. Store
   the service-account token once with
   `security add-generic-password -s op-service-account -a "$USER" -w`.
6. Switch to Homebrew's bash. The Brewfile installs it, but macOS only accepts a
   login shell listed in `/etc/shells`:

   ```bash
   echo "$(brew --prefix)/bin/bash" | sudo tee -a /etc/shells
   chsh -s "$(brew --prefix)/bin/bash"
   ```

   Open a new terminal window, then check `echo "$SHELL"`. Apple's `/bin/bash`
   is stuck at 3.2 (GPLv3), so this is what gets a current bash.
7. Create `~/.gitconfig.local` with your git identities. `.gitconfig` includes
   it, and stow doesn't manage it, so a fresh machine has no identity until you
   write this file. Copy [docs/gitconfig-local.example](docs/gitconfig-local.example)
   and fill it in. Per-client identities go in real files under
   `~/.config/git/`, never in this repo.
8. On a Mac that runs Karabiner-Elements, link its config directory by hand:

   ```bash
   ln -s ../.home-directory/.config/karabiner ~/.config/karabiner
   ```

   `.stow-local-ignore` skips this path, so stow won't do it for you. Karabiner
   rewrites `karabiner.json` by renaming a temp file over it. That replaces a
   file symlink with a real file and strands the repo copy without saying so.
   Linking the directory keeps the rename inside the repo.
9. On the Mac that runs Home Assistant: link the VM's autostart by hand, then
   load it:

   ```bash
   ln -s ../.home-directory/bin/home-assistant-vm ~/bin/home-assistant-vm
   ln -s ../../.home-directory/Library/LaunchAgents/local.home-assistant-vm.plist ~/Library/LaunchAgents/local.home-assistant-vm.plist
   launchctl bootstrap "gui/$(id -u)" ~/Library/LaunchAgents/local.home-assistant-vm.plist
   ```

   `.stow-local-ignore` skips both files, so other machines never get them.
   `.Brewfile.remote` installs VirtualBox only on that Mac, by its hostname. The
   agent starts the "Home Assistant" VirtualBox VM at login and shuts it down
   cleanly at logout. Create the VM first. On a machine without it, the agent
   exits and does nothing.

   To shut down, the agent types `host shutdown` at the VM's `ha >` console.
   The VM ignores its virtual power button. The console needs the VM's USB
   keyboard (`VBoxManage modifyvm "Home Assistant" --keyboard usb`). It needs
   no token and no network.

10. On the Mac that hosts Shared Chrome: link the share watcher, its
    allowlist and its launchd agent by hand, then load the agent:

    ```bash
    ln -s ../.home-directory/bin/share-watcher ~/bin/share-watcher
    ln -s ../../.home-directory/.config/agent-browser/share-allowlist ~/.config/agent-browser/share-allowlist
    ln -s ../../.home-directory/Library/LaunchAgents/local.share-watcher.plist ~/Library/LaunchAgents/local.share-watcher.plist
    launchctl bootstrap "gui/$(id -u)" ~/Library/LaunchAgents/local.share-watcher.plist
    ```

    `.stow-local-ignore` skips all three, so other machines never get them.
    The agent runs the browser plugin's share watcher from login. When a
    Claude session on another Mac asks for this Mac's Chrome, the watcher
    opens it and forwards it over Rex, if `share-allowlist` grants that host
    the repo's `chromeProfile`. The log is
    `~/Library/Logs/local.share-watcher.log`.

11. On a Mac that mounts the NAS shares (silver and grey): link the mount job
    by hand, then load it:

    ```bash
    ln -s ../../.home-directory/Library/LaunchAgents/local.mount-smb-shares.plist ~/Library/LaunchAgents/local.mount-smb-shares.plist
    launchctl bootstrap "gui/$(id -u)" ~/Library/LaunchAgents/local.mount-smb-shares.plist
    ```

    `.stow-local-ignore` skips the plist, so other machines never run the job.
    `bin/mount-smb-shares` picks the shares by hostname: silver mounts `buffy`
    and `india`, and grey mounts only `buffy`.

## Tests

`bin/run-tests` runs everything. Arguments pass through to node, so
`bin/run-tests --watch` works.

Call it rather than `node --test`. Bare `node --test` skips dot directories
when it looks for tests, so it silently misses every test under `.claude` and
`.bashrc.d` and still reports a green suite. The runner names those paths.

Inspired by <https://knowler.dev/blog/maintaining-dotfiles>.
