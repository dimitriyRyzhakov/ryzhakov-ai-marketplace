# Demo

Video (5:15, 1080p, no sound, Ukrainian title cards): [sdd-marketplace-demo.mp4](https://github.com/dimitriyRyzhakov/ryzhakov-ai-marketplace/releases/download/sdd-engineering--v1.1.0/sdd-marketplace-demo.mp4)

| Time | Scene | What it shows |
| :- | :- | :- |
| 0:05 | Repository | Manifests, plugins, documentation, release tags |
| 0:41 | Catalog UI | Live GitHub Pages: contents, version 1.1.0 and dependencies of `sdd-engineering` |
| 1:15 | Install 1.0.0 | `fintess` project, seven plugins, no errors, telemetry reports 1.0.0 |
| 2:01 | Verified workflow | Approved plan → implementer → quality gate, on Opus and then on Sonnet, with the cost of each |
| 3:00 | Update to 1.1.0 | Plugin list, telemetry, evals of the new `run-plan --dry-run` |
| 3:56 | Return to 1.0.0 | Stable channel, plugin list, telemetry, smoke eval |

Commands were recorded live. Editing notes:

- In the workflow scene the waiting time is sped up four times.
- Scenes were recorded as the release went on, so the catalog scene already shows 1.1.0 while the next one installs 1.0.0.
- The eval in the update scene is a repeat. The first check of the installed 1.1.0 had one red run, which was cut from the video and is described in [RELEASE-EVIDENCE.md](RELEASE-EVIDENCE.md#evals).
- `plugins`, `telemetry` and `sdd-eval` in the terminal are short local wrappers around `claude plugin list --json`, the telemetry command in [RELEASE-EVIDENCE.md](RELEASE-EVIDENCE.md) and `node scripts/eval.mjs`.

## Repeat it

Install, update and return commands are in [RELEASE-EVIDENCE.md](RELEASE-EVIDENCE.md). The cost experiment is in [COST-BASELINE.md](COST-BASELINE.md). Evals call the API and cost about $0.02 for three runs of both cases:

```bash
node scripts/eval.mjs ryzhakov-ai-marketplace --scaffold --runs 3 --max-cost-usd 0.05
```
