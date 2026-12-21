// Runs scripts/build-catalog.mjs against a throwaway marketplace and checks the JSON.

import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { Catalog } from '../src/types';

const script = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..', 'scripts', 'build-catalog.mjs');

let root: string;

function write(path: string, content: string | object) {
  const file = join(root, path);
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, typeof content === 'string' ? content : JSON.stringify(content));
}

function build(): Catalog {
  const out = join(root, 'out.json');
  execFileSync(process.execPath, [script, '--root', root, '--out', out], { stdio: 'pipe' });
  return JSON.parse(readFileSync(out, 'utf8')) as Catalog;
}

function buildError(): string {
  try {
    build();
  } catch (err) {
    return String((err as { stderr?: Buffer }).stderr ?? err);
  }
  throw new Error('expected the build to fail');
}

beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), 'catalog-test-'));
  write('.claude-plugin/marketplace.json', {
    name: 'test-market',
    owner: { name: 'T' },
    plugins: [{ name: 'demo', source: './plugins/demo' }],
  });
  write('plugins/demo/.claude-plugin/plugin.json', {
    name: 'demo',
    version: '1.2.0',
    description: 'Demo plugin.',
    author: { name: 'Ann' },
    keywords: ['react'],
  });
});

afterEach(() => rmSync(root, { recursive: true, force: true }));

describe('build-catalog', () => {
  it('reads dependencies from plugin.json in both forms', () => {
    expect(build().plugins[0].deps).toEqual([]);
    write('plugins/demo/.claude-plugin/plugin.json', {
      name: 'demo',
      version: '1.2.0',
      dependencies: ['zod', { name: 'base', version: '^1.0.0' }],
    });
    expect(build().plugins[0].deps).toEqual([
      { name: 'zod', range: '' },
      { name: 'base', range: '^1.0.0' },
    ]);
  });

  it('collects every artifact type with invocations and tools', () => {
    write('plugins/demo/skills/refactor/SKILL.md', '---\nname: refactor\ndescription: >\n  Refactor React\n  components.\nallowed-tools: Read, Edit\n---\nBody text.\n');
    write('plugins/demo/agents/reviewer.md', '---\nname: reviewer\ndescription: "Reviews code."\ntools: [Read, Grep]\n---\nAgent body.\n');
    write('plugins/demo/commands/ship.md', '---\ndescription: Ship it\n---\n');
    write('plugins/demo/hooks/hooks.json', { hooks: { PreToolUse: [{ matcher: 'Bash', hooks: [] }] } });
    write('plugins/demo/.mcp.json', { mcpServers: { db: { command: 'x' } } });
    write('plugins/demo/CHANGELOG.md', '# Changelog\n\n## [1.2.0] - 2026-07-01\n- Added refactor.\n\n## 1.1.0 (2026-06-01)\n- Older.\n');

    const catalog = build();
    expect(catalog.marketplace.name).toBe('test-market');
    expect(catalog.plugins).toHaveLength(1);
    const [plugin] = catalog.plugins;
    expect(plugin).toMatchObject({
      name: 'demo',
      displayName: 'Demo',
      author: 'Ann',
      validated: true,
      installText: '/plugin install demo@test-market',
    });
    expect(plugin.changelog).toEqual([
      { version: '1.2.0', date: '2026-07-01', summary: 'Added refactor.' },
      { version: '1.1.0', date: '2026-06-01', summary: 'Older.' },
    ]);

    const byKind = Object.fromEntries(catalog.entries.map((e) => [e.kind, e]));
    expect(byKind.skill).toMatchObject({
      name: 'refactor',
      description: 'Refactor React components.',
      invocation: '/demo:refactor',
      tools: ['Read', 'Edit'],
      body: ['Body text.'],
    });
    expect(byKind.agent).toMatchObject({ description: 'Reviews code.', invocation: '@demo:reviewer', tools: ['Read', 'Grep'] });
    expect(byKind.command).toMatchObject({ name: 'ship', invocation: '/demo:ship' });
    expect(byKind.hook).toMatchObject({ name: 'PreToolUse', body: ['Matchers: Bash'] });
    expect(byKind.mcp).toMatchObject({ name: 'db' });
  });

  it('produces an empty catalog when there are no plugins', () => {
    rmSync(join(root, 'plugins'), { recursive: true });
    write('.claude-plugin/marketplace.json', { name: 'test-market', owner: { name: 'T' }, plugins: [] });
    const catalog = build();
    expect(catalog.plugins).toEqual([]);
    expect(catalog.entries).toEqual([]);
  });

  it('skips plugins that are not listed in marketplace.json', () => {
    write('plugins/extra/.claude-plugin/plugin.json', { name: 'extra', version: '0.1.0' });
    expect(build().plugins.map((p) => p.name)).toEqual(['demo']);
  });

  it('ignores an unlisted work-in-progress folder even without a manifest', () => {
    write('plugins/wip/hooks/hooks.json', { hooks: {} });
    expect(build().plugins.map((p) => p.name)).toEqual(['demo']);
  });

  it('fails when a skill has no description', () => {
    write('plugins/demo/skills/bad/SKILL.md', '---\nname: bad\n---\n');
    expect(buildError()).toMatch(/needs a description/);
  });

  it('fails when the folder name and plugin.json name differ', () => {
    write('plugins/demo/.claude-plugin/plugin.json', { name: 'other', version: '1.0.0' });
    expect(buildError()).toMatch(/must match the folder name/);
  });
});
