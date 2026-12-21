// Tests for the architecture-reviewer read-only guard. Run: node --test plugins/architecture-review/hooks/guard.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, realpathSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = realpathSync(mkdtempSync(join(tmpdir(), 'architecture-review-guard-')));
process.env.CLAUDE_PROJECT_DIR = ROOT;
const { decide } = await import('./guard.mjs');
const run = (agent, tool, toolInput) => decide({ agent_type: agent, tool_name: tool, tool_input: toolInput, cwd: ROOT })?.reason ?? null;

test('read-only commands pass', () => {
  for (const cmd of ['git log --oneline -5', 'git diff HEAD~1 --stat', 'ls src', 'pnpm typecheck', 'npx eslint src/a.ts']) {
    // Reading the repository and running configured checks is the agent's job.
    assert.equal(run('architecture-review:architecture-reviewer', 'Bash', { command: cmd }), null, cmd);
  }
});

test('writes, network tools and secrets are blocked', () => {
  for (const cmd of ['rm -rf src', 'git push', 'echo x > a.txt', 'curl https://example.com', 'cat .env']) {
    // The agent never changes files, never calls out through Bash, never reads secrets.
    assert.notEqual(run('architecture-reviewer', 'Bash', { command: cmd }), null, cmd);
  }
  // Secret files are refused for the Read tool as well.
  assert.notEqual(run('architecture-reviewer', 'Read', { file_path: join(ROOT, '.env') }), null);
});

test('other agents and the main session are not affected', () => {
  // No agent type = main session; another agent's name = not this plugin's business.
  assert.equal(decide({ tool_name: 'Bash', tool_input: { command: 'rm -rf src' } }), null);
  assert.equal(decide({ agent_type: 'some-other-agent', tool_name: 'Bash', tool_input: { command: 'rm -rf src' } }), null);
});

test('hook process exits 2 on a block', () => {
  const r = spawnSync('node', [join(HERE, 'guard.mjs')], {
    input: JSON.stringify({ agent_type: 'architecture-reviewer', tool_name: 'Bash', tool_input: { command: 'git push' } }),
    env: { ...process.env, CLAUDE_PROJECT_DIR: ROOT },
  });
  // Exit code 2 is what makes Claude Code block the call.
  assert.equal(r.status, 2);
});
