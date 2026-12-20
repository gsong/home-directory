-- Updates what :Lazy sync leaves alone: Mason's packages and Treesitter's
-- parsers. update-all runs it headless after syncing the plugins:
--
--   nvim --headless '+lua require("update_tools").run()' +qa
--
-- Prints one line per change, and exits nvim with status 1 if a step failed.

local M = {}
local wait_for, say, report, parsers_without_revision

local TIMEOUT_MS = 20 * 60 * 1000

function M.run()
  require("lazy").load({ plugins = { "mason.nvim", "nvim-treesitter" } })
  local ok = M.mason()
  ok = M.treesitter() and ok
  if not ok then
    vim.cmd("cquit 1")
  end
end

-- Refreshes Mason's registry, then reinstalls each package whose installed
-- version differs from the registry's latest. :MasonUpdate does only the
-- refresh; the upgrade is the U key in :Mason, which has no command.
function M.mason()
  local registry = require("mason-registry")
  local refreshed, err = wait_for(function(done)
    registry.update(done)
  end)
  if not refreshed then
    return report("mason: registry refresh failed: " .. tostring(err))
  end
  local ok = true
  for _, pkg in ipairs(registry.get_installed_packages()) do
    local from, to = pkg:get_installed_version(), pkg:get_latest_version()
    if from ~= to then
      local installed, why = wait_for(function(done)
        pkg:install({ version = to }, done)
      end)
      if installed then
        say(("mason: %s %s -> %s"):format(pkg.name, tostring(from), to))
      else
        ok = report(("mason: %s upgrade failed: %s"):format(pkg.name, tostring(why)))
      end
    end
  end
  say("mason: done")
  return ok
end

-- Rebuilds each installed parser whose revision differs from the one the
-- nvim-treesitter plugin pins. :Lazy sync does this only when the plugin
-- itself changes. update() crashes on a parser with no revision file, so
-- such parsers are reinstalled first, which writes the file.
function M.treesitter()
  local ok, result = pcall(function()
    local ts = require("nvim-treesitter")
    local unknown = parsers_without_revision()
    if #unknown > 0 then
      say("treesitter: reinstalling, no revision file: " .. table.concat(unknown, " "))
      if not ts.install(unknown, { force = true }):wait(TIMEOUT_MS) then
        return false
      end
    end
    return ts.update(nil, { summary = true }):wait(TIMEOUT_MS)
  end)
  if not ok or result == false then
    return report("treesitter: update failed: " .. tostring(result))
  end
  say("treesitter: done")
  return true
end

-- Calls start(done) and waits for done(success, value), as Mason's callbacks
-- report. Returns success and value, or false on timeout.
wait_for = function(start)
  local finished, success, value = false, false, nil
  start(function(s, v)
    finished, success, value = true, s, v
  end)
  if not vim.wait(TIMEOUT_MS, function()
    return finished
  end, 200) then
    return false, "timed out"
  end
  return success, value
end

-- The installed parsers that have no parser-info/<lang>.revision file.
parsers_without_revision = function()
  local site = vim.fn.stdpath("data") .. "/site"
  local langs = {}
  for _, so in ipairs(vim.fn.glob(site .. "/parser/*.so", false, true)) do
    local lang = vim.fn.fnamemodify(so, ":t:r")
    if vim.fn.filereadable(site .. "/parser-info/" .. lang .. ".revision") == 0 then
      table.insert(langs, lang)
    end
  end
  return langs
end

say = function(line)
  io.stdout:write(line, "\n")
end

report = function(line)
  io.stderr:write(line, "\n")
  return false
end

return M
