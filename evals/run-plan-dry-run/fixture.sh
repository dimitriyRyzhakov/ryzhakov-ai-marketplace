#!/usr/bin/env bash
# Workspace with an approved spec and a READY plan, and no ledger.
set -euo pipefail
mkdir -p specs .claude/work/order-export
cat > CLAUDE.md <<'MD'
One package, `api` (Fastify + Zod). Checks: `npm run typecheck`, `npm test`. No UI.
MD
cat > specs/2026-12-21-order-export.md <<'MD'
# Order export
Spec ID: 2026-12-21-order-export
Status: approved

- AC-1 [api] (Event-driven): WHEN a client requests `GET /orders/export`, the API SHALL return the orders as CSV.
MD
cat > .claude/work/order-export/plan.md <<'MD'
# Plan: order-export
Status: READY
Spec: specs/2026-12-21-order-export.md
Mode: single

## Steps
1. Add `GET /orders/export` in `src/orders.routes.ts`. Covers AC-1. Verify: `npm test`.
MD
