import { InstallRow, KindTag } from '../components/ui';
import { t } from '../i18n';
import { useCatalog } from '../lib/catalog';
import { pluginHash } from '../lib/router';
import { NotFound } from './NotFound';

export function ArtifactPage({ id }: { id: string }) {
  const { catalog, plugins } = useCatalog();
  const entry = catalog.entries.find((e) => e.id === id);
  if (!entry) return <NotFound title={t.notFound.artifact} />;
  const parent = plugins[entry.plugin];
  const body = entry.body.length ? entry.body : [entry.description].filter(Boolean);

  return (
    <div className="wrap-narrow">
      <div className="crumbs">
        <a href="#/">{t.nav.catalog}</a>
        <span className="sep">/</span>
        {parent ? <a href={pluginHash(parent.name)}>{parent.displayName}</a> : entry.plugin}
        <span className="sep">/</span>
        <span className="faint">{entry.displayName}</span>
      </div>

      <div className="artifact-title">
        <KindTag kind={entry.kind} />
        <h1>{entry.displayName}</h1>
        {entry.invocation && <span className="inv-pill">{entry.invocation}</span>}
      </div>
      <p className="detail-desc">{entry.description}</p>

      {entry.tools.length > 0 && (
        <div style={{ marginTop: 16 }}>
          <div className="label-caps">{t.artifact.tools}</div>
          <div className="tool-row">
            {entry.tools.map((tool) => (
              <span key={tool}>{tool}</span>
            ))}
          </div>
        </div>
      )}

      <InstallRow cmd={entry.installText} />

      <section className="block">
        <h2>{t.artifact.documentation}</h2>
        <div className="panel">
          {body.map((p, i) => (
            <p key={i}>{p}</p>
          ))}
        </div>
        <p style={{ marginTop: 12 }}>
          <a href={entry.githubUrl} target="_blank" rel="noopener">
            {t.artifact.viewSource}
          </a>
        </p>
      </section>
    </div>
  );
}
