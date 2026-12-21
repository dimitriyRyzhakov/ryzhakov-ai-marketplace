import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { t } from '../i18n';
import type { Catalog, Plugin, SearchItem } from '../types';
import { indexItems } from './search';

interface CatalogState {
  catalog: Catalog;
  items: SearchItem[];
  plugins: Record<string, Plugin>;
  index: ReturnType<typeof indexItems>;
}

type LoadState =
  | { status: 'loading' }
  | { status: 'error'; message: string }
  | { status: 'ready'; data: CatalogState };

const CatalogContext = createContext<CatalogState | null>(null);

export function toItems(catalog: Catalog): SearchItem[] {
  const plugins: SearchItem[] = catalog.plugins.map((p) => ({
    id: `plugin:${p.name}`,
    kind: 'plugin',
    name: p.name,
    displayName: p.displayName,
    description: p.description,
    plugin: p.name,
    keywords: p.keywords,
    author: p.author,
    version: p.version,
    updated: p.updated,
    installText: p.installText,
    invocation: '',
    body: p.readme,
  }));
  return [...plugins, ...catalog.entries];
}

export function useCatalogLoader(): LoadState {
  const [state, setState] = useState<LoadState>({ status: 'loading' });
  useEffect(() => {
    let cancelled = false;
    fetch(`${import.meta.env.BASE_URL}data/catalog.json`, { cache: 'no-cache' })
      .then((res) => {
        if (!res.ok) throw new Error(`data/catalog.json: HTTP ${res.status}`);
        return res.json() as Promise<Catalog>;
      })
      .then((catalog) => {
        if (cancelled) return;
        const items = toItems(catalog);
        setState({
          status: 'ready',
          data: {
            catalog,
            items,
            plugins: Object.fromEntries(catalog.plugins.map((p) => [p.name, p])),
            index: indexItems(items),
          },
        });
      })
      .catch((err: unknown) => {
        if (!cancelled) setState({ status: 'error', message: err instanceof Error ? err.message : String(err) });
      });
    return () => {
      cancelled = true;
    };
  }, []);
  return state;
}

export function CatalogProvider({ value, children }: { value: CatalogState; children: ReactNode }) {
  return <CatalogContext.Provider value={value}>{children}</CatalogContext.Provider>;
}

export function useCatalog(): CatalogState {
  const ctx = useContext(CatalogContext);
  if (!ctx) throw new Error('useCatalog must be used inside CatalogProvider');
  return ctx;
}

export function useFeedbackUrl(): string {
  const { catalog } = useCatalog();
  return useMemo(() => {
    const title = encodeURIComponent(t.feedbackIssue.title);
    const body = encodeURIComponent(t.feedbackIssue.body);
    return `${catalog.marketplace.url}/issues/new?title=${title}&body=${body}`;
  }, [catalog]);
}

export const KIND_ORDER = ['plugin', 'skill', 'agent', 'command', 'hook', 'mcp'] as const;
