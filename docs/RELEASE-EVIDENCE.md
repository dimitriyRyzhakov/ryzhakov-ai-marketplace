# Release evidence: sdd-engineering 1.0.0 → 1.1.0 → stable 1.0.0

Rehearsed on 2026-12-21 with Claude Code 2.1.353 in [fintess](https://github.com/dimitriyRyzhakov/fintess/pull/1). The project was new to the plugin: a clean Claude Code configuration (`CLAUDE_CONFIG_DIR` pointed at an empty folder), no other plugins, no files from the project the plugin was adapted from.

Plugin tables are `claude plugin list --json`, reduced to id, version, scope, state and number of `errors`. Telemetry lines are `plugin_loaded` events of a new session, reduced to three attributes:

```bash
CLAUDE_CODE_ENABLE_TELEMETRY=1 OTEL_LOGS_EXPORTER=console OTEL_LOG_TOOL_DETAILS=1 claude -p "hi"
```

The raw events also hold the account email and ids, so they are not published.

## Tags

`engineering-paved-path--v1.0.0`, `research-tools--v1.0.1`, `architecture-review--v1.0.0` and `sdd-engineering--v1.0.0` were set only after the smoke eval passed on the installed 1.0.0. `sdd-engineering--v1.1.0` was set after its pull request passed CI and was merged.

## 1. Install 1.0.0

```bash
claude plugin marketplace add dimitriyRyzhakov/ryzhakov-ai-marketplace --scope project
claude plugin install sdd-engineering@ryzhakov-ai-marketplace --scope project
```

```text
architecture-review@ryzhakov-ai-marketplace               1.0.0           project  enabled   errors: 0
engineering-paved-path@ryzhakov-ai-marketplace            1.0.0           project  enabled   errors: 0
fastify-best-practices@ryzhakov-ai-marketplace            3a0074d0e7b4-0  project  enabled   errors: 0
research-tools@ryzhakov-ai-marketplace                    1.0.1           project  enabled   errors: 0
sdd-engineering@ryzhakov-ai-marketplace                   1.0.0           project  enabled   errors: 0
typescript-expert@ryzhakov-ai-marketplace                 70e76e09b8d0-a  project  enabled   errors: 0
zod@ryzhakov-ai-marketplace                               cf93c57cac89-6  project  enabled   errors: 0

plugin_loaded  plugin.name=sdd-engineering          plugin.version=1.0.0    marketplace.name=ryzhakov-ai-marketplace
```

## 2. Update to 1.1.0

```bash
claude plugin marketplace update ryzhakov-ai-marketplace
claude plugin update sdd-engineering@ryzhakov-ai-marketplace --scope project
```

```text
architecture-review@ryzhakov-ai-marketplace               1.0.0           project  enabled   errors: 0
engineering-paved-path@ryzhakov-ai-marketplace            1.0.0           project  enabled   errors: 0
fastify-best-practices@ryzhakov-ai-marketplace            3a0074d0e7b4-0  project  enabled   errors: 0
research-tools@ryzhakov-ai-marketplace                    1.0.1           project  enabled   errors: 0
sdd-engineering@ryzhakov-ai-marketplace                   1.1.0           project  enabled   errors: 0
typescript-expert@ryzhakov-ai-marketplace                 70e76e09b8d0-a  project  enabled   errors: 0
zod@ryzhakov-ai-marketplace                               cf93c57cac89-6  project  enabled   errors: 0

plugin_loaded  plugin.name=sdd-engineering          plugin.version=1.1.0    marketplace.name=ryzhakov-ai-marketplace
```

## 3. Return to 1.0.0 through the stable channel

```bash
claude plugin uninstall sdd-engineering@ryzhakov-ai-marketplace --scope project --prune -y
claude plugin marketplace add dimitriyRyzhakov/ryzhakov-ai-marketplace#stable --scope project
claude plugin install sdd-engineering@ryzhakov-ai-marketplace-stable --scope project
```

```text
architecture-review@ryzhakov-ai-marketplace-stable        1.0.0-39a8011c  project  enabled   errors: 0
engineering-paved-path@ryzhakov-ai-marketplace-stable     1.0.0-39a8011c  project  enabled   errors: 0
fastify-best-practices@ryzhakov-ai-marketplace-stable     3a0074d0e7b4-0  project  enabled   errors: 0
research-tools@ryzhakov-ai-marketplace-stable             1.0.1-39a8011c  project  enabled   errors: 0
sdd-engineering@ryzhakov-ai-marketplace-stable            1.0.0           project  enabled   errors: 0
typescript-expert@ryzhakov-ai-marketplace-stable          70e76e09b8d0-a  project  enabled   errors: 0
zod@ryzhakov-ai-marketplace-stable                        cf93c57cac89-6  project  enabled   errors: 0

plugin_loaded  plugin.name=sdd-engineering          plugin.version=1.0.0    marketplace.name=ryzhakov-ai-marketplace-stable
```

The `-39a8011c…` suffix means the dependency was resolved from its release tag.

## Evals

Model: Haiku, no judge model, score threshold 1.0. `smoke-skill-routing` checks that the plugin loads with its dependencies and routes a file to the right skills. `run-plan-dry-run` checks the new behaviour in 1.1.0.

| Copy under test | Case | Runs passed |
| :- | :- | -: |
| 1.0.0 installed | smoke-skill-routing | 1 / 1 |
| 1.0.0 installed | run-plan-dry-run | 0 / 1, expected: the option does not exist there |
| 1.1.0 before release | run-plan-dry-run | 4 / 4 |
| 1.1.0 before release | smoke-skill-routing | 3 / 3 |
| 1.1.0 installed, first check | run-plan-dry-run | **0 / 1**, score 0.83 |
| 1.1.0 installed, first check | smoke-skill-routing | 1 / 1 |
| 1.1.0 working copy, repeat with traces | run-plan-dry-run | 5 / 5 |
| 1.1.0 installed, two repeats | run-plan-dry-run | 6 / 6 |
| 1.1.0 installed, two repeats | smoke-skill-routing | 6 / 6 |
| **1.0.0 from stable, after the return** | smoke-skill-routing | **1 / 1** |

**The one red run.** The first check of the installed 1.1.0 failed the `no-blockers` grader: the reply did not contain `Blockers: none`. The other five graders passed, so no agent was started and no file was written. The trace of that run was not kept, so the cause is unknown. It did not come back in the 11 runs that followed, and the threshold was not lowered. In total 1.1.0 passed this case in 15 of 16 runs.

## Limits

- The full `run-plan` pipeline, with architecture review and plan verification, was not run end to end in this rehearsal. The build stage was, see [COST-BASELINE.md](COST-BASELINE.md).
- All paid runs together, evals and the cost experiment, cost $0.79 at list price.
