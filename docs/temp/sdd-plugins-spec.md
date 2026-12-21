# Specification: SDD plugin set

Status: draft. Temporary file, see [README.md](README.md).

## 1. Goal

Ship the Spec-Driven Development (SDD) workflow as four public plugins that work in any repository. `sdd-engineering` runs the workflow. The other three plugins can be installed on their own and are reused by `sdd-engineering` as dependencies.

Source of the components: the `.claude/agents/` and `.claude/skills/` folders of the `dimitriyRyzhakov/dev-digest` repository (MIT). Everything is rewritten so it does not depend on that project.

## 2. Plugins and components

| Plugin | Type | Components |
|---|---|---|
| `engineering-paved-path` | reusable | Skills: `react-best-practices`, `react-testing-library`, `frontend-architecture`, `onion-architecture`, `unit-testing`, `security`. Depends on three upstream skill plugins |
| `fastify-best-practices`, `zod`, `typescript-expert` | upstream | One skill each, not stored in this repository: marketplace entries with `git-subdir` source pointing at the skill folder in the author's repository, pinned by `sha`, with `"skills": ["./"]` |
| `research-tools` | reusable | Agent: `researcher` (read-only, repo + web). Hook: read-only guard |
| `architecture-review` | reusable | Agent: `architecture-reviewer` (read-only diff review of layer boundaries). Hook: read-only guard |
| `sdd-engineering` | workflow | Agents: `spec-creator`, `implementation-planner`, `implementer`, `plan-verifier`. Skills: `run-plan`, `workflow-retro`, `spec-format`, `skill-routing` (shared routing table for planner and implementer). Hooks: guards for each agent |

`next-best-practices` is not bundled: its upstream (`vercel-labs/next-skills`) has no license, so it cannot be redistributed. The README explains how to install it from upstream.

## 3. Dependency graph

```mermaid
flowchart TD
  sdd[sdd-engineering] -->|^1.0.0| paved[engineering-paved-path]
  sdd -->|^1.0.0| research[research-tools]
  sdd -->|^1.0.0| arch[architecture-review]
  arch -->|^1.0.0| paved
```

| Plugin | Depends on | Why |
|---|---|---|
| `engineering-paved-path` | — | Skills only |
| `research-tools` | — | `researcher` needs no skills |
| `architecture-review` | `engineering-paved-path` | `architecture-reviewer` preloads `onion-architecture`, `frontend-architecture`, `fastify-best-practices` |
| `sdd-engineering` | all three | Planner and implementer preload paved-path skills; the planner asks `researcher`; `run-plan` calls `architecture-reviewer` |

Format in `plugin.json`:

```json
"dependencies": [
  { "name": "engineering-paved-path", "version": "^1.0.0" }
]
```

Bare names resolve inside this marketplace. Version ranges resolve against tags `<plugin>--v<version>`, so the release order is: `engineering-paved-path` → `research-tools` → `architecture-review` → `sdd-engineering`.

## 4. Not ported

- Product specs, plans, ledgers and reports (`specs/`, `.claude/work/`).
- Secrets and their paths.
- Caches and generated files.
- Project-specific instructions: package names, module paths, the project's lint commands and baselines, roadmap milestones.
- Skills tied to one stack choice: `drizzle-orm-patterns`, `postgresql-table-design`, `mermaid-diagram`.
- Project workflow skills: `self-review`, `pr-self-review`, `engineering-insights`, `sdd` (replaced by `run-plan`).
- Agents `test-writer`, `security-reviewer`, `integration-checker`, `doc-writer`: not in v1. `run-plan` treats their stages as optional and skips them when the agent is not installed.

## 5. Generalization rules

- No project name, repository name, package name, absolute path or `.claude/skills/...` path in any agent, skill, hook or README.
- What used to be hardcoded becomes an explicit input: the spec folder, the packages, the check commands. Agents read them from the user's `CLAUDE.md` / `AGENTS.md` or from the caller's prompt, and ask when they are missing.
- Cross-plugin skills are referenced with a namespace: `engineering-paved-path:react-best-practices`.
- Scripts are found through `${CLAUDE_SKILL_DIR}` (skills) and `${CLAUDE_PLUGIN_ROOT}` (hooks), never through `.claude/skills/`.
- Workflow state stays in the user's project: `.claude/work/<slug>/` (`plan.md`, `state.md`, `reports/`).
- Guard settings live in the user's project: `.claude/sdd-guards.json` (spec folders, check scripts, protected and immutable paths, blocked scripts, secret paths). All fields optional.
- Third-party notices: each plugin has `THIRD_PARTY_NOTICES.md` with the MIT notices of the sources. This is the only place the source repositories are named.

## 6. Guards

Plugin subagents ignore the `hooks`, `mcpServers` and `permissionMode` frontmatter fields. Each plugin therefore ships `hooks/hooks.json` with a `PreToolUse` hook that runs `node "${CLAUDE_PLUGIN_ROOT}/hooks/guard.mjs"`. The script reads `agent_type` from the hook input and applies only the guard of its own agent; for every other agent and for the main session it exits 0.

| Guard | Agents | Rule |
|---|---|---|
| read-only | `researcher`, `architecture-reviewer`, `plan-verifier` | Bash allowlist: read-only git, `ls/cat/head/tail/wc`, and the project's check commands. No redirects, substitutions or writes. No reads of `.env*` or secrets files |
| spec-creator | `spec-creator` | Writes only `*.md` under the spec folder, one `Status: draft` line |
| implementer | `implementer` | No git writes, no `gh`, no edits of `.git/`, `.github/workflows/`, `.claude/`, `.env*`, or files outside the repo |

Shared shell parsing (`shell-segments.mjs`) is copied into each plugin, because files outside a plugin are not installed.

## 7. Workflow

```mermaid
flowchart LR
  idea[Feature request] --> sc[spec-creator]
  sc --> approve{User approves spec}
  approve --> planner[implementation-planner]
  planner <--> researcher
  planner --> plan{User approves plan}
  plan --> run["/sdd-engineering:run-plan"]
  run --> impl[implementer]
  impl --> ar[architecture-reviewer]
  ar -->|findings| fix[implementer fix mode]
  fix --> ar
  ar -->|pass| pv[plan-verifier]
  pv -->|gaps| fix
  pv -->|pass| done[Ready for PR]
  done --> retro["/sdd-engineering:workflow-retro"]
```

## 8. README for each plugin

Each README covers: what the plugin does, its components, install command, usage examples, how it works with the other plugins, guards, and which hosts or files it accesses. `sdd-engineering/README.md` also has the full workflow, the ledger layout, the fix loop and a version matrix.

## 9. Versions and releases

- Every plugin starts at `1.0.0` and has `CHANGELOG.md` with a `## 1.0.0` entry.
- Releases follow [RELEASING.md](../../RELEASING.md), in the order from section 3.
- A breaking change in a dependency (major bump) requires a new range in the dependent plugins.

## 10. Marketplace registration

Four entries in `.claude-plugin/marketplace.json`, each with `name`, `source` and `description`. No `version` in the entries. Root `README.md` lists the four plugins.

## 11. Open questions

1. Port `test-writer`, `security-reviewer`, `integration-checker`, `doc-writer` in a later version?
2. Does an agent's `skills:` preload accept a namespaced skill from another plugin? Until confirmed, agents also load the skill with the Skill tool or Read when it is missing.
3. Exact `agent_type` value for plugin agents (`researcher` or `research-tools:researcher`). Guards accept both.
4. Next.js skill: write our own, or keep pointing users to upstream?
5. Evals: the source eval harness reads agents by relative path inside one repository. Port it as a plugin-agnostic harness in a later version.

## 12. Acceptance

- `claude plugin validate . --strict` and per-plugin validation pass.
- `grep` finds no project names or absolute paths in `plugins/`.
- Guard tests pass: `node --test plugins/*/hooks/*.test.mjs`.
- Installing `sdd-engineering` in a clean project also installs its three dependencies.
