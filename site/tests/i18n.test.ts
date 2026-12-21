// Guards the rule "all UI text lives in src/i18n/en.ts": parses every .tsx file
// and fails on words written straight into JSX (text, string children, or
// user-visible attributes such as placeholder/title/aria-label).

import { readdirSync, readFileSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseSync } from 'vite';
import { describe, expect, it } from 'vitest';
import { en } from '../src/i18n/en';

const srcDir = join(dirname(fileURLToPath(import.meta.url)), '..', 'src');
const VISIBLE_ATTRS = new Set(['placeholder', 'title', 'aria-label', 'alt', 'label']);
const HAS_WORD = /[A-Za-z]{2,}/;

type Node = { type?: string; start?: number; [key: string]: unknown };

function tsxFiles(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((d) => {
    const path = join(dir, d.name);
    if (d.isDirectory()) return tsxFiles(path);
    return d.name.endsWith('.tsx') ? [path] : [];
  });
}

function findHardcoded(file: string): string[] {
  const source = readFileSync(file, 'utf8');
  const { program, errors } = parseSync(file, source);
  if (errors.length) throw new Error(`${file}: parse error ${errors[0].message}`);
  const lineOf = (pos = 0) => source.slice(0, pos).split('\n').length;
  const found: string[] = [];
  const report = (node: Node, text: string) =>
    found.push(`${relative(srcDir, file)}:${lineOf(node.start)} ${JSON.stringify(text.trim())}`);

  const walk = (node: unknown, parent?: Node): void => {
    if (!node || typeof node !== 'object') return;
    if (Array.isArray(node)) return node.forEach((n) => walk(n, parent));
    const n = node as Node;
    if (n.type === 'JSXText' && HAS_WORD.test(String(n.value))) report(n, String(n.value));
    if (n.type === 'JSXAttribute') {
      const name = (n.name as Node)?.name;
      const value = n.value as Node | null;
      if (VISIBLE_ATTRS.has(String(name)) && value?.type === 'Literal' && HAS_WORD.test(String(value.value))) {
        report(n, `${name}="${value.value}"`);
      }
    }
    if (n.type === 'JSXExpressionContainer') {
      const expr = n.expression as Node;
      if (expr?.type === 'Literal' && typeof expr.value === 'string' && HAS_WORD.test(expr.value)) report(n, expr.value);
    }
    for (const key of Object.keys(n)) {
      if (key !== 'parent') walk(n[key], n);
    }
  };
  walk(program);
  return found;
}

describe('i18n', () => {
  it('has no user-facing text hardcoded in components (move it to src/i18n/en.ts)', () => {
    const offenders = tsxFiles(srcDir).flatMap(findHardcoded);
    expect(offenders).toEqual([]);
  });

  it('labels every artifact kind', () => {
    for (const kind of ['plugin', 'skill', 'agent', 'command', 'hook', 'mcp'] as const) {
      expect(en.kinds.plural[kind]).toBeTruthy();
      expect(en.kinds.singular[kind]).toBeTruthy();
    }
  });
});
