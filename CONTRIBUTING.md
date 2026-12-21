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

## Manifest fields (`plugin.json`)

Only `name` is required. Fill in the rest so users can see where the plugin comes from.

| Field | Required | What it is |
| :- | :- | :- |
| `name` | yes | Plugin name in kebab-case. Must match the marketplace entry. |
| `version` | yes in practice | Semver string. Users get updates only when it changes. |
| `description` | yes | One sentence on what the plugin does. |
| `author` | recommended | Object with `name`, optionally `email` and `url`. |
| `license` | recommended | SPDX identifier, e.g. `MIT`. |
| `repository` | recommended | URL of the source code. |
| `homepage` | optional | Project page. |
| `keywords` | optional | Array of search terms. |
| `dependencies` | only if needed | Other plugins this plugin needs. See below. |

## Dependency rules

- Declare every other plugin your plugin needs in `dependencies`. Do not assume it is installed.
- Dependencies from another marketplace are blocked unless that marketplace is listed in `allowCrossMarketplaceDependenciesOn` in `marketplace.json`.
- If a plugin uses npm packages, commit the lockfile (`package-lock.json` or `bun.lock`). Claude Code installs npm packages only from a committed lockfile. `yarn.lock` and `pnpm-lock.yaml` are skipped.
- Pin external sources to a commit (`sha`) so a dependency cannot change under users.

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

## Pull request checklist

Before you open or merge a PR, confirm:

- [ ] The change touches only the plugin(s) and files it is meant to change.
- [ ] If a plugin changed, its `version` in `plugin.json` is bumped and `CHANGELOG.md` has an entry for the new version.
- [ ] `plugin.json` has `name`, `version`, and `description`, and the name matches the marketplace entry.
- [ ] No secrets, tokens, keys, or absolute paths (such as `/Users/...`) are in the diff. See [SECURITY.md](SECURITY.md).
- [ ] If the plugin has npm dependencies, the lockfile is committed.
- [ ] `claude plugin validate . --strict` and the per-plugin validation pass locally.
- [ ] The plugin README says what the plugin does and which hosts or resources it accesses.
- [ ] The PR's checks (`validate`) are green before merging.

## Review rules

The repository has a single contributor, so there is no second reviewer. Every change still goes through a pull request, and the `validate` checks must pass before merge. `.github/CODEOWNERS` lists the owner for each path; for a single maintainer it is informational.

To enforce the PR and check requirements on GitHub, set up a branch ruleset (this is a GitHub setting, not a file in the repo):

1. Go to **Settings → Rules → Rulesets → New branch ruleset**.
2. Target the `main` branch.
3. Turn on **Require a pull request before merging**.
4. Set **Required approvals** to 0. GitHub does not let an author approve their own PR, so a higher number would block every merge.
5. Leave **Require review from Code Owners** off for the same reason.
6. Turn on **Require status checks to pass** and select the `validate` job from `validate.yml`.
7. Turn on **Block force pushes** and **Restrict deletions**.

If a second contributor joins later, set **Required approvals** to 1 and turn on **Require review from Code Owners**.

## Security

- Do not put tokens or keys in the repository or in `.mcp.json`. Declare secrets via `userConfig` with `sensitive: true`.
- Pin external sources to a commit (`sha`).
- Write hooks in exec form, or quote `"${CLAUDE_PLUGIN_ROOT}"` in shell form. Run scripts through an interpreter (`bash ...`).
- Document in the README which hosts and resources the plugin accesses.
- Report vulnerabilities privately as described in [SECURITY.md](SECURITY.md).
