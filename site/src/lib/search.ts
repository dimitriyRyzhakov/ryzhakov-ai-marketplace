// Client-side keyword search: stop words, light English stemming, synonym
// expansion, and field-weighted scoring. Every meaningful query word must
// match somewhere in an item for the item to be returned.

import type { Kind, SearchItem } from '../types';

export type Synonyms = Record<string, string[]>;

export interface Filters {
  q?: string;
  kinds?: Kind[];
  keywords?: string[];
  author?: string;
  sort?: 'relevance' | 'name' | 'updated';
}

const WEIGHT = { name: 5, prefix: 3, keyword: 3, kind: 3, description: 2, body: 1 };

const STOPWORDS = new Set([
  'a', 'an', 'the', 'and', 'or', 'of', 'to', 'for', 'with', 'in', 'on', 'at', 'by', 'from',
  'is', 'are', 'be', 'it', 'this', 'that', 'my', 'me', 'i', 'we', 'need', 'want', 'some',
  'something', 'how', 'can', 'do', 'please', 'help',
]);

// Words that name an artifact type ("skill", "agents") match that type.
const KIND_WORDS: Record<Kind, string[]> = {
  plugin: ['plugin', 'plugins'],
  skill: ['skill', 'skills'],
  agent: ['agent', 'agents', 'subagent'],
  command: ['command', 'commands', 'slash'],
  hook: ['hook', 'hooks'],
  mcp: ['mcp', 'server', 'servers'],
};

export function stem(word: string): string {
  if (word.length <= 4) return word;
  for (const suffix of ['ing', 'ed', 'es', 's']) {
    if (word.endsWith(suffix) && word.length - suffix.length >= 3) {
      return word.slice(0, -suffix.length);
    }
  }
  return word;
}

export interface Token {
  raw: string;
  variants: string[];
}

export function tokenize(query: string, synonyms: Synonyms = {}): Token[] {
  const words = query.toLowerCase().split(/[^\p{L}\p{N}]+/u).filter(Boolean);
  // Drop stop words unless that would leave nothing to search for.
  const meaningful = words.filter((w) => !STOPWORDS.has(w));
  return (meaningful.length ? meaningful : words).map((raw) => {
    const s = stem(raw);
    return {
      raw,
      variants: [...new Set([raw, s, ...(synonyms[raw] ?? []), ...(synonyms[s] ?? [])])],
    };
  });
}

interface Indexed {
  item: SearchItem;
  name: string;
  keywords: string;
  description: string;
  body: string;
  kindWords: string[];
}

export function indexItems(items: SearchItem[]): Indexed[] {
  return items.map((item) => ({
    item,
    name: `${item.name} ${item.displayName}`.toLowerCase(),
    keywords: item.keywords.join(' ').toLowerCase(),
    description: item.description.toLowerCase(),
    body: item.body.join(' ').toLowerCase(),
    kindWords: KIND_WORDS[item.kind] ?? [item.kind],
  }));
}

export function score(doc: Indexed, tokens: Token[]): number {
  if (!tokens.length) return 1;
  let total = 0;
  for (const token of tokens) {
    let best = 0;
    for (const v of token.variants) {
      let hit = 0;
      if (doc.name.includes(v)) hit += WEIGHT.name;
      if (doc.name.startsWith(v)) hit += WEIGHT.prefix;
      if (doc.keywords.includes(v)) hit += WEIGHT.keyword;
      if (doc.kindWords.includes(v)) hit += WEIGHT.kind;
      if (doc.description.includes(v)) hit += WEIGHT.description;
      if (doc.body.includes(v)) hit += WEIGHT.body;
      best = Math.max(best, hit);
    }
    if (best === 0) return 0;
    total += best;
  }
  return total;
}

export function search(index: Indexed[], filters: Filters, synonyms: Synonyms = {}): SearchItem[] {
  const { q = '', kinds = [], keywords = [], author = '', sort = 'relevance' } = filters;
  const tokens = tokenize(q, synonyms);
  let hits = index
    .map((doc) => ({ item: doc.item, s: score(doc, tokens) }))
    .filter((x) => x.s > 0);
  if (kinds.length) hits = hits.filter((x) => kinds.includes(x.item.kind));
  if (keywords.length) hits = hits.filter((x) => keywords.some((k) => x.item.keywords.includes(k)));
  if (author) hits = hits.filter((x) => x.item.author === author);
  hits.sort((a, b) => {
    if (sort === 'name') return a.item.displayName.localeCompare(b.item.displayName);
    if (sort === 'updated') return (b.item.updated || '').localeCompare(a.item.updated || '');
    return b.s - a.s || a.item.displayName.localeCompare(b.item.displayName);
  });
  return hits.map((x) => x.item);
}
