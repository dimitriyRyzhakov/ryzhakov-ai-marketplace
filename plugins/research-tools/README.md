# research-tools

A read-only `researcher` agent. Give it a concrete question about your repository (code, docs,
specs, git history) or about an external technology (official docs, changelogs, issues), and it
returns a structured report: a short answer, conclusions with confidence, cited evidence, links, and
an explicit "Not found" list. It never changes files.

Use it on its own, or as a dependency: `sdd-engineering`'s `implementation-planner` lists facts it
needs under `## Research needed`, and the main session asks `researcher` for them.

## Install

```bash
claude plugin marketplace add dimitriyRyzhakov/ryzhakov-ai-marketplace
claude plugin install research-tools@ryzhakov-ai-marketplace
```

## Usage

Ask Claude to use the agent, with a question, a scope and what a useful answer looks like:

```
Use the researcher agent: where is the retry policy for outgoing HTTP calls defined,
and which callers override it? Scope: src/. Done when: file:line for the policy and each override.
```

```
Use the researcher agent: does Fastify 5 still support `reply.sent`? Check the official
migration guide and changelog; answer with links.
```

A vague task ("research auth") gets clarifying questions back instead of a search.

### Report shape

| Kind | Sections |
|---|---|
| Repo | Answer (TL;DR) · Conclusions with confidence · Evidence `E#` (`path:line`, ≤5 quoted lines) · References · Not found · Open questions |
| External | Answer · Conclusions · Evidence `S#` (title, publisher, date / version, URL) · Source quality · Links · Not found · Caveats |
| Both | Both reports, then a combined answer |

## Agent

| Agent | Model | Tools | Notes |
|---|---|---|---|
| `researcher` | sonnet | Read, Grep, Glob, Bash (read-only), WebSearch, WebFetch | No Write / Edit, no subagents, no skills |

## Guard

Plugin agents cannot carry their own hooks, so the plugin registers one `PreToolUse` hook
(`hooks/hooks.json`). The hook script checks `agent_type` and acts only for `researcher`; the main
session and other agents are not affected.

For `researcher` it allows only read-only Bash: `git diff|log|show|status|ls-files|rev-parse|grep|
blame`, `ls|cat|head|tail|wc` on paths inside the repo, the project's check scripts
(`typecheck`, `test`, `lint` by default), and `vitest|eslint|depcruise|tsc --noEmit`. It blocks
redirects, substitutions, `curl` and every other command, and blocks reads of `.env*`, key files and
credential folders (`~/.ssh`, `~/.aws`, …).

Optional settings in your project's `.claude/sdd-guards.json`:

```json
{
  "checkScripts": ["typecheck", "test", "lint"],
  "blockedScripts": ["lint:arch:baseline"],
  "secretPaths": ["~/.myapp", "config/private"]
}
```

Run the guard tests: `node --test plugins/research-tools/hooks/guard.test.mjs`.

The guard is a tripwire, not a sandbox. Use Claude Code's permission settings and sandbox for real
isolation.

## Access

- Reads files in the current repository.
- Web: `WebSearch` and `WebFetch` to public sites, chosen per question. The agent is told never to put
  secrets, emails or private code into queries or URLs.
- The hook runs `node` locally on every tool call to check it.

## Versions

See [CHANGELOG.md](CHANGELOG.md).

## License

MIT. Adapted from an MIT project; see [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).
