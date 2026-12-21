import { BackLink, CodeBox, CopyButton } from '../components/ui';
import { t } from '../i18n';
import { useCatalog, useFeedbackUrl } from '../lib/catalog';

export function GettingStarted() {
  const { catalog } = useCatalog();
  const feedbackUrl = useFeedbackUrl();
  const firstPlugin = catalog.plugins[0]?.name ?? t.gettingStarted.pluginPlaceholder;
  const s = t.gettingStarted.steps;
  const steps = [
    { ...s.add, cmd: catalog.marketplace.install },
    { ...s.install, cmd: `/plugin install ${firstPlugin}@${catalog.marketplace.name}` },
    { ...s.update, cmd: '/plugin marketplace update' },
  ];

  return (
    <div className="wrap-sm">
      <BackLink label={t.nav.home} />
      <h1 style={{ fontSize: 28, fontWeight: 700, letterSpacing: '-.02em', marginBottom: 8 }}>
        {t.gettingStarted.title}
      </h1>
      <p className="muted" style={{ marginBottom: 32, maxWidth: 560 }}>
        {t.gettingStarted.lead}
      </p>
      <div className="steps">
        {steps.map((step, i) => (
          <div className="step" key={step.title}>
            <div className="step-n">{i + 1}</div>
            <div className="step-body">
              <h3>{step.title}</h3>
              <p>{step.desc}</p>
              <CodeBox cmd={step.cmd}>
                <CopyButton text={step.cmd} label={t.copy.short} className="copy" />
              </CodeBox>
            </div>
          </div>
        ))}
      </div>
      <div className="note">
        <strong>{t.gettingStarted.noteTitle}</strong> {t.gettingStarted.noteText}
      </div>
      <p style={{ marginTop: 24 }}>
        <a href={feedbackUrl} target="_blank" rel="noopener">
          {t.footer.suggest}
        </a>
      </p>
    </div>
  );
}
