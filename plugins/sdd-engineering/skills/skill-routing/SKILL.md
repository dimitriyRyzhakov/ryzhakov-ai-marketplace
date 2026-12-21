---
name: skill-routing
description: Which engineering skills apply to which changed file in the SDD workflow — the routing table implementation-planner uses to assign skills to plan steps and implementer uses to load them. Use when planning or implementing a step and deciding which engineering-paved-path skills (or the project's own skills) a file needs. Not a coding guide itself.
user-invocable: false
---

# Skill routing

One table for both `implementation-planner` (assigns skills to steps) and `implementer` (loads them),
so a plan never names a skill the implementer would not use.

## Precedence

1. The project's own routing, if its `CLAUDE.md` / `AGENTS.md` has one (file pattern → skills), and
   the project's own skills it names. **It wins.**
2. Otherwise this table. Rows add up: a file gets the skills of every row it matches.

## Table

Skills come from the `engineering-paved-path` plugin (`engineering-paved-path:<skill>`) and from the
upstream skill plugins it installs: `fastify-best-practices:fastify-best-practices`, `zod:zod`,
`typescript-expert:typescript-expert`.

| Changed file | Skills |
|---|---|
| React component / hook (`*.tsx`, `*.jsx`, `use*.ts`) | frontend-architecture, react-best-practices |
| Next.js route files (`app/**/page.tsx`, `layout.tsx`, route handlers, server actions) | + frontend-architecture › server/client boundary; `next-best-practices` only if the user installed it |
| React test (`*.test.tsx`, `*.spec.tsx`) | + react-testing-library, unit-testing |
| Other unit test (`*.test.ts`, `*.spec.ts`; not integration tests) | unit-testing |
| Backend source: routes, services, repositories, adapters, jobs, composition root | onion-architecture |
| Fastify app, routes, plugins, hooks | + fastify-best-practices |
| Any file that defines or parses a Zod schema, or a shared contract | + zod |
| Type-level work (generics, conditional / mapped types, tsconfig, declaration files) | + typescript-expert |
| Code that handles untrusted input, auth, sessions, secrets, files, shell, SQL, HTML, redirects, LLM prompts | + security |
| Docs, config, CI, lockfiles | none (project rules only) |

## Rules

- A plan step lists the union of its files' skills under `Skills for implementer`.
- Only skills from the table or the project's own list. Never a skill that is not installed: check
  that the `engineering-paved-path` skills are available; if not, say so instead of naming them.
- Workflow skills (`run-plan`, `workflow-retro`, `spec-format`, this one) are never assigned to a step.
- Load a skill's CRITICAL and HIGH sections before writing or planning code it covers.
