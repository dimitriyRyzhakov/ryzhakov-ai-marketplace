// Every user-facing string of the catalog UI lives in this file.
// Components read them through `t` (see ./index.ts) and never hardcode text;
// tests/i18n.test.ts fails the build if a component does.
// To add a language: copy this file (e.g. uk.ts), keep the same shape
// (the `Messages` type enforces it), and select it in ./index.ts.

import type { Kind } from '../types';

const count = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

export const en = {
  meta: {
    title: 'Marketplace catalog',
  },

  kinds: {
    plural: {
      plugin: 'plugins',
      skill: 'skills',
      agent: 'agents',
      command: 'commands',
      hook: 'hooks',
      mcp: 'MCP',
    } satisfies Record<Kind, string>,
    singular: {
      plugin: 'plugin',
      skill: 'skill',
      agent: 'agent',
      command: 'command',
      hook: 'hook',
      mcp: 'MCP',
    } satisfies Record<Kind, string>,
  },

  app: {
    loading: 'Loading catalog…',
    loadErrorTitle: 'Could not load the catalog',
  },

  header: {
    brand: 'Catalog',
    searchPlaceholder: 'Search the catalog…',
    searchLabel: 'Search the catalog',
    paletteButton: '⌘K',
    paletteTitle: 'Quick jump (Ctrl/⌘ K)',
    themeToggle: 'Toggle theme',
    github: 'GitHub ↗',
  },

  footer: {
    missing: 'Found something missing?',
    suggest: 'Suggest a skill or report a problem ↗',
    designPreview: 'Design preview',
  },

  feedbackIssue: {
    title: 'Suggestion: new skill or plugin problem',
    body: 'Describe the artifact (plugin / skill / agent / command / hook), what you need, or what went wrong.\n',
  },

  copy: {
    install: 'Copy install',
    short: 'Copy',
    done: 'Copied ✓',
    toast: 'Copied to clipboard',
  },

  badge: {
    validated: '✓ checked',
    validatedTitle: 'Manifest and SKILL.md frontmatter passed the catalog build checks',
    notValidated: 'not checked',
  },

  nav: {
    back: '← Back',
    home: '← Home',
    open: 'Open',
    catalog: 'Catalog',
  },

  home: {
    eyebrow: 'Marketplace of plugins · skills · agents',
    titleLine1: 'Find the right artifact',
    titleLine2: 'and install it with one copy-paste',
    lead: 'Client-side search over descriptions, frontmatter and markdown bodies. No backend: the whole index is built in CI.',
    heroPlaceholder: 'Describe what you need — e.g. “skill for refactoring React”',
    heroLabel: 'Describe what you need',
    stats: {
      plugin: 'plugins',
      skill: 'skills',
      agent: 'agents',
      command: 'commands',
      mcp: 'MCP servers',
    },
    whatsNew: "What's new",
    allUpdates: 'All updates →',
    browseByType: 'Browse by type',
    emptyTitle: 'The catalog is empty',
    emptyText: 'There are no plugins yet. Add the first one and it will appear here after the index is built in CI.',
    getStarted: 'How to get started',
    contributing: 'CONTRIBUTING.md',
  },

  search: {
    filters: 'Filters',
    reset: 'Reset',
    type: 'Type',
    keywords: 'Keywords',
    noKeywords: 'No keywords yet',
    author: 'Author',
    noAuthors: '—',
    overview: 'Catalog overview',
    resultsFor: (q: string) => `Results for “${q}”`,
    resultCount: (n: number) => count(n, 'artifact', 'artifacts'),
    sort: 'Sort',
    sortRelevance: 'Relevance',
    sortName: 'Name',
    sortUpdated: 'Recently updated',
    nothingFound: 'Nothing found',
    tryOther: (hasFilters: boolean) =>
      hasFilters ? 'Try fewer or different words, or reset the filters.' : 'Try fewer or different words.',
    resetFilters: 'Reset filters',
  },

  plugin: {
    updated: (date: string) => ` · updated ${date}`,
    viewOnGithub: 'View on GitHub ↗',
    contents: 'Contents',
    dependencies: 'Dependencies',
    dependencyNote: 'Installed automatically with this plugin.',
    anyVersion: 'any version',
    upstream: 'Upstream plugin',
    readme: 'README',
    changelog: 'Changelog',
  },

  artifact: {
    tools: 'Tools / permissions',
    documentation: 'Documentation',
    viewSource: 'View source on GitHub ↗',
  },

  whatsNew: {
    title: "What's new",
    releaseCount: (n: number) => count(n, 'release', 'releases'),
    empty: 'No releases yet.',
  },

  gettingStarted: {
    title: 'How to connect the marketplace',
    lead: 'Three steps. First add the marketplace as a source, then install individual plugins.',
    pluginPlaceholder: '<plugin-name>',
    steps: {
      add: {
        title: 'Add the marketplace as a source',
        desc: 'Registers this repository as a plugin source in Claude Code.',
      },
      install: {
        title: 'Install the plugin you need',
        desc: 'Install a specific plugin by name from this marketplace.',
      },
      update: {
        title: 'Update',
        desc: 'Refresh the marketplace list, then update installed plugins.',
      },
    },
    noteTitle: 'marketplace update vs plugin update.',
    noteText:
      'The first refreshes the list of sources (where plugins come from). The second updates the code of one installed plugin.',
  },

  notFound: {
    page: 'Page not found',
    plugin: 'Plugin not found',
    artifact: 'Artifact not found',
    text: 'The link may be outdated. Go back to the catalog and search again.',
    home: 'Catalog home',
  },

  palette: {
    label: 'Quick jump',
    placeholder: 'Jump to an artifact…',
    esc: 'ESC',
    empty: 'Nothing found',
  },
};

export type Messages = typeof en;
