# Cost baseline: sdd-engineering

Measured on 2026-12-21 with Claude Code 2.1.353. Costs are list-price estimates reported by Claude Code (`total_cost_usd`), not an invoice.

## Result

| | Baseline (1.0.0) | Optimized (1.1.0) | Change |
| :- | -: | -: | -: |
| `implementer` model | inherits the session: Opus 5.6 | Sonnet 5.6 | |
| Attempts / successful | 2 / 2 | 2 / 2 | |
| Total cost of all attempts | $0.4594 | $0.2190 | |
| **Cost per successful workflow** | **$0.2297** | **$0.1095** | **−52%** |
| Quality gate | 2 / 2 pass | 2 / 2 pass | no change |

Cost per successful workflow = cost of all attempts, failed ones included, divided by the number of attempts that pass the quality gate.

## What was measured

A **mini-workflow**, the build stage of `/sdd-engineering:run-plan`: an approved spec and a READY plan → the `implementer` agent → the quality gate. The spec, planning, architecture review and plan verification stages are **not** in these numbers.

- Project: a fresh clone of [fintess](https://github.com/dimitriyRyzhakov/fintess), a Fastify + Zod API, for every attempt.
- Task: add `estimateOneRepMax` and its unit tests, two new files. Fixture: [`experiments/implementer-model/`](../experiments/implementer-model).
- Each attempt is a headless session with only the seven plugins of the set loaded and a cost cap.

## The one optimization

`plugins/sdd-engineering/agents/implementer.md`: `model: inherit` → `model: sonnet`. The implementer executes a plan that a stronger model already wrote, so it needs less reasoning than planning does. The prompt, tools, skills, plan and gate were the same in both arms.

The harness sets the model with `--model`, which gives the agent the same model as its `model:` field would. The candidate attempts loaded the working copy that became 1.1.0; `sonnet-1` ran before the version number was bumped, so its record says 1.0.0.

## Quality gate

Deterministic, no model call. An attempt is successful only if all five pass:

1. `tsc` passes on the build config.
2. No unit test failures beyond the one that was already red in the project.
3. The implementer added its own tests.
4. Hidden acceptance tests for AC-1 to AC-3 pass. They are copied in after the run, so the agent never sees them.
5. Only the two files named in the plan changed.

The gate was checked before the paid runs: it fails an untouched workspace and an out-of-scope edit, and passes a reference solution.

Decision rule, set before the runs: ship the change only if the gate stays green and the cost goes down. Both held, so it is in 1.1.0.

## Attempts

| Attempt | Cost | Turns | Seconds | Cache write | Cache read | Output | Gate |
| :- | -: | -: | -: | -: | -: | -: | :- |
| opus-1 | $0.2538 | 11 | 30 | 22,476 | 67,673 | 3,021 | pass |
| opus-2 | $0.2056 | 13 | 30 | 16,499 | 76,479 | 2,916 | pass |
| sonnet-1 | $0.1208 | 11 | 27 | 19,517 | 79,825 | 3,476 | pass |
| sonnet-2 | $0.0982 | 12 | 30 | 12,775 | 105,824 | 3,647 | pass |

Raw records: [`experiments/implementer-model/results/`](../experiments/implementer-model/results).

## Limits

- Two attempts per arm on one small task. The direction is clear, since every Sonnet attempt was cheaper than every Opus attempt, but −52% is not a precise estimate and says nothing about large or hard plans.
- The second attempt in each arm was cheaper partly because it reused the prompt cache of the first. Comparing first attempts only gives the same −52%.
- The saving applies to the implementer when the session runs on Opus. If your session already runs on Sonnet, 1.1.0 costs the same as 1.0.0; on Haiku it costs more.

## Repeat it

```bash
node scripts/cost-experiment.mjs run --source ryzhakov-ai-marketplace-stable --model opus \
  --max-usd 0.45 --project ../fintess --out opus.json
node scripts/cost-experiment.mjs run --source repo --model sonnet \
  --max-usd 0.25 --project ../fintess --out sonnet.json
```

These are paid model calls. The project folder needs its `node_modules` installed.
