import { describe, expect, it } from 'vitest';
import { indexItems, search, stem, tokenize } from '../src/lib/search';
import type { SearchItem } from '../src/types';

const item = (over: Partial<SearchItem>): SearchItem => ({
  id: `skill:p/${over.name ?? 'x'}`,
  kind: 'skill',
  name: 'x',
  displayName: 'X',
  description: '',
  plugin: 'p',
  keywords: [],
  author: 'A',
  version: '1.0.0',
  updated: '',
  installText: '/plugin install p@m',
  invocation: '',
  body: [],
  ...over,
});

const items: SearchItem[] = [
  item({ name: 'refactor', displayName: 'Refactor', description: 'Refactor a React component step by step.', keywords: ['react'], updated: '2026-01-01' }),
  item({ id: 'agent:p/reviewer', kind: 'agent', name: 'reviewer', displayName: 'Reviewer', description: 'Reviews code.', author: 'B', updated: '2026-03-01' }),
  item({ id: 'plugin:budget', kind: 'plugin', name: 'budget', displayName: 'Budget', description: 'Track expenses.', keywords: ['finance'], updated: '2026-02-01' }),
];
const index = indexItems(items);
const names = (r: SearchItem[]) => r.map((i) => i.name);

describe('tokenize', () => {
  it('drops stop words but keeps a query made only of them', () => {
    expect(tokenize('a skill for React').map((t) => t.raw)).toEqual(['skill', 'react']);
    expect(tokenize('for the').map((t) => t.raw)).toEqual(['for', 'the']);
  });

  it('adds stems and synonyms as variants', () => {
    const [t] = tokenize('refactoring', { refactoring: ['cleanup'] });
    expect(t.variants).toEqual(expect.arrayContaining(['refactoring', 'refactor', 'cleanup']));
  });
});

describe('stem', () => {
  it('strips common English suffixes from longer words only', () => {
    expect(stem('reviews')).toBe('review');
    expect(stem('testing')).toBe('test');
    expect(stem('bus')).toBe('bus');
  });
});

describe('search', () => {
  it('matches a natural-language request through stop words and kind words', () => {
    expect(names(search(index, { q: 'I need a skill for refactoring React' }))).toEqual(['refactor']);
  });

  it('requires every meaningful word to match', () => {
    expect(search(index, { q: 'react kubernetes' })).toEqual([]);
  });

  it('expands synonyms', () => {
    expect(names(search(index, { q: 'money' }, { money: ['finance'] }))).toEqual(['budget']);
  });

  it('returns everything for an empty query and applies facets', () => {
    expect(search(index, {})).toHaveLength(3);
    expect(names(search(index, { kinds: ['agent'] }))).toEqual(['reviewer']);
    expect(names(search(index, { keywords: ['finance'] }))).toEqual(['budget']);
    expect(names(search(index, { author: 'B' }))).toEqual(['reviewer']);
  });

  it('sorts by name and by most recent update', () => {
    expect(names(search(index, { sort: 'name' }))).toEqual(['budget', 'refactor', 'reviewer']);
    expect(names(search(index, { sort: 'updated' }))).toEqual(['reviewer', 'budget', 'refactor']);
  });
});
