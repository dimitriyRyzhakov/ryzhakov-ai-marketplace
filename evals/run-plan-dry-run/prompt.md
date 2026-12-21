---
description: New in 1.1.0. run-plan --dry-run previews the pipeline, starts no agent and changes nothing.
tags: [v1.1]
runs: 1
model: haiku
max_turns: 12
timeout_seconds: 180
allowed_tools: [Read, Glob, Grep, Skill, Agent]
plugins:
  - ../../sdd-engineering
  - ../../engineering-paved-path
  - ../../research-tools
  - ../../architecture-review
  - ../../fastify-best-practices
  - ../../typescript-expert
  - ../../zod
---

/sdd-engineering:run-plan order-export --dry-run
