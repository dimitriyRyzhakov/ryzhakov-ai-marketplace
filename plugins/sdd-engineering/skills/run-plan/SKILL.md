---
name: run-plan
description: Runs the Spec-Driven Development delivery pipeline for an approved plan (implementer → architecture + security review → fix loop → optional tests → optional UI smoke → plan-verifier → optional docs → gate), keeping state in the feature ledger. User-invoked only.
disable-model-invocation: true
argument-hint: <slug | plan path> [notes…] [designs: <paths>] [--from <stage>] [--rounds N] [--dry-run]
---

# /sdd-engineering:run-plan — Spec-Driven Delivery

Runs every stage after an **approved plan**, from the first implementer to a PR-ready branch.
Not part of it (run them by hand first): the `spec-creator` agent, user approval of the spec, the
`implementation-planner` agent, user approval of the plan. Never commits, pushes or opens a PR.

Agents are called by name; with plugin namespaces they appear as `sdd-engineering:implementer`,
`sdd-engineering:plan-verifier`, `architecture-review:architecture-reviewer`. Plugin agents and the
ledger layout are described in the plugin README.

## Inputs (`$ARGUMENTS`)

- `<slug>` or `.claude/work/<slug>/plan.md` (required). A spec path or nothing → stop:
  "no plan — run implementation-planner on the approved spec first".
- Free text (extra requirements, prompts, constraints) → write it once to
  `.claude/work/<slug>/notes.md` (append with a date if it exists). Never repeat it in agent prompts —
  pass the path.
- `designs: <paths>` (PNG / screenshots) → copy into `.claude/work/<slug>/designs/`. A design-tool link →
  export the frames as PNG first (or ask the user to).
- `--from <stage>`: `implement | review | tests | smoke | verify | docs | gate`. `--rounds N`: fix
  rounds per stage before asking (default 2).
- `--dry-run`: preview only. Follow "Dry run" below instead of Stage 0 and the stages, then stop.

## Dry run (`--dry-run`)

Shows what a real run would do, without doing it. Read-only: use only Read, Glob and Grep. Launch no
agent, write or edit no file (no ledger, no `notes.md`, no `Mode:`), create no branch, run no check
command, ask no question.

1. Read `.claude/work/<slug>/plan.md`, the spec its `Spec:` names and, if it exists, `state.md`.
2. Collect blockers, everything Stage 0 would stop on: plan missing or not `Status: READY`, spec
   missing or not `Status: approved`, `architecture-reviewer` not installed. `Mode: ASK_USER` is not a
   blocker: report it as "asks you first".
3. Resolve the optional stages as in "Optional stages" and the start stage (`--from`, else the first
   stage not DONE in the ledger, else implement).
4. Reply with exactly this and stop. Keep all seven rows, in this order. `Action` is `run`, `skip` or
   `done`; the note gives the reason for a skip:

```md
DRY RUN: <slug> — nothing was started or changed
Plan: <status> · Spec: <status> · Mode: <mode> · Starts at: <stage>

| # | Stage | Agent / tool | Action | Note |
|---|---|---|---|---|
| 1 | implement | implementer | run | |
| 2 | review | architecture-reviewer + <security> | run | |
| 3 | tests | | | |
| 4 | smoke | | | |
| 5 | verify | plan-verifier | run | |
| 6 | docs | | | |
| 7 | gate | <name or full checks> | run | |

Blockers: <none, or one per line>
```

## Optional stages

Before Stage 1, check which agents exist (the Agent tool lists them) and record it in the ledger:

| Stage | Agent / tool | If missing |
|---|---|---|
| review · architecture | `architecture-reviewer` (architecture-review plugin, a dependency) | stop: the dependency is not installed |
| review · security | a `security-reviewer` agent if the project has one, else the built-in `/security-review` command | skip, record "security review not run" |
| tests | a `test-writer` agent if the project has one | skip; the implementer's own tests stand |
| integration check (multi mode) | an `integration-checker` agent if the project has one | the main session runs the package-wide checks itself |
| docs | a `doc-writer` agent if the project has one | skip; list user-visible changes in the final summary |
| gate | the project's pre-PR check (a skill or command its `CLAUDE.md` / `AGENTS.md` names) | run the full check commands of every touched package once |

## Token rules

- Prompts carry **paths**, never pasted plan / spec / diff / report text. Agents read files themselves.
- The main session does not read source or diffs. From a report it reads only `Status:` / `Verdict:`
  and the blocking IDs; it saves the report once and never echoes it in chat (one status line per stage).
- One implementer call per fix round, with every blocking ID of every open report.
- Re-run only the reviewer whose IDs were fixed; architecture-reviewer re-runs in `Recheck:` mode.
- Resume from the ledger; never redo a stage marked DONE.
- Main-session Bash never `cd`s: use `(cd <pkg> && …)` subshells or absolute paths — a plain `cd` moves
  the session cwd, and the next agent starts in that package.
- **Fresh chat per stage group** (the main context is re-read every turn): 1) preflight + implement ·
  2) review + tests · 3) smoke + verify · 4) docs + gate. At the end of a group: ledger updated, one line
  to the user "next: `/sdd-engineering:run-plan <slug>` in a new chat", stop. The new chat resumes from
  `state.md` (first stage not DONE). Stay in the same chat only while a fix loop is open.
- **After the gate the run ends.** Commit / PR may happen there; anything else (retro, follow-up
  features) starts in a new chat.

## Stage 0 — Preflight

1. Read the project's `CLAUDE.md` / `AGENTS.md` and any lessons file they name, for every package the
   plan touches.
2. Plan `Status: READY` (else stop and show its status). The spec its `Spec:` names has
   `Status: approved` (else stop). `Mode: ASK_USER (recommend: …)` → AskUserQuestion "single agent or
   multi-agent?" (recommended first), write `Mode: single | multi` into plan.md.
3. `.claude/work/<slug>/state.md` exists → read it, resume at `--from` or the first stage not DONE.
   Otherwise: on the default branch → `git switch -c feat/<slug>`; create the ledger (template below)
   with `Base: <git rev-parse HEAD>` and the optional-stage table.

Ledger after EVERY stage: report saved verbatim to `.claude/work/<slug>/reports/<stage>-<n>.md`, row
added to `## Stages`, fix rounds to `## Fix rounds`. Suggest adding `.claude/work/` to `.gitignore`.

```md
# Ledger: <slug>
Spec: <path> · Plan: .claude/work/<slug>/plan.md · Mode: single | multi
Branch: <name> · Base: <sha at the first implementer run>
Optional stages: security <agent | /security-review | skipped> · tests <agent | skipped> · docs <agent | skipped> · gate <name | full checks>

## Stages
| Stage | Status | Date | Report |
|---|---|---|---|

## Fix rounds
- 1: Fix reports/arch-1.md · A1, A2 → reports/fix-1.md (DONE) | —

## Deviations
- <implementer deviation or user-chosen fix> | —

## Accepted not verifiable
- <plan-verifier ID> — "<user's own words>" (<date>) | —
```

## Prompt templates

`W` = `.claude/work/<slug>`. Add `Notes: W/notes.md` / `Designs: W/designs/` only when they exist.

| Agent | Prompt |
|---|---|
| implementer | `Plan: W/plan.md · Ledger: W/state.md` (+ `Slice: <name> · Verify: scoped` in multi) |
| implementer (fix) | `Plan: W/plan.md` + one line per report: `Fix: W/reports/<r>.md · <IDs>` |
| architecture-reviewer | `Slug: <slug> · Base: <sha> · Plan: W/plan.md` |
| architecture-reviewer (recheck) | `Base: <sha> · Recheck: W/reports/arch-<n>.md · <IDs> · Files: <fix report ## Files>` |
| security reviewer agent | `Slug: <slug> · Base: <sha>` |
| test-writer | `Plan: W/plan.md · Base: <sha> · Reports: W/reports/implementer-1.md, <last fix report>` |
| plan-verifier | `Plan: W/plan.md · Base: <sha> · Ledger: W/state.md` |
| doc-writer | `Plan: W/plan.md · Spec: <path> · Reports: W/reports/ · Package(s): <pkgs>` |

## Stages

1. **implement** — `Mode: single`: one implementer. `Mode: multi`: one implementer per slice in
   parallel (one message), then the integration check (agent or the plan's `## Integration check`
   commands); each failure → SendMessage to the owning slice (counts as a fix round). Slice
   `## Insights` candidates → append them yourself once at the end. `BLOCKED` / `PARTIAL` → stop, show
   the reason.
2. **review** — in one message, both in the background: architecture-reviewer and the security review
   (agent, or `/security-review` run by the main session; number its findings `SEC-1…` and save as
   `security-<n>.md`). Blocking: arch BLOCKER / MAJOR with `in_diff: true`, SEC CRITICAL / HIGH →
   **fix loop**. Any reviewer report whose `## Not reviewed` lists files of this diff is incomplete:
   resume the SAME agent with those files named before saving it as the stage result.
   After arch PASS with MINOR findings left → AskUserQuestion "Fix MINOR <IDs>?" (Yes / Skip);
   Yes → one fix round + recheck, it does not count toward `--rounds`. NIT never.
3. **tests** (optional) — test-writer, after the review fixes, so tests target the final structure.
   `B<n>` → fix loop; then architecture Recheck on the fix's files (it touched source).
   `NEEDS_ANSWERS` → ask the user, resume the same agent (SendMessage).
4. **smoke** (optional) — only if the diff changes UI files and a browser tool is available. Ask the
   user whether the dev stack is running. Run it in a subagent when possible so screenshots stay out of
   the main context. Open each changed page, compare at the design frame's viewport against
   `W/designs/*` element by element — layout, sizes, colours, borders, fonts, and what the design does
   NOT show — and list every difference as `U<n>` in `W/reports/ui-smoke.md`. An LLM-backed page → ask
   the user, then run ONE real generation. `U<n>` → AskUserQuestion which to fix → fix loop → smoke again.
5. **verify** — plan-verifier. Before the fix loop, record every implementer `## Deviations` and
   user-chosen fix under `## Deviations` in the ledger. PARTIAL / NOT VERIFIABLE because the verifier did
   not read a file (not a code gap) → resume the SAME agent with the files / lines named, not a fix
   round. NOT MET / real PARTIAL → fix loop → plan-verifier again. NOT VERIFIABLE → AskUserQuestion per
   batch (accept / fix), record the user's quote under `## Accepted not verifiable`. PASS → set the
   spec's `Status: implemented`.
6. **docs** (optional) — doc-writer.
7. **gate** — the project's pre-PR check, or the full checks of every touched package. Blocking
   findings → save them as `W/reports/gate-<n>.md` numbered `G-1…` → fix loop → gate again. Pass →
   final summary (stages, rounds, accepted items, MINOR left, skipped optional stages) and ask: commit +
   PR / stop. Write end-of-task lessons BEFORE the gate run (an edit after it makes the report stale).
   Then the run ends (see Token rules); `/sdd-engineering:workflow-retro` runs in a new chat.

## Fix loop

```
round r (≤ --rounds per stage):
  implementer  Fix: <every report with open blocking IDs> · <IDs>   → reports/fix-<k>.md
  integration check  only if Mode: multi or the fix touched >1 package
  re-run only what the fixed IDs came from:
    A<n>  → architecture-reviewer Recheck (IDs + fix ## Files)        → reports/arch-<n+1>.md
    SEC   → security review again, only if the fix touched a file it flagged → reports/security-<n+1>.md
    B<n>  → repro tests are in the fix report (✓ / ✗), arch Recheck on the fix's files
    PV    → plan-verifier                                            → reports/verify-<n+1>.md
    G     → gate
  an ID still open or a new blocking ID → next round
```

A fix report marks an ID ✗ "needs a decision" → do not retry it; ask the user. Rounds exhausted →
AskUserQuestion: one more round / accept the rest (record in ledger) / stop.

## Stop and ask

Any agent `BLOCKED` or `NEEDS_ANSWERS`, rounds exhausted, NOT VERIFIABLE items, a needed change to the
spec or plan (never edit them yourself beyond `Mode:` and `Status: implemented`), and the final commit /
PR decision. Everything else runs without asking.
