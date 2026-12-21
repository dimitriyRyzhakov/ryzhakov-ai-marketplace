# Contributing to the marketplace

## Plugin structure

```
plugins/<plugin-name>/
├── .claude-plugin/plugin.json   # manifest only
├── skills/<skill-name>/SKILL.md
├── agents/*.md                  # optional
├── commands/*.md                # optional; prefer skills for new code
├── hooks/hooks.json             # optional
├── .mcp.json                    # optional
├── scripts/                     # scripts (not bin/)
├── CHANGELOG.md
└── README.md
```

- Components (`skills/`, `agents/`, `hooks/`) live at the **plugin root**, not inside `.claude-plugin/`.
- Paths in manifests start with `./`. Using `..` is not allowed.
- Files outside the plugin directory are not copied on install, so duplicate shared code inside the plugin.

## Naming rules

- Plugin and marketplace names: kebab-case (lowercase letters, digits, hyphens).
- A plugin's name must match its `name` in `plugin.json` and its entry in `.claude-plugin/marketplace.json`.
- Reserved prefixes for plugins: `claude-`, `anthropic-`, `anthropics-`, `cc-plugin-`.
- Names cannot change after publishing. To rename, add a `renames` map in `marketplace.json`.

## Versioning

- Set the version **only in `plugin.json`** (semver, e.g. `0.1.0`). Do not set it in the marketplace entry.
- Users receive updates **only when the version string changes**. New commits without a version bump will not reach them.
- Release steps, tagging, and troubleshooting are in [RELEASING.md](RELEASING.md).

## Checks before a PR

Run from the repository root:

```bash
claude plugin validate . --strict
for d in plugins/*/; do claude plugin validate "$d" --strict; done
```

GitHub Actions runs the same checks on every PR.

## Security

- Do not put tokens or keys in the repository or in `.mcp.json`. Declare secrets via `userConfig` with `sensitive: true`.
- Pin external sources to a commit (`sha`).
- Write hooks in exec form, or quote `"${CLAUDE_PLUGIN_ROOT}"` in shell form. Run scripts through an interpreter (`bash ...`).
- Document in the README which hosts and resources the plugin accesses.
- Report vulnerabilities privately as described in [SECURITY.md](SECURITY.md).
