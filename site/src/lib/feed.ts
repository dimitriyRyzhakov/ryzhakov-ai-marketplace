import type { Plugin } from '../types';

export interface Release {
  plugin: Plugin;
  version: string;
  date: string;
  summary: string;
}

/** All CHANGELOG entries across plugins, newest first. */
export function releaseFeed(plugins: Record<string, Plugin>): Release[] {
  return Object.values(plugins)
    .flatMap((plugin) => plugin.changelog.map((c) => ({ plugin, ...c })))
    .sort((a, b) => (b.date || '').localeCompare(a.date || ''));
}
