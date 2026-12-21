# Security Policy

## Scope

This policy covers the plugins and the marketplace catalog in this repository (`.claude-plugin/marketplace.json` and everything under `plugins/`).

Plugins run with your user's permissions and without a sandbox. Hooks, monitors, MCP and LSP servers, and `bin/` executables are not restricted by Claude Code's permission rules. Treat any plugin, including those from this marketplace, as code you are choosing to run.

Vulnerabilities in Claude Code itself are not handled here. Report them to Anthropic through their own channels.

## Supported versions

Only the latest released version of each plugin receives security fixes. Older versions are not patched; users should update to the latest release (see [RELEASING.md](RELEASING.md)).

## Reporting a vulnerability

Please do **not** open a public issue or pull request for a security problem.

Report it privately using GitHub's private vulnerability reporting:

1. Go to the repository's **Security** tab.
2. Click **Report a vulnerability**.
3. Describe the issue, the affected plugin and version, steps to reproduce, and the potential impact.

If that option is not available, open a regular GitHub issue that says only that you have a security report and asks for a private contact. Do not include details in the public issue.

Please include:

- the plugin name and version (from `plugin.json`) and the commit or tag you tested;
- a minimal reproduction or proof of concept;
- what an attacker could do and under what conditions;
- whether you plan to publish the details, and when.

## What to expect

- We will acknowledge your report as soon as we can and will keep you updated on progress.
- We will confirm whether the issue is valid, work on a fix, and publish a new plugin version with a changelog entry that credits you, unless you ask to stay anonymous.
- We ask that you give us a reasonable window to release a fix before public disclosure.

## Protecting users of this marketplace

Before installing any plugin, you can review it:

```bash
claude plugin marketplace list
claude plugin details <plugin-name>
```

Read `hooks/hooks.json`, `.mcp.json`, and every file in `bin/` and `scripts/`. To remove a plugin:

```bash
claude plugin uninstall <plugin-name>
```

Pin third-party sources to a specific commit (`sha`) and avoid auto-update for plugins you have not reviewed.
