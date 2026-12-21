# Security Policy

## Scope

This policy covers the plugins and the marketplace catalog in this repository (`.claude-plugin/marketplace.json` and everything under `plugins/`).

Plugins run with your user's permissions and without a sandbox. Hooks, monitors, MCP and LSP servers, and `bin/` executables are not restricted by Claude Code's permission rules. Treat any plugin, including those from this marketplace, as code you are choosing to run.

Vulnerabilities in Claude Code itself are not handled here. Report them to Anthropic through their own channels.

## Rules for contributors

- **No secrets.** Never commit tokens, API keys, passwords, or private keys, in code, docs, examples, or config files. If one is committed by mistake, treat it as leaked: revoke it first, then remove it from the repository.
- **No absolute paths.** Do not hardcode paths such as `/Users/<name>/...`, `C:\...`, or `/home/<name>/...`. They break on other machines and expose local details. Use `${CLAUDE_PLUGIN_ROOT}` or paths relative to the plugin.
- **Declare what you access.** Document in the README which hosts and resources a plugin contacts.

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

## If a release is unsafe

A published version cannot be deleted or changed, so the response is to ship a new version and tell users. Steps, in order:

1. **Stop the spread.** Do not merge other changes to the affected plugin until the problem is understood.
2. **Rotate any exposed secret** right away, then remove it from the repository history.
3. **Publish a fix as a new patch version** using the rollback steps in [RELEASING.md](RELEASING.md). Do not reuse the bad version number.
4. **If the plugin must not run at all**, tell users to uninstall it: `claude plugin uninstall <plugin-name>`. To remove it from users' machines in a future release, set `forceRemoveDeletedPlugins` (see [RELEASING.md](RELEASING.md)).
5. **Publish a GitHub security advisory** under the repository's **Security** tab, naming the affected versions and the fixed version.
6. **Add a changelog entry** that describes the problem, the affected versions, and what users must do.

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
