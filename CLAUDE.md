# Agent instructions: plugin marketplace

This is a Claude Code plugin marketplace. Process and reference documentation lives in the linked files; do not duplicate it here.

- Structure, naming, validation, and security rules for plugins: [CONTRIBUTING.md](CONTRIBUTING.md)
- Release process and version bumps: [RELEASING.md](RELEASING.md)
- Vulnerability reporting: [SECURITY.md](SECURITY.md)

## Must-follow rules

- Bump `version` in the plugin's `plugin.json` on every plugin change. Users do not receive updates without a bump. See [RELEASING.md](RELEASING.md).
- The version lives only in `plugin.json`, never in the `marketplace.json` entry.
- Never put tokens, keys, or other secrets in the repository.
- Run the validation commands in [CONTRIBUTING.md](CONTRIBUTING.md) before committing.
