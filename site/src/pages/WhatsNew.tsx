import { BackLink } from '../components/ui';
import { t } from '../i18n';
import { useCatalog } from '../lib/catalog';
import { releaseFeed } from '../lib/feed';
import { pluginHash } from '../lib/router';

export function WhatsNew() {
  const { plugins } = useCatalog();
  const rows = releaseFeed(plugins);

  return (
    <div className="wrap-sm">
      <BackLink label={t.nav.home} />
      <div className="page-head">
        <h1>{t.whatsNew.title}</h1>
        <span className="rss-link">{t.whatsNew.releaseCount(rows.length)}</span>
      </div>
      {rows.length ? (
        <div className="feed">
          {rows.map((r) => (
            <a key={`${r.plugin.name}@${r.version}`} className="feed-item" href={pluginHash(r.plugin.name)}>
              <div className="feed-when">
                <div className="v">v{r.version}</div>
                <div className="d">{r.date}</div>
              </div>
              <div className="feed-body">
                <div className="t">{r.plugin.displayName}</div>
                <div className="s">{r.summary}</div>
              </div>
            </a>
          ))}
        </div>
      ) : (
        <p className="muted">{t.whatsNew.empty}</p>
      )}
    </div>
  );
}
