# Releasing a plugin

This guide covers how to publish a new version of a plugin in this marketplace and how to roll one back. Users only receive an update when the plugin's `version` string changes, so every release must bump it.

## How updates reach users

- Each plugin's version comes from `version` in `plugins/<plugin-name>/.claude-plugin/plugin.json`.
- Users install a cached copy under `~/.claude/plugins/cache/ryzhakov-ai-marketplace/<plugin-name>/<version>/`.
- New commits on `main` do **not** reach users unless the version string changes.
- Auto-update is off by default for third-party marketplaces. Users update manually with `claude plugin update <plugin-name>@ryzhakov-ai-marketplace`, or enable auto-update in `/plugin` → Marketplaces.

## Release steps

The helper script `scripts/release.sh` runs the mechanical steps. You still write the changelog and review the diff.

1. **Pick the new version** using semver:
   - patch (`0.1.0` → `0.1.1`): fixes, no behavior change;
   - minor (`0.1.0` → `0.2.0`): new skills, commands, or options that stay compatible;
   - major (`0.x` → `1.0.0`): breaking changes to skill names, options, or behavior.

2. **Write the changelog entry.** Add a heading that contains the new version at the top of `plugins/<plugin-name>/CHANGELOG.md`, for example `## 0.2.0`, followed by what changed.

3. **Prepare the release** on a branch:

   ```bash
   scripts/release.sh prepare <plugin-name> <new-version>
   ```

   The script:
   - checks the version is valid semver and greater than the current one;
   - checks that `CHANGELOG.md` has a heading with the new version (it stops before changing anything if not);
   - sets `version` in `plugin.json` (do not set it in `marketplace.json`);
   - runs `claude plugin validate --strict` on the marketplace and the plugin.

   It does not commit. Review the diff.

   For `sdd-engineering`, also run the evals on the working copy. They are paid model calls, so set a ceiling:

   ```bash
   node scripts/eval.mjs repo --scaffold --max-cost-usd 0.15
   ```

4. **Commit and open a PR to `main`.** Commit only the plugin changes and the release metadata for that plugin. Merge after review and CI passes.

5. **Tag the release** from an up-to-date `main`:

   ```bash
   scripts/release.sh tag <plugin-name>
   ```

   The script:
   - requires `main`, a clean working tree, and local `main` equal to `origin/main`;
   - refuses to reuse an existing tag;
   - runs `claude plugin tag --dry-run` and shows the tag name (`<plugin-name>--v<version>`);
   - asks for confirmation, then runs `claude plugin tag --push`.

   It never commits or pushes code. Do not delete or move a published tag.

6. **Verify the release** on a clean setup:

   ```bash
   claude plugin marketplace update ryzhakov-ai-marketplace
   claude plugin update <plugin-name>@ryzhakov-ai-marketplace
   claude plugin list
   ```

   Confirm the installed version matches the new one.

## Rollback

Users can go back at once through the stable channel, see [Return to the verified release](#return-to-the-verified-release). This section is about repairing `main`.

A published version cannot be withdrawn: users may already have it in their cache, and published tags are not moved. Rolling back therefore means publishing a **new, higher version** whose content matches the last good release.

1. **Find the bad commit** on `main` (`git log -- plugins/<plugin-name>`).

2. **Revert it on a branch**, then open a PR:

   ```bash
   git switch -c revert-<short-description>
   git revert <bad-commit-sha>
   ```

   If several commits are bad, revert them in reverse order, or revert the range.

3. **Bump the patch version**, not the old one. If the bad release was `0.2.0` and the last good one was `0.1.0`, the rollback is `0.2.1`, never `0.1.0`:

   ```bash
   scripts/release.sh prepare <plugin-name> <next-patch-version>
   ```

   Add a changelog entry that says the release was reverted and why.

4. **Merge the PR, then tag** with `scripts/release.sh tag <plugin-name>`.

5. **Tell users** to run:

   ```bash
   claude plugin marketplace update ryzhakov-ai-marketplace
   claude plugin update <plugin-name>@ryzhakov-ai-marketplace
   ```

6. **Check the cache** if users still see the bad version. Ask them to delete `~/.claude/plugins/cache/ryzhakov-ai-marketplace/<plugin-name>/` and reinstall.

For a security problem, follow [SECURITY.md](SECURITY.md) first and do not announce the fix publicly before users can update.

## Release channels

| Channel | Branch | Marketplace name | Add it with |
| :- | :- | :- | :- |
| latest | `main` | `ryzhakov-ai-marketplace` | `claude plugin marketplace add dimitriyRyzhakov/ryzhakov-ai-marketplace` |
| stable | `stable` | `ryzhakov-ai-marketplace-stable` | `claude plugin marketplace add dimitriyRyzhakov/ryzhakov-ai-marketplace#stable` |

The names differ because Claude Code identifies a marketplace by its name and cannot hold two with the same one. On `stable`, `.claude-plugin/marketplace.json` pins each of our plugins to a release tag (`ref`) and its commit (`sha`), so a merge to `main` never changes what stable users get.

### Promote a release to stable

1. The release is tagged and its evals are green: `node scripts/eval.mjs ryzhakov-ai-marketplace`.
2. On a branch from `stable`, set `ref` and `sha` of the plugin to the new tag and commit (`git rev-list -n 1 <tag>`). Change nothing else.
3. Open a PR to `stable`. CI installs every plugin from the pinned refs.
4. After the merge, repeat the smoke eval on the installed copy: `node scripts/eval.mjs ryzhakov-ai-marketplace-stable --tag smoke`.

### Return to the verified release

A user who hits a bad release on latest does not have to wait for the fix:

```bash
claude plugin uninstall sdd-engineering@ryzhakov-ai-marketplace --prune -y
claude plugin marketplace add dimitriyRyzhakov/ryzhakov-ai-marketplace#stable
claude plugin install sdd-engineering@ryzhakov-ai-marketplace-stable
claude plugin list
```

Use the same `--scope` as the original install. Do not keep the plugin enabled from both channels: the agents and skills would have the same names. The fix itself still ships on `main` as a new, higher version, as described in [Rollback](#rollback).

## Troubleshooting

- **Users still see the old version.** Check that `version` in `plugin.json` was bumped on `main`. Ask the user to run the update commands above. If the cache is stale, delete it and reinstall.
- **`prepare` refuses.** Read the message. Usually the version is not greater than the current one, or the changelog heading is missing.
- **`tag` refuses.** Usually the branch is not `main`, the tree is dirty, local `main` is behind `origin/main`, or the tag already exists.

## Removing or renaming a plugin

- Renames: add an entry to the `renames` map in `marketplace.json` (`"old-name": "new-name"`). Use `null` as the value for a removed plugin.
- Removal: add `"forceRemoveDeletedPlugins": true` to `marketplace.json` if you want the plugin uninstalled on users' machines. Then remove its entry from `plugins`.
- Plugin names are permanent. Use `displayName` to change how a plugin is shown.
