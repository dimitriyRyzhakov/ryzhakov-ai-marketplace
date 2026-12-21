# Plan: one-rep-max

Status: READY
Spec: specs/2026-12-21-one-rep-max.md
Mode: single

## Constraints

- Touch only the two files below. No new dependencies, no route changes.
- `tests/unit/workouts.service.test.ts` has one failing test before this change. Leave it alone.

## Contracts

`export function estimateOneRepMax(weight: number, reps: number): number`

## Steps

1. Create `src/modules/progress/one-rep-max.ts` with `estimateOneRepMax`. Covers AC-1, AC-2, AC-3.
   - Skills for implementer: onion-architecture
   - Done when: a pure function with no imports from `db`, `redis` or Fastify.
2. Create `tests/unit/one-rep-max.test.ts`, one test per AC.
   - Skills for implementer: unit-testing
   - Verify: `npx vitest run tests/unit/one-rep-max.test.ts` and `npx tsc --noEmit -p tsconfig.build.json`

## Out of scope

Exposing the value in an endpoint.
