import { BackLink, InstallRow, KindDot, ValidatedBadge } from '../components/ui';
import { t } from '../i18n';
import { useCatalog } from '../lib/catalog';
import { artifactHash, pluginHash } from '../lib/router';
import { NotFound } from './NotFound';

const SECTIONS = ['skill', 'agent', 'command', 'hook', 'mcp'] as const;

export function PluginPage({ name }: { name: string }) {
  const { plugins, catalog } = useCatalog();
  const plugin = plugins[name];
  if (!plugin) return <NotFound title={t.notFound.plugin} />;

  const artifacts = catalog.entries.filter((e) => e.plugin === plugin.name);

  return (
    <div className="wrap-md">
      <BackLink />
      <div className="detail-head">
        <div className="detail-icon">◆</div>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div className="detail-title">
            <h1>{plugin.displayName}</h1>
            <span className="pill kind-plugin">v{plugin.version}</span>
            <ValidatedBadge plugin={plugin} />
          </div>
          <p className="detail-desc">{plugin.description}</p>
          <div className="detail-meta">
            {plugin.author}
            {plugin.updated && t.plugin.updated(plugin.updated)}
          </div>
        </div>
      </div>

      <InstallRow cmd={plugin.installText}>
        <a className="btn-ghost" href={plugin.githubUrl} target="_blank" rel="noopener">
          {t.plugin.viewOnGithub}
        </a>
      </InstallRow>

      {artifacts.length > 0 && (
        <section className="block">
          <h2>{t.plugin.contents}</h2>
          {SECTIONS.map((kind) => {
            const group = artifacts.filter((e) => e.kind === kind);
            if (!group.length) return null;
            return (
              <div className="group" key={kind}>
                <div className="group-head">
                  <KindDot kind={kind} />
                  <span className="label">{t.kinds.plural[kind]}</span>
                  <span className="count">{group.length}</span>
                </div>
                <div className="item-grid">
                  {group.map((e) => (
                    <a key={e.id} className="item" href={artifactHash(e.id)}>
                      <div className="item-top">
                        <span className="name">{e.displayName}</span>
                        {e.invocation && <span className="inv">{e.invocation}</span>}
                      </div>
                      <div className="desc">{e.description}</div>
                    </a>
                  ))}
                </div>
              </div>
            );
          })}
        </section>
      )}

      {plugin.deps.length > 0 && (
        <section className="block">
          <h2>{t.plugin.dependencies}</h2>
          <p className="detail-desc">{t.plugin.dependencyNote}</p>
          <div className="item-grid">
            {plugin.deps.map((dep) => {
              const target = plugins[dep.name];
              const body = (
                <>
                  <div className="item-top">
                    <span className="name">{target?.displayName ?? dep.name}</span>
                    <span className="inv">{dep.range || t.plugin.anyVersion}</span>
                  </div>
                  <div className="desc">{target?.description ?? t.plugin.upstream}</div>
                </>
              );
              // Upstream plugins live in their authors' repositories and have no page here.
              return target ? (
                <a key={dep.name} className="item" href={pluginHash(dep.name)}>
                  {body}
                </a>
              ) : (
                <div key={dep.name} className="item">
                  {body}
                </div>
              );
            })}
          </div>
        </section>
      )}

      {plugin.readme.length > 0 && (
        <section className="block">
          <h2>{t.plugin.readme}</h2>
          <div className="panel">
            {plugin.readme.map((p, i) => (
              <p key={i}>{p}</p>
            ))}
          </div>
        </section>
      )}

      {plugin.changelog.length > 0 && (
        <section className="block">
          <h2>{t.plugin.changelog}</h2>
          <div className="changelog">
            {plugin.changelog.map((c) => (
              <div className="changelog-item" key={c.version}>
                <div className="head">
                  <span className="v">v{c.version}</span>
                  <span className="d">{c.date}</span>
                </div>
                <div className="s">{c.summary}</div>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
