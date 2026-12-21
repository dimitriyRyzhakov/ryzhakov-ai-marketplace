import { BackLink, Notice } from '../components/ui';
import { t } from '../i18n';

export function NotFound({ title = t.notFound.page }: { title?: string }) {
  return (
    <div className="wrap-sm">
      <BackLink label={t.nav.home} />
      <Notice emoji="🧭" title={title} text={t.notFound.text}>
        <a className="btn" href="#/">
          {t.notFound.home}
        </a>
      </Notice>
    </div>
  );
}
