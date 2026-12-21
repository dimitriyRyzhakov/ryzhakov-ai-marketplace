# sdd-engineering

Spec-Driven Development (SDD) for Claude Code. A feature goes through four steps, each owned by one
agent, and each step leaves a file you can read and approve:

1. **Spec** — `spec-creator` turns an idea (and designs) into a spec with EARS acceptance criteria.
   You approve it.
2. **Plan** — `implementation-planner` checks the spec and writes a step plan with
   AC → step → test traceability. You approve it and pick single- or multi-agent execution.
3. **Build** — `/sdd-engineering:run-plan` runs `implementer`, the architecture (and security) review,
   fix rounds, `plan-verifier` and a final gate, keeping state in a ledger.
4. **Learn** — `/sdd-engineering:workflow-retro` measures the run (tokens, guard blocks, misses) and
   proposes fixes for the next one.

The plugin works in any repository. Project specifics (spec folders, packages, check commands,
protected paths) come from your `CLAUDE.md` / `AGENTS.md` and an optional `.claude/sdd-guards.json`.

## Install

```bash
claude plugin marketplace add dimitriyRyzhakov/ryzhakov-ai-marketplace
claude plugin install sdd-engineering@ryzhakov-ai-marketplace
```

This also installs the three dependencies:

```mermaid
flowchart TD
  sdd[sdd-engineering] -->|^1.0.0| paved[engineering-paved-path]
  sdd -->|^1.0.0| research[research-tools]
  sdd -->|^1.0.0| arch[architecture-review]
  arch -->|^1.0.0| paved
```

| Dependency | Gives sdd-engineering |
|---|---|
| `engineering-paved-path` | React, frontend-architecture, Fastify, onion-architecture, unit-testing, RTL, security, Zod, TypeScript skills for the planner and implementer |
| `research-tools` | `researcher`, which answers the planner's `## Research needed` items |
| `architecture-review` | `architecture-reviewer`, the review stage of `run-plan` |

Restart Claude Code (or start a new session) after installing so the agents are listed.

## Components

| Component | Kind | Model | Role |
|---|---|---|---|
| `spec-creator` | agent | opus | Idea + designs → questions until nothing is unclear → `Status: draft` spec. Writes only spec files |
| `implementation-planner` | agent | opus | Approved spec → requirements check (R/E/N/U items), recommendations, single / multi mode, step plan ≤ ~250 lines. Read-only |
| `implementer` | agent | inherit | Executes a READY plan or a `Fix:` list, runs checks on its own changes. No git writes, no reviews |
| `plan-verifier` | agent | sonnet | Checks the finished code against every plan item and spec AC, re-running commands itself. Read-only |
| `run-plan` | skill, `/sdd-engineering:run-plan` | — | The delivery pipeline from implementer to the final gate |
| `workflow-retro` | skill, `/sdd-engineering:workflow-retro` | — | Retrospective of a run, from session transcripts |
| `spec-format` | skill (preloaded) | — | Spec file name, Spec ID, status lifecycle, template, EARS rules |
| `skill-routing` | skill (preloaded) | — | Which engineering skill applies to which file, shared by planner and implementer |
| guards | `hooks/hooks.json` | — | Per-agent `PreToolUse` checks (see Guards) |

## Workflow

```mermaid
flowchart LR
  idea[Feature request + designs] --> sc[spec-creator]
  sc -- NEEDS_ANSWERS --> q1[You answer]
  q1 --> sc
  sc --> specOk{You approve spec}
  specOk -- "Status: approved" --> planner[implementation-planner]
  planner -- research needed --> researcher
  researcher --> planner
  planner -- NEEDS_ANSWERS --> q2[You answer]
  q2 --> planner
  planner --> planOk{You approve plan + mode}
  planOk --> run["/sdd-engineering:run-plan"]
  run --> impl[implementer]
  impl --> ar[architecture-reviewer]
  impl --> sec[security review]
  ar --> block{Blocking IDs?}
  sec --> block
  block -- yes, round ≤ 2 --> fix[implementer Fix mode]
  fix --> ar
  block -- no --> pv[plan-verifier]
  pv -- gaps --> fix
  pv -- pass --> gate[gate]
  gate --> pr[You commit / open PR]
  pr --> retro["/sdd-engineering:workflow-retro"]
```

### 1. Write the spec

```
Use the spec-creator agent. Feature: let users export their order history as CSV.
Packages: api, web. Designs: .claude/work/order-export/designs/export-dialog.png
```

The agent reads your project, analyses the designs (states, corner cases, module interactions, UX
gaps) and returns `Status: NEEDS_ANSWERS` with questions in batches of up to 4 — ready for Claude to
ask you. When everything material is answered it writes a draft, e.g.
`specs/2026-12-21-order-export.md` (format: `spec-format`). Undecided points stay visible as
`[NEEDS CLARIFICATION: OQ-n …]`. You approve it by changing `Status: draft` to `Status: approved`
(the agent can never do that itself).

### 2. Plan it

```
Use the implementation-planner agent on specs/2026-12-21-order-export.md
```

The plan has a requirements check, decisions, research needed, recommendations, constraints from your
project rules, contracts, steps (files, skills, `Done when`, tests, `Verify` commands), slices for
parallel work, a test plan and out-of-scope items. Claude saves it to
`.claude/work/<slug>/plan.md`. You approve it; with two or more slices you choose single or multi mode.

### 3. Build it

```
/sdd-engineering:run-plan order-export
```

Preview it first with `--dry-run`: it prints the seven stages, the agent for each, what would be
skipped and any blocker, and starts or changes nothing.

```
/sdd-engineering:run-plan order-export --dry-run
```

| Stage | Who | Required |
|---|---|---|
| preflight | main session: checks plan READY + spec approved, creates branch and ledger | yes |
| implement | `implementer` (one, or one per slice + an integration check) | yes |
| review | `architecture-reviewer` + security review (a `security-reviewer` agent if you have one, else `/security-review`) | architecture yes, security if available |
| tests | a `test-writer` agent, if your project has one | optional |
| smoke | main session in a browser, if UI files changed | optional |
| verify | `plan-verifier` | yes |
| docs | a `doc-writer` agent, if your project has one | optional |
| gate | your pre-PR check, or the full checks of every touched package | yes |

Blocking findings go back to the implementer in **fix mode** — one call per round with every open ID
(`A#` architecture, `SEC-#` security, `B#` test bugs, plan-verifier items, `G-#` gate), at most 2 rounds
per stage before Claude asks you. Only the reviewer whose findings were fixed runs again.

The pipeline suggests a fresh chat per stage group to keep the main context small; it resumes from the
ledger: `/sdd-engineering:run-plan order-export` again.

### 4. Learn from the run

```
/sdd-engineering:workflow-retro order-export
```

Writes `.claude/work/order-export/retro.md` (tokens per agent, launch order, guard blocks, errors,
duplicated reads, misses, trend against earlier runs) and asks which proposed fixes to apply.

## Files in your project

```
specs/                         # approved specs (or <package>/specs/, or your own folders)
.claude/
  sdd-guards.json              # optional guard settings
  work/<slug>/                 # one folder per feature (add .claude/work/ to .gitignore)
    plan.md                    # the approved plan
    state.md                   # the ledger: stages, fix rounds, deviations, accepted items
    notes.md                   # extra instructions passed to run-plan
    designs/                   # exported frames / screenshots
    reports/<stage>-<n>.md     # every agent report, saved verbatim
    retro.md, retro-metrics.json
  work/_retros/history.jsonl   # one row per retro, for trends
```

Ledger (`state.md`) shape:

```md
# Ledger: order-export
Spec: specs/2026-12-21-order-export.md · Plan: .claude/work/order-export/plan.md · Mode: single
Branch: feat/order-export · Base: 3f2c1ab
Optional stages: security /security-review · tests skipped · docs skipped · gate full checks

## Stages
| Stage | Status | Date | Report |
|---|---|---|---|
| implementer | DONE | 2026-12-21 | reports/implementer-1.md |

## Fix rounds
- 1: Fix reports/arch-1.md · A1 → reports/fix-1.md (DONE)

## Accepted not verifiable
- AC-4 — "checked the dialog by hand, fine" (2026-12-21)
```

## Telling the agents about your project

The agents read your root and package `CLAUDE.md` / `AGENTS.md` first. Put there:

- the packages and what each one is;
- the check commands per package (typecheck, lint, architecture lint, unit and integration tests);
- the folder layout, if it differs from the skills' default mapping;
- rules like "never edit applied migrations", "contracts are copied to web/src/shared", allowed
  outbound hosts, UI-kit folders not to touch;
- a skill routing table, if you want other skills than the default `skill-routing` table;
- a lessons / insights file, if you keep one.

## Guards

Claude Code ignores `hooks` in a plugin agent's frontmatter, so the plugin registers one
`PreToolUse` hook (`hooks/hooks.json` → `hooks/guard.mjs`). The script reads `agent_type` from the hook
input and applies the guard of that agent; the main session and other agents pass untouched.

| Agent | Guard |
|---|---|
| `spec-creator` | Writes only `[<TAG>-]YYYY-MM-DD[-k]-<slug>.md` inside a spec folder. The file after the edit must have exactly one `Status: draft` line and a unique `Spec ID` matching the file name |
| `implementer` | No git writes (commit, push, reset, checkout, …), no `gh`, no wrappers that hide a command (`bash -c`, `xargs`, `eval`, …), recursive `rm` only on build output. No edits of `.git/`, `.github/workflows/`, `.claude/`, `.env*`, files outside the repo, or your protected / immutable paths |
| `plan-verifier` | Read-only Bash allowlist (read-only git, `ls/cat/head/tail/wc`, check scripts, `vitest/eslint/depcruise/tsc --noEmit`, `node --test`), no reads of secrets |

Settings, all optional, in `.claude/sdd-guards.json` (the implementer cannot edit `.claude/`):

```json
{
  "specDirs": ["specs", "*/specs"],
  "checkScripts": ["typecheck", "test", "lint", "lint:arch"],
  "protectedPaths": ["web/src/ui-kit"],
  "immutableTrackedPaths": ["api/db/migrations"],
  "blockedScripts": ["lint:arch:baseline"],
  "secretPaths": ["~/.myapp"]
}
```

The `research-tools` and `architecture-review` plugins ship the same read-only guard for their agents
and read the same file. Tests: `node --test plugins/sdd-engineering/hooks/guard.test.mjs`.

The guards are tripwires, not a sandbox: the implementer runs your scripts, and a script can do
anything. Use Claude Code's permission settings and sandbox for isolation.

## Access

- Reads and writes files in the current repository (implementer, spec-creator), within the guards.
- Runs your package scripts and git (read operations for the agents; branch creation by the main
  session in `run-plan`).
- `workflow-retro` reads Claude Code session transcripts of this project from
  `~/.claude/projects/` with a local Node script. No network.
- No network access of its own. `researcher` (dependency) uses the web.
- The hook runs `node` locally on every tool call.

## Versions

| sdd-engineering | engineering-paved-path | research-tools | architecture-review |
|---|---|---|---|
| 1.1.0 | ^1.0.0 | ^1.0.0 | ^1.0.0 |
| 1.0.0 | ^1.0.0 | ^1.0.0 | ^1.0.0 |

Release notes: [CHANGELOG.md](CHANGELOG.md). Releases follow the marketplace's `RELEASING.md`, in
dependency order: `engineering-paved-path` → `research-tools` → `architecture-review` → `sdd-engineering`.

## Not included

- `test-writer`, `security-reviewer`, `integration-checker`, `doc-writer` agents. `run-plan` uses them
  when your project provides agents with these names, and skips or replaces the stage otherwise.
- Evals. They live in the marketplace repository (`evals/`, run with `node scripts/eval.mjs`), not in
  the installed plugin.

## License

MIT. Adapted from an MIT project; see [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).
