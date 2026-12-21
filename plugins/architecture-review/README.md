# architecture-review

A read-only `architecture-reviewer` agent that checks a diff against your project's architecture
boundaries: backend onion rings, frontend layers and slices, the Next.js server/client boundary,
duplicated contracts, pure core packages and allowed egress. It runs your architecture linters first
and treats them as ground truth, then proves every extra finding with `file:line` evidence and a
`verified_by` command. Not a security or style review.

Depends on `engineering-paved-path` (installed automatically) for the rules it cites.

## Install

```bash
claude plugin marketplace add dimitriyRyzhakov/ryzhakov-ai-marketplace
claude plugin install architecture-review@ryzhakov-ai-marketplace
```

## Usage

```
Use the architecture-reviewer agent on my changes against origin/main.
```

```
Use the architecture-reviewer agent. Base: 3f2c1ab. Checks: (cd api && pnpm lint:arch), (cd web && pnpm exec eslint --no-warn-ignored <files>).
```

Recheck mode after a fix, cheaper than a full review:

```
Use the architecture-reviewer agent. Base: 3f2c1ab · Recheck: .claude/work/orders/reports/arch-1.md · A1, A3 · Files: api/src/modules/orders/service.ts
```

### Inputs

| Input | Default |
|---|---|
| Diff scope: base ref, range `A..B` or file list | `Base:` from `.claude/work/<slug>/state.md`, else `origin/main`, vs the working tree incl. untracked files |
| `Checks:` architecture / lint / typecheck commands | read from your `CLAUDE.md` / `AGENTS.md` and `package.json` scripts |
| `Recheck: <report> · <IDs> · Files: …` | — |
| Plan or implementer handoff | optional, used only to know where to look |

### Output

`# Architecture review` with `Status: PASS | CHANGES_REQUESTED | NEEDS_INPUT`, the linter results,
findings `A1…` (severity BLOCKER / MAJOR / MINOR / NIT, confidence ≥ 0.8, rule, `path:line`, quoted
evidence, `verified_by`, one-line fix), pre-existing problems, what was not reviewed, and how many
candidates were dropped. `CHANGES_REQUESTED` only when a BLOCKER or MAJOR is in the diff.

### Rule sources

1. Your project's `CLAUDE.md` / `AGENTS.md` (root and per package) and the linter configs they name.
   They win on conflict.
2. Preloaded skills: `engineering-paved-path:onion-architecture`, `…:frontend-architecture`, and
   `fastify-best-practices:fastify-best-practices` (upstream skill, installed with
   `engineering-paved-path`).

Write your layout and your architecture-lint commands into `CLAUDE.md`; the reviewer runs exactly
those. Without an architecture lint it reports "no gate" and reviews by the skills.

## Agent

| Agent | Model | Tools | Notes |
|---|---|---|---|
| `architecture-reviewer` | sonnet, effort medium | Read, Grep, Glob, Bash (read-only) | No Write / Edit, no web, max 40 turns |

## Guard

One `PreToolUse` hook (`hooks/hooks.json`) acts only for `architecture-reviewer` (checked by
`agent_type`). It allows read-only git, `ls|cat|head|tail|wc` inside the repo, the project's check
scripts and `vitest|eslint|depcruise|tsc --noEmit`; it blocks writes, redirects, substitutions, other
commands and reads of secrets. Settings and tests work as in `research-tools`
(`.claude/sdd-guards.json`, `node --test plugins/architecture-review/hooks/guard.test.mjs`).

## How it fits with other plugins

```mermaid
flowchart LR
  sdd[sdd-engineering] --> arch[architecture-review]
  arch --> paved[engineering-paved-path]
```

`sdd-engineering`'s `run-plan` calls this reviewer after the implementer and after every fix round.

## Access

Reads the repository and runs your check commands locally. No network access. The hook runs `node`
locally on every tool call.

## Versions

See [CHANGELOG.md](CHANGELOG.md). Requires `engineering-paved-path` `^1.0.0`.

## License

MIT. Adapted from an MIT project; see [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).
