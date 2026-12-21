import { useMemo } from 'react';
import { ItemCard } from '../components/ItemCard';
import { KindDot } from '../components/ui';
import { t } from '../i18n';
import { KIND_ORDER, useCatalog } from '../lib/catalog';
import { buildHash, navigate, type Route } from '../lib/router';
import { search, type Filters } from '../lib/search';
import synonyms from '../lib/synonyms.json';
import type { Kind } from '../types';

const list = (v: string | null) => (v ? v.split(',').filter(Boolean) : []);
const toggle = (values: string[], v: string) =>
  (values.includes(v) ? values.filter((x) => x !== v) : [...values, v]).join(',') || undefined;

export function Search({ route }: { route: Route }) {
  const { items, index } = useCatalog();
  const params = Object.fromEntries(route.params) as Record<string, string>;
  const q = params.q ?? '';
  const kinds = list(route.params.get('kind')) as Kind[];
  const keywords = list(route.params.get('keyword'));
  const author = params.author ?? '';
  const sort = (params.sort as Filters['sort']) ?? 'relevance';

  // route.params is a new object on every hash change; key the memo on its text.
  const paramsKey = route.params.toString();
  const results = useMemo(
    () => search(index, { q, kinds, keywords, author, sort }, synonyms),
    [index, paramsKey], // q, kinds, keywords, author, sort all derive from paramsKey
  );

  const allKeywords = useMemo(() => [...new Set(items.flatMap((i) => i.keywords))].sort(), [items]);
  const authors = useMemo(() => [...new Set(items.map((i) => i.author).filter(Boolean))].sort(), [items]);
  const countKind = (k: string) => items.filter((i) => i.kind === k).length;
  const hasFilters = kinds.length > 0 || keywords.length > 0 || author !== '';
  const facet = (patch: Record<string, string | undefined>) => buildHash('/search', { ...params, ...patch });

  return (
    <div className="search-layout">
      <aside className="facets">
        <div className="facets-head">
          <span>{t.search.filters}</span>
          <a className="link-btn" style={{ fontSize: 11, color: 'var(--accent)' }} href={buildHash('/search', { q })}>
            {t.search.reset}
          </a>
        </div>

        <div className="facet-title">{t.search.type}</div>
        <div className="facet-group">
          {KIND_ORDER.map((k) => (
            <a key={k} className={`facet-btn${kinds.includes(k) ? ' on' : ''}`} href={facet({ kind: toggle(kinds, k) })}>
              <KindDot kind={k} />
              <span className="label">{t.kinds.plural[k]}</span>
              <span className="count">{countKind(k)}</span>
            </a>
          ))}
        </div>

        <div className="facet-title">{t.search.keywords}</div>
        <div className="tag-cloud">
          {allKeywords.length ? (
            allKeywords.map((k) => (
              <a key={k} className={`tag${keywords.includes(k) ? ' on' : ''}`} href={facet({ keyword: toggle(keywords, k) })}>
                {k}
              </a>
            ))
          ) : (
            <span className="faint">{t.search.noKeywords}</span>
          )}
        </div>

        <div className="facet-title">{t.search.author}</div>
        <div className="facet-group">
          {authors.length ? (
            authors.map((a) => (
              <a
                key={a}
                className={`facet-btn${author === a ? ' on' : ''}`}
                href={facet({ author: author === a ? undefined : a })}
              >
                <span className="label" style={{ textTransform: 'none' }}>
                  {a}
                </span>
                <span className="count">{items.filter((i) => i.author === a).length}</span>
              </a>
            ))
          ) : (
            <span className="faint">{t.search.noAuthors}</span>
          )}
        </div>
      </aside>

      <section>
        <div className="results-head">
          <div>
            <h1>{q ? t.search.resultsFor(q) : t.search.overview}</h1>
            <div className="sub">{t.search.resultCount(results.length)}</div>
          </div>
          <label className="sub" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            {t.search.sort}
            <select
              className="sort-select"
              value={sort}
              onChange={(e) => navigate(facet({ sort: e.target.value === 'relevance' ? undefined : e.target.value }))}
            >
              <option value="relevance">{t.search.sortRelevance}</option>
              <option value="name">{t.search.sortName}</option>
              <option value="updated">{t.search.sortUpdated}</option>
            </select>
          </label>
        </div>

        {results.length ? (
          <div className="grid-cards">
            {results.map((item) => (
              <ItemCard key={item.id} item={item} />
            ))}
          </div>
        ) : (
          <div className="empty-results">
            <div style={{ fontSize: 30, marginBottom: 8 }}>🔍</div>
            <h3>{t.search.nothingFound}</h3>
            <p>{t.search.tryOther(hasFilters)}</p>
            {hasFilters && (
              <a className="btn-ghost" href={buildHash('/search', { q })}>
                {t.search.resetFilters}
              </a>
            )}
          </div>
        )}
      </section>
    </div>
  );
}
