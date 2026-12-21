import { t } from '../i18n';
import { itemHash, navigate } from '../lib/router';
import type { SearchItem } from '../types';
import { CopyButton, KindTag } from './ui';

export function ItemCard({ item }: { item: SearchItem }) {
  const meta = item.kind === 'plugin' ? item.author : `${item.plugin} · ${item.author}`;
  const href = itemHash(item);
  return (
    <article className="card card-hover">
      <div className="card-body">
        <div className="card-top">
          <KindTag kind={item.kind} />
          <span className="card-version">v{item.version}</span>
        </div>
        <a className="card-title" href={href}>
          {item.displayName}
        </a>
        <p className="card-desc">{item.description}</p>
        <div className="card-tags">
          {item.keywords.slice(0, 3).map((k) => (
            <span key={k}>#{k}</span>
          ))}
        </div>
      </div>
      <div className="card-foot">
        <span className="meta" title={meta}>
          {meta}
        </span>
        <div className="actions">
          <CopyButton text={item.installText} />
          <button type="button" className="btn-sm-primary" onClick={() => navigate(href)}>
            {t.nav.open}
          </button>
        </div>
      </div>
    </article>
  );
}
