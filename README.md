# ryzhakov-ai-marketplace

A personal plugin marketplace for [Claude Code](https://claude.com/claude-code).

## Add the marketplace

```bash
claude plugin marketplace add dimitriyRyzhakov/ryzhakov-ai-marketplace
```

Or inside a Claude Code session:

```
/plugin marketplace add dimitriyRyzhakov/ryzhakov-ai-marketplace
```

Then install the plugin you need:

```bash
claude plugin install <plugin-name>@ryzhakov-ai-marketplace
```

### Stable channel

`main` always has the newest versions. To get only releases that passed the evals and were promoted by hand, use the stable channel instead:

```bash
claude plugin marketplace add dimitriyRyzhakov/ryzhakov-ai-marketplace#stable
claude plugin install <plugin-name>@ryzhakov-ai-marketplace-stable
```

See [RELEASING.md](RELEASING.md#release-channels) for how to switch or go back.

## Plugin catalog

Browse it with search at <https://dimitriyryzhakov.github.io/ryzhakov-ai-marketplace/>.

| Plugin | Description | Install |
| :- | :- | :- |
| [sdd-engineering](plugins/sdd-engineering) | Spec-Driven Development workflow: spec, plan, implement, verify, retro. Installs the three plugins below | `claude plugin install sdd-engineering@ryzhakov-ai-marketplace` |
| [engineering-paved-path](plugins/engineering-paved-path) | Shared engineering skills: React, RTL, frontend architecture, Fastify, onion architecture, unit testing, security, Zod, TypeScript | `claude plugin install engineering-paved-path@ryzhakov-ai-marketplace` |
| [research-tools](plugins/research-tools) | Read-only `researcher` agent for repository and web questions | `claude plugin install research-tools@ryzhakov-ai-marketplace` |
| [architecture-review](plugins/architecture-review) | Read-only `architecture-reviewer` agent for layer and module boundaries in a diff | `claude plugin install architecture-review@ryzhakov-ai-marketplace` |
| fastify-best-practices · zod · typescript-expert | Upstream skills, not stored here: installed from their authors' repositories at a pinned commit (dependencies of `engineering-paved-path`) | installed automatically |

## For teams

To make the marketplace and plugins load automatically for everyone in a project, add this to the repository's `.claude/settings.json`:

```json
{
  "extraKnownMarketplaces": {
    "ryzhakov-ai-marketplace": {
      "source": {
        "source": "github",
        "repo": "dimitriyRyzhakov/ryzhakov-ai-marketplace"
      }
    }
  },
  "enabledPlugins": {
    "<plugin-name>@ryzhakov-ai-marketplace": true
  }
}
```

`enabledPlugins` does not install anything by itself. Each team member must run `claude plugin install ... --scope project`.

## Security

Plugins run with your user's permissions and **without a sandbox**. Hooks, MCP servers and scripts have full access to your system. Review a plugin's code before installing it. Pin third-party sources to a specific commit (`sha`).

To report a vulnerability, see [SECURITY.md](SECURITY.md). Please do not open public issues for security problems.

## Repository layout

```
.claude-plugin/marketplace.json   # marketplace catalog
plugins/<plugin-name>/            # each plugin in its own directory
evals/                            # eval cases for sdd-engineering, run with scripts/eval.mjs
experiments/                      # fixtures of the cost experiment, see docs/COST-BASELINE.md
site/                             # catalog site on GitHub Pages
```

For details on creating plugins and contribution rules, see [CONTRIBUTING.md](CONTRIBUTING.md).

## License

[MIT](LICENSE). Individual plugins may have their own license, declared in their `plugin.json`.

## Release evidence

- [Demo video and timecodes](docs/DEMO.md)
- [Release rehearsal: install, update, return through stable](docs/RELEASE-EVIDENCE.md)
- [Cost baseline and the implementer model experiment](docs/COST-BASELINE.md)
