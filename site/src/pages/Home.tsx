import { useState } from 'react';
import { KindDot, Notice } from '../components/ui';
import { t } from '../i18n';
import { KIND_ORDER, useCatalog } from '../lib/catalog';
import { releaseFeed } from '../lib/feed';
import { buildHash, navigate, pluginHash } from '../lib/router';

const STAT_KINDS = ['plugin', 'skill', 'agent', 'command', 'mcp'] as const;

export function Home() {
  const { items, plugins, catalog } = useCatalog();
  const [query, setQuery] = useState('');
  const count = (kind: string) => items.filter((i) => i.kind === kind).length;

  const kwCount: Record<string, number> = {};
  items.forEach((i) => i.keywords.forEach((k) => (kwCount[k] = (kwCount[k] ?? 0) + 1)));
  const topKeywords = Object.keys(kwCount)
    .sort((a, b) => kwCount[b] - kwCount[a])
    .slice(0, 7);
  const news = releaseFeed(plugins).slice(0, 4);

  return (
    <div className="wrap">
      <section className="hero">
        <div className="eyebrow">{t.home.eyebrow}</div>
        <h1>
          {t.home.titleLine1}
          <br />
          {t.home.titleLine2}
        </h1>
        <p className="lead">{t.home.lead}</p>
        <form
          className="hero-search"
          onSubmit={(e) => {
            e.preventDefault();
            const q = query.trim();
            navigate(q ? buildHash('/search', { q }) : '#/');
          }}
        >
          <span className="search-icon">⌕</span>
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t.home.heroPlaceholder}
            autoComplete="off"
            aria-label={t.home.heroLabel}
          />
        </form>
        <div className="chips">
          {topKeywords.map((k) => (
            <a key={k} className="chip" href={buildHash('/search', { keyword: k })}>
              #{k}
            </a>
          ))}
        </div>
      </section>

      {items.length === 0 ? (
        <Notice emoji="📦" title={t.home.emptyTitle} text={t.home.emptyText}>
          <a className="btn" href="#/getting-started">
            {t.home.getStarted}
          </a>
          <a
            className="btn-ghost"
            href={`${catalog.marketplace.url}/blob/main/CONTRIBUTING.md`}
            target="_blank"
            rel="noopener"
          >
            {t.home.contributing}
          </a>
        </Notice>
      ) : (
        <>
          <section className="stats">
            {STAT_KINDS.map((kind) => (
              <a key={kind} className="stat card-hover" href={buildHash('/search', { kind })}>
                <div className="stat-count">{count(kind)}</div>
                <div className="stat-label">{t.home.stats[kind]}</div>
              </a>
            ))}
          </section>

          {news.length > 0 && (
            <section className="section">
              <div className="section-head">
                <h2 className="section-title">{t.home.whatsNew}</h2>
                <a href="#/whats-new">{t.home.allUpdates}</a>
              </div>
              <div className="list">
                {news.map((r) => (
                  <a key={`${r.plugin.name}@${r.version}`} className="row-card" href={pluginHash(r.plugin.name)}>
                    <span className="pill kind-plugin">v{r.version}</span>
                    <div className="grow">
                      <div className="title">{r.plugin.displayName}</div>
                      <div className="sub">{r.summary}</div>
                    </div>
                    <span className="date">{r.date}</span>
                  </a>
                ))}
              </div>
            </section>
          )}

          <section className="section">
            <h2 className="section-title" style={{ marginBottom: 14 }}>
              {t.home.browseByType}
            </h2>
            <div className="browse">
              {KIND_ORDER.map((k) => (
                <a key={k} href={buildHash('/search', { kind: k })}>
                  <KindDot kind={k} />
                  <span style={{ fontWeight: 500, textTransform: 'capitalize' }}>{t.kinds.plural[k]}</span>
                  <span className="count">{count(k)}</span>
                </a>
              ))}
            </div>
          </section>
        </>
      )}
    </div>
  );
}
