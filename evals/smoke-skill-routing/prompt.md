---
description: The plugin loads with its dependencies and routes a Fastify + Zod file to the right skills. Works on every release from 1.0.0.
tags: [smoke]
runs: 1
model: haiku
max_turns: 4
timeout_seconds: 120
allowed_tools: [Skill]
plugins:
  - ../../sdd-engineering
  - ../../engineering-paved-path
  - ../../research-tools
  - ../../architecture-review
  - ../../fastify-best-practices
  - ../../typescript-expert
  - ../../zod
---

Load the sdd-engineering:skill-routing skill and use its table. A plan step changes one file, `server/src/modules/orders/orders.routes.ts`: a Fastify route that parses the request body with a Zod schema. Which skills does the step need? Do not load the other skills. Answer with one comma-separated line of skill names.
