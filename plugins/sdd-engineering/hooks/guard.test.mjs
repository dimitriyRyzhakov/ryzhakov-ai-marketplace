// Tests for the sdd-engineering guards. Run: node --test plugins/sdd-engineering/hooks/guard.test.mjs
// Each run builds a throwaway git repository, so the tests do not depend on the project around them.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, realpathSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = realpathSync(mkdtempSync(join(tmpdir(), 'sdd-guard-')));
process.env.CLAUDE_PROJECT_DIR = ROOT;

mkdirSync(join(ROOT, '.claude'), { recursive: true });
mkdirSync(join(ROOT, 'specs'), { recursive: true });
mkdirSync(join(ROOT, 'api/specs'), { recursive: true });
mkdirSync(join(ROOT, 'api/db/migrations'), { recursive: true });
mkdirSync(join(ROOT, 'web/src/ui'), { recursive: true });
writeFileSync(join(ROOT, '.claude/sdd-guards.json'), JSON.stringify({
  protectedPaths: ['web/src/ui'],
  immutableTrackedPaths: ['api/db/migrations'],
  blockedScripts: ['lint:arch:baseline'],
  secretPaths: ['config/private'],
}));
writeFileSync(join(ROOT, 'api/db/migrations/0001_init.sql'), 'create table t (id int);\n');
writeFileSync(join(ROOT, 'specs/2026-12-01-old.md'), '# Old\n\nSpec ID: SPEC-2026-12-01\nStatus: approved\n');
execFileSync('git', ['init', '-q'], { cwd: ROOT });
execFileSync('git', ['add', '.'], { cwd: ROOT });

const { decide, agentName } = await import('./guard.mjs');
const run = (agent, tool, toolInput) => decide({ agent_type: agent, tool_name: tool, tool_input: toolInput, cwd: ROOT })?.reason ?? null;
const bash = (agent, command) => run(agent, 'Bash', { command });

test('agent names with and without the plugin namespace', () => {
  // Both spellings must select the same guard.
  assert.equal(agentName('sdd-engineering:implementer'), 'implementer');
  assert.equal(agentName('implementer'), 'implementer');
  // No agent type means the main session: no guard.
  assert.equal(decide({ tool_name: 'Bash', tool_input: { command: 'git push' } }), null);
});

test('plan-verifier: read-only commands pass', () => {
  for (const cmd of [
    'git diff HEAD~1 --stat',
    'git status 2>&1 | head -50',
    'cat specs/2026-12-01-old.md',
    'cd api && pnpm typecheck',
    'npm test',
    'pnpm exec vitest run src/a.test.ts',
    'npx tsc --noEmit -p tsconfig.json',
  ]) {
    // Each command only reads or runs a configured check.
    assert.equal(bash('plan-verifier', cmd), null, cmd);
  }
});

test('plan-verifier: writes, unknown commands and secrets are blocked', () => {
  for (const cmd of [
    'rm -rf api',
    'git commit -m x',
    'echo x > a.txt',
    'pnpm build',
    'pnpm lint:arch:baseline',
    'cat .env',
    'cat config/private/key.txt',
    'npx tsc',
    'curl https://example.com',
  ]) {
    // Each one writes, runs something outside the allowlist, or reads a secret.
    assert.notEqual(bash('plan-verifier', cmd), null, cmd);
  }
  // The Read tool is blocked on secret files too.
  assert.notEqual(run('plan-verifier', 'Read', { file_path: join(ROOT, '.env.local') }), null);
  assert.equal(run('plan-verifier', 'Read', { file_path: join(ROOT, '.env.example') }), null);
});

test('implementer: source edits pass, protected paths do not', () => {
  // Ordinary source files are the implementer's job.
  assert.equal(run('implementer', 'Write', { file_path: join(ROOT, 'api/src/service.ts') }), null);
  // A new migration is fine; a tracked one is immutable.
  assert.equal(run('implementer', 'Write', { file_path: join(ROOT, 'api/db/migrations/0002_add.sql') }), null);
  assert.notEqual(run('implementer', 'Edit', { file_path: join(ROOT, 'api/db/migrations/0001_init.sql') }), null);
  for (const p of ['.claude/settings.json', '.git/config', '.github/workflows/ci.yml', '.env', 'web/src/ui/Button.tsx', '../outside.ts']) {
    // Config, git internals, CI, secrets, the configured UI kit and paths outside the repo are off limits.
    assert.notEqual(run('implementer', 'Write', { file_path: join(ROOT, p) }), null, p);
  }
});

test('implementer: git writes, gh and hidden commands are blocked', () => {
  for (const cmd of ['git push', 'git commit -am x', 'gh pr create', 'bash -c "git push"', 'echo x > .claude/x', 'rm -rf api', 'pnpm lint:arch:baseline']) {
    // Each one changes git state, talks to GitHub, hides a command or writes a protected path.
    assert.notEqual(bash('implementer', cmd), null, cmd);
  }
  for (const cmd of ['pnpm test', 'git status', 'git add api/src/service.ts', 'rm -rf dist', 'echo ok > api/out.txt']) {
    // Normal development commands stay allowed.
    assert.equal(bash('implementer', cmd), null, cmd);
  }
});

test('spec-creator: only draft specs in spec folders', () => {
  const draft = '# Feature\n\nSpec ID: SPEC-2026-12-20\nStatus: draft\n';
  // Root and package spec folders both accept a well-named draft.
  assert.equal(run('spec-creator', 'Write', { file_path: join(ROOT, 'specs/2026-12-20-feature.md'), content: draft }), null);
  assert.equal(run('spec-creator', 'Write', { file_path: join(ROOT, 'api/specs/M2-2026-12-20-feature.md'), content: draft }), null);
  // Wrong folder, wrong name, approved status and a reused Spec ID are refused.
  assert.notEqual(run('spec-creator', 'Write', { file_path: join(ROOT, 'docs/2026-12-20-feature.md'), content: draft }), null);
  assert.notEqual(run('spec-creator', 'Write', { file_path: join(ROOT, 'specs/feature.md'), content: draft }), null);
  assert.notEqual(run('spec-creator', 'Write', { file_path: join(ROOT, 'specs/2026-12-20-feature.md'), content: draft.replace('draft', 'approved') }), null);
  assert.notEqual(run('spec-creator', 'Write', { file_path: join(ROOT, 'specs/2026-12-01-other.md'), content: draft.replace('2026-12-20', '2026-12-01') }), null);
  // An approved spec is not editable any more.
  assert.notEqual(run('spec-creator', 'Edit', { file_path: join(ROOT, 'specs/2026-12-01-old.md'), old_string: 'Old', new_string: 'New' }), null);
});

test('hook process: exit 2 with a reason, exit 0 for the main session', () => {
  const guard = join(HERE, 'guard.mjs');
  const env = { ...process.env, CLAUDE_PROJECT_DIR: ROOT };
  const blocked = spawnSync('node', [guard], { input: JSON.stringify({ agent_type: 'implementer', tool_name: 'Bash', tool_input: { command: 'git push' } }), env });
  // A guarded agent's blocked call exits 2 and explains why on stderr.
  assert.equal(blocked.status, 2);
  assert.match(String(blocked.stderr), /implementer-guard: blocked/);
  const main = spawnSync('node', [guard], { input: JSON.stringify({ tool_name: 'Bash', tool_input: { command: 'git push' } }), env });
  // The main session is never blocked by these guards.
  assert.equal(main.status, 0);
  const garbage = spawnSync('node', [guard], { input: 'not json', env });
  // Unreadable input fails closed.
  assert.equal(garbage.status, 2);
});

test('regressions: known bypasses stay blocked', () => {
  for (const cmd of [
    'git diff --color --output=api/src/pwned.ts',
    'git log --pretty --output=api/src/pwned.ts',
    'git diff --relative --output api/src/pwned.ts',
    'git diff /dev/null .env',
    'GIT_EXTERNAL_DIFF=rm git diff',
    'git -c core.pager=sh diff',
    "git diff $(echo HEAD)",
    '/usr/bin/git diff',
    'cat {.env,README.md}',
  ]) {
    // Write-capable flags, --no-index tricks, env prefixes, substitutions and expansions are refused.
    assert.notEqual(bash('plan-verifier', cmd), null, cmd);
  }
  for (const cmd of ['pnpm -C api exec gh repo view', 'npx --yes gh pr list', 'git fetch origin main:main', 'git fetch origin +main']) {
    // A runner that would start gh, and fetches that move local refs, are refused for the implementer.
    assert.notEqual(bash('implementer', cmd), null, cmd);
  }
});
