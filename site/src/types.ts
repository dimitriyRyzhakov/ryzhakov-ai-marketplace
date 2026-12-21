// Shape of public/data/catalog.json, produced by scripts/build-catalog.mjs.

export type Kind = 'plugin' | 'skill' | 'agent' | 'command' | 'hook' | 'mcp';

export interface ChangelogEntry {
  version: string;
  date: string;
  summary: string;
}

/** Another plugin this one installs. `range` is empty when any version fits. */
export interface PluginDep {
  name: string;
  range: string;
}

export interface Plugin {
  name: string;
  displayName: string;
  version: string;
  description: string;
  author: string;
  keywords: string[];
  updated: string;
  githubUrl: string;
  installText: string;
  readme: string[];
  changelog: ChangelogEntry[];
  deps: PluginDep[];
  validated: boolean;
}

export interface Entry {
  id: string;
  kind: Exclude<Kind, 'plugin'>;
  name: string;
  displayName: string;
  description: string;
  plugin: string;
  keywords: string[];
  author: string;
  version: string;
  updated: string;
  installText: string;
  githubUrl: string;
  invocation: string;
  tools: string[];
  body: string[];
}

export interface Catalog {
  generatedAt: string;
  marketplace: { name: string; repo: string; url: string; install: string };
  plugins: Plugin[];
  entries: Entry[];
}

/** One searchable item: a plugin or one of its artifacts. */
export interface SearchItem {
  id: string;
  kind: Kind;
  name: string;
  displayName: string;
  description: string;
  plugin: string;
  keywords: string[];
  author: string;
  version: string;
  updated: string;
  installText: string;
  invocation: string;
  body: string[];
}
