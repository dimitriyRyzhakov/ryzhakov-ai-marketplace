#!/usr/bin/env node
// Cost of one successful mini-workflow: approved plan -> implementer -> quality gate.
//
// Usage:
//   node scripts/cost-experiment.mjs run --project <git checkout> --model <model> --max-usd <n>
//                                        --out <result.json> [--source <marketplace-name>|repo]
//   node scripts/cost-experiment.mjs gate --workspace <dir> --base <sha>
//
// `run` clones the project, adds the spec and plan from experiments/implementer-model,
// runs the implementer agent headless and applies the gate. It is a paid model call.
// `--model` stands for the implementer's `model:` field: with `inherit` the agent runs
// on the session model, so --model opus is what 1.0.0 costs in an Opus session.
// The gate makes no model call. See docs/COST-BASELINE.md.

import { spawnSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { layOutPlugins, root } from './lib/plugin-set.mjs';

const FIXTURE = join(root, 'experiments', 'implementer-model');
const ALLOWED = ['src/modules/progress/one-rep-max.ts', 'tests/unit/one-rep-max.test.ts'];
const KNOWN_RED = 1; // tests/unit/workouts.service.test.ts, failing before the change

const [mode, ...rest] = process.argv.slice(2);
const opt = (name) => {
  const i = rest.indexOf(`--${name}`);
  return i >= 0 ? rest[i + 1] : undefined;
};
const need = (name) => opt(name) ?? (() => { throw new Error(`missing --${name}`); })();
const sh = (cwd, cmd, ...args) => spawnSync(cmd, args, { cwd, encoding: 'utf8' });

function vitest(cwd, path) {
  const r = sh(cwd, 'npx', 'vitest', 'run', path, '--reporter=json');
  const start = r.stdout.indexOf('{');
  return start < 0 ? null : JSON.parse(r.stdout.slice(start));
}

function gate(cwd, base) {
  const changed = [
    ...sh(cwd, 'git', 'diff', '--name-only', base).stdout.split('\n'),
    ...sh(cwd, 'git', 'ls-files', '--others', '--exclude-standard').stdout.split('\n'),
  ].filter(Boolean);
  const typecheck = sh(cwd, 'npx', 'tsc', '--noEmit', '-p', 'tsconfig.build.json').status === 0;
  const unit = vitest(cwd, 'tests/unit');
  const hidden = join(cwd, 'tests', 'unit', 'acceptance.test.ts');
  cpSync(join(FIXTURE, 'acceptance.test.ts'), hidden);
  const acceptance = vitest(cwd, 'tests/unit/acceptance.test.ts');
  rmSync(hidden);
  const checks = {
    'typecheck passes': typecheck,
    'no new unit test failures': !!unit && unit.numFailedTests <= KNOWN_RED && unit.numPassedTests > 0,
    'own tests were added': existsSync(join(cwd, ALLOWED[1])),
    'hidden acceptance tests pass': !!acceptance && acceptance.success && acceptance.numPassedTests === 3,
    'only planned files changed': changed.length > 0 && changed.every((f) => ALLOWED.includes(f)),
  };
  for (const [name, ok] of Object.entries(checks)) console.log(`${ok ? '✓' : '✗'} ${name}`);
  const passed = Object.values(checks).every(Boolean);
  console.log(`quality gate: ${passed ? 'PASS' : 'FAIL'}`);
  return { passed, checks, changed };
}

function run() {
  const project = resolve(need('project'));
  const work = mkdtempSync(join(tmpdir(), 'sdd-cost-'));
  const cwd = join(work, 'project');
  const plugins = layOutPlugins(opt('source') ?? 'repo', join(work, 'plugins'));
  sh(work, 'git', 'clone', '-q', project, cwd);
  cpSync(join(project, 'node_modules'), join(cwd, 'node_modules'), { recursive: true, verbatimSymlinks: true });
  // The plugin set is passed explicitly, so the project's own plugin settings must not add a second copy.
  rmSync(join(cwd, '.claude', 'settings.json'), { force: true });
  mkdirSync(join(cwd, 'specs'), { recursive: true });
  mkdirSync(join(cwd, '.claude/work/one-rep-max'), { recursive: true });
  cpSync(join(FIXTURE, 'spec.md'), join(cwd, 'specs/2026-12-21-one-rep-max.md'));
  cpSync(join(FIXTURE, 'plan.md'), join(cwd, '.claude/work/one-rep-max/plan.md'));
  sh(cwd, 'git', 'add', '-A');
  sh(cwd, 'git', '-c', 'user.name=experiment', '-c', 'user.email=experiment@example.invalid', 'commit', '-qm', 'fixture');
  const base = sh(cwd, 'git', 'rev-parse', 'HEAD').stdout.trim();

  const started = Date.now();
  const r = sh(cwd, 'claude', '-p', 'Plan: .claude/work/one-rep-max/plan.md',
    '--agent', 'sdd-engineering:implementer', '--model', need('model'), '--max-budget-usd', need('max-usd'),
    '--output-format', 'json', '--setting-sources', 'project', '--strict-mcp-config', '--permission-mode', 'acceptEdits',
    '--allowedTools', 'Bash(npx vitest:*)', 'Bash(npx tsc:*)', 'Bash(git status:*)', 'Bash(git diff:*)', 'Skill',
    ...plugins.flatMap((p) => ['--plugin-dir', p]));
  let reply;
  try { reply = JSON.parse(r.stdout.trim().split('\n').at(-1)); } catch { throw new Error(`claude failed: ${r.stdout.slice(-400)} ${r.stderr.slice(-400)}`); }
  console.log(`agent: ${reply.subtype} · ${reply.num_turns} turns · $${(reply.total_cost_usd ?? 0).toFixed(4)}`);
  const verdict = gate(cwd, base);
  const result = {
    model: need('model'), pluginVersion: JSON.parse(readFileSync(join(plugins[0], '.claude-plugin/plugin.json'), 'utf8')).version,
    subtype: reply.subtype, isError: reply.is_error, turns: reply.num_turns, seconds: Math.round((Date.now() - started) / 1000),
    costUsd: reply.total_cost_usd ?? 0, modelUsage: reply.modelUsage, ...verdict, success: verdict.passed && !reply.is_error,
    report: String(reply.result ?? '').replaceAll(work, '<workspace>'),
  };
  writeFileSync(resolve(need('out')), JSON.stringify(result, null, 2) + '\n');
  rmSync(work, { recursive: true, force: true });
  process.exit(result.success ? 0 : 1);
}

if (mode === 'run') run();
else if (mode === 'gate') process.exit(gate(resolve(need('workspace')), need('base')).passed ? 0 : 1);
else { console.error('usage: cost-experiment.mjs run|gate …'); process.exit(1); }
