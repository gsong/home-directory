-- Options are automatically loaded before lazy.nvim startup
-- Default options that are always set: https://github.com/LazyVim/LazyVim/blob/main/lua/lazyvim/config/options.lua
-- Add any additional options here

vim.g.lazyvim_prettier_needs_config = false
vim.g.snacks_animate = false
vim.opt.relativenumber = false
-- Searches ignore case even when the pattern has capitals (LazyVim enables smartcase).
vim.opt.ignorecase = true
vim.opt.smartcase = false

if (vim.env.VIMRUNTIME and vim.env.VIMRUNTIME:lower():find("vimr")) or vim.g.neovide then
  vim.o.background = "light"
  if vim.g.neovide then
    vim.o.guifont = "SauceCodePro NF:h14"
  end
else
  vim.o.background = "dark"
end
