# hosseingt plugin marketplace

A marketplace of Claude plugins.

## Use it

In Claude Code:

```
/plugin marketplace add hosseingt/claude
/plugin install starter@hosseingt
```

Start a new session (or run `/reload-plugins`), then try `/starter:hello`.

To get later changes: `/plugin marketplace update hosseingt`, then
`claude plugin update starter@hosseingt` in a terminal.

## Plugins

- [`usage-line`](plugins/usage-line): context, 5-hour and weekly usage in one
  line above the prompt.
- `starter`: an example to copy.

## Add a plugin

1. Copy `plugins/starter` to `plugins/<name>` and set `name` and `description`
   in its `.claude-plugin/plugin.json`.
2. Add what it needs, at the plugin's root (not inside `.claude-plugin/`):
   - `skills/<skill>/SKILL.md`: skills, run as `/<name>:<skill>`
   - `agents/<agent>.md`: subagents
   - `hooks/hooks.json`: hooks
   - `.mcp.json`: MCP servers
3. Add an entry to `plugins` in `.claude-plugin/marketplace.json`.
4. Check it with `claude plugin validate .` and
   `claude plugin validate plugins/<name>`, then commit and push.

Plugins here have no `version`, so each new commit counts as an update. If you
set a `version` in `plugin.json`, users get updates only when you change it.
