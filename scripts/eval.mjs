#!/usr/bin/env node
// Runs the current sdd-engineering eval suite against any copy of the plugin.
//
// Usage:
//   node scripts/eval.mjs repo                [claude plugin eval options]
//   node scripts/eval.mjs <marketplace-name>  [claude plugin eval options]
//
//   repo                 the working copy under plugins/
//   <marketplace-name>   the copy installed from that marketplace, for example
//                        ryzhakov-ai-marketplace or ryzhakov-ai-marketplace-stable
//
// Why not plain `claude plugin eval`:
//   - eval runs are isolated and do not see installed plugins, so the
//     dependencies have to be passed as plugins under test, and a case may only
//     name plugin folders below the evaluated directory;
//   - the suite lives in evals/ at the repository root, outside the plugin, so
//     every release, including 1.0.0, is checked by the same cases.
//
// Upstream skills (zod, fastify, typescript) are not stored in this repository
// and always come from the installed copies. Every run is a paid model call.

import { spawnSync } from 'node:child_process';
import { cpSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { layOutPlugins, root } from './lib/plugin-set.mjs';

const [source, ...evalArgs] = process.argv.slice(2);
if (!source || source.startsWith('-')) {
  console.error('usage: node scripts/eval.mjs repo|<marketplace-name> [claude plugin eval options]');
  process.exit(1);
}

const work = mkdtempSync(join(tmpdir(), 'sdd-eval-'));
let status = 1;
try {
  layOutPlugins(source, work);
  cpSync(join(root, 'evals'), join(work, 'evals'), {
    recursive: true,
    filter: (p) => !p.includes(join('evals', 'results')),
  });
  const run = spawnSync('claude', ['plugin', 'eval', work, '--trust-plugin', '--no-publish', '--ablation', 'none', ...evalArgs], { stdio: 'inherit' });
  status = run.status ?? 1;
} finally {
  rmSync(work, { recursive: true, force: true });
}
process.exit(status);
