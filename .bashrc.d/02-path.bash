[[ -d ~/bin ]] && export PATH=${HOME}/bin:$PATH
[[ -d ~/.local/bin ]] && export PATH=${HOME}/.local/bin:$PATH
# ccp shim: must precede ~/.local/bin, where the real claude lives.
[[ -d ~/.local/share/ccp/bin ]] && export PATH=${HOME}/.local/share/ccp/bin:$PATH

[[ -d "${HOME}/.docker/bin" ]] && export PATH="${PATH}:${HOME}/.docker/bin"
