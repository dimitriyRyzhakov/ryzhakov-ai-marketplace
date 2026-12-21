# engineering-paved-path

A set of engineering skills for TypeScript projects: React, frontend architecture, onion
architecture, unit testing, React Testing Library and security, plus three upstream skills (Fastify,
Zod, TypeScript) that it installs as dependencies. Claude loads a skill
when the task matches its description, so the guidance shows up while you write, plan or review code.

The plugin has no agents, hooks or scripts that run on install. It is also a dependency of
`architecture-review` and `sdd-engineering`, which preload these skills into their agents.

## Install

```bash
claude plugin marketplace add dimitriyRyzhakov/ryzhakov-ai-marketplace
claude plugin install engineering-paved-path@ryzhakov-ai-marketplace
```

## Skills

| Skill | Area | What it covers |
|---|---|---|
| `react-best-practices` | Frontend | Component design, state, effects, hooks rules, memoization, anti-pattern catalog |
| `react-testing-library` | Frontend | RTL + Vitest setup, query priority, user-event, async patterns, hook tests |
| `frontend-architecture` | Frontend | Layers L0–L5, dependency direction, feature slices, module public APIs, server/client boundary in Next.js |
| `onion-architecture` | Backend | Rings, inward-only imports, ports and adapters, where routes / parsing / queries / SDK calls / DI belong |
| `unit-testing` | All | Hermetic `*.test.ts(x)`: fixed clock, cleanup, mock only I/O, fake LLM provider, no dynamic snapshots |
| `security` | All | OWASP Top 10:2025, auth, injection, file uploads, secrets, LLM-specific risks |

### Upstream skills (dependencies)

These three skills are not stored in this repository. Each is a separate plugin in the marketplace
whose source is a folder in the author's GitHub repository, pinned to one commit (`git-subdir` +
`sha`). Claude Code downloads only that folder when `engineering-paved-path` is installed.

| Plugin / skill | Area | What it covers | Source (pinned) |
|---|---|---|---|
| `fastify-best-practices:fastify-best-practices` | Backend | Routes, plugins, JSON-schema validation, errors, hooks, logging, testing with `inject()` | `mcollina/skills` → `skills/fastify` @ `3a0074d` |
| `zod:zod` | All | Schema design, parsing at the boundary, errors, type inference, performance | `pproenca/dot-skills` → `skills/.curated/zod` @ `cf93c57` |
| `typescript-expert:typescript-expert` | All | Type-level programming, strict tsconfig, performance, migrations | `sickn33/antigravity-awesome-skills` → `skills/typescript-expert` @ `70e76e0` |

The pinned commit means the content cannot change under users. To take a newer version, review the
upstream diff and change `sha` in `.claude-plugin/marketplace.json`.

Each skill folder holds `SKILL.md` (loaded by Claude) and, for some skills, `examples.md`,
`references.md` or a `references/` / `rules/` folder that `SKILL.md` links to.

## Usage

Skills load on their own when the task matches. To call one directly, use its namespaced name:

```
/engineering-paved-path:frontend-architecture where should a hook that formats prices live?
/engineering-paved-path:onion-architecture review the imports in src/modules/orders
```

Ask for a skill by name in a prompt, or preload it into your own agent:

```yaml
skills:
  - engineering-paved-path:react-best-practices
  - engineering-paved-path:unit-testing
```

### Fitting the skills to your project

The architecture skills describe a common layout ("Mapping … to your project"). Your project's own
`CLAUDE.md` / `AGENTS.md` wins on conflict: write down your folder layout, your architecture-lint
command and any exceptions there, and the skills will follow them.

### Next.js

`frontend-architecture` mentions `next-best-practices` for App Router details. That skill is not
bundled here: its upstream repository has no license, so it cannot be redistributed. Install it from
its upstream source if you want it; the other skills work without it.

## How it fits with other plugins

```mermaid
flowchart LR
  arch[architecture-review] --> paved[engineering-paved-path]
  sdd[sdd-engineering] --> paved
```

- `architecture-review` preloads `onion-architecture`, `frontend-architecture` and the upstream
  `fastify-best-practices` into its reviewer.
- `sdd-engineering` routes skills to plan steps and loads them in the implementer
  (see its `skill-routing` skill).

## Access

No network access at run time, no hooks, no scripts run on install. Installing downloads the three
upstream skill folders from GitHub (`github.com`) at their pinned commits. The upstream
`typescript-expert` ships a helper script (`scripts/ts_diagnostic.py`) that runs only if you or Claude
call it.

## Versions

See [CHANGELOG.md](CHANGELOG.md). Breaking changes (renamed or removed skills) bump the major version;
`architecture-review` and `sdd-engineering` depend on `^1.0.0`.

## License

MIT; see [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md). The upstream skills keep their own MIT
licenses in their repositories.
