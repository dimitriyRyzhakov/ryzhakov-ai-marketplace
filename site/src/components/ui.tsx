import { useEffect, useRef, useState, type ReactNode } from 'react';
import { t } from '../i18n';
import { useCopy } from '../lib/clipboard';
import type { Kind, Plugin } from '../types';

export function KindTag({ kind }: { kind: Kind }) {
  return <span className={`kind-tag kind-${kind}`}>{t.kinds.singular[kind]}</span>;
}

export function KindDot({ kind }: { kind: Kind }) {
  return <span className={`dot kind-${kind}`} />;
}

export function ValidatedBadge({ plugin }: { plugin: Plugin }) {
  return plugin.validated ? (
    <span className="validated" title={t.badge.validatedTitle}>
      {t.badge.validated}
    </span>
  ) : (
    <span className="validated off">{t.badge.notValidated}</span>
  );
}

/** Copy button whose label flips to the "copied" text for two seconds. */
export function CopyButton({
  text,
  label = t.copy.install,
  className = 'btn-sm',
}: {
  text: string;
  label?: string;
  className?: string;
}) {
  const copy = useCopy();
  const [copied, setCopied] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);

  return (
    <button
      type="button"
      className={className}
      // Green "copied" text only on neutral buttons; on the accent button it would be unreadable.
      style={copied && className !== 'btn' ? { color: 'var(--kind-skill)' } : undefined}
      onClick={async (e) => {
        e.stopPropagation();
        await copy(text);
        setCopied(true);
        clearTimeout(timer.current);
        timer.current = setTimeout(() => setCopied(false), 2000);
      }}
    >
      {copied ? t.copy.done : label}
    </button>
  );
}

export function CodeBox({ cmd, children }: { cmd: string; children?: ReactNode }) {
  return (
    <div className="codebox">
      <span className="prompt">$</span>
      <span className="cmd" title={cmd}>
        {cmd}
      </span>
      {children}
    </div>
  );
}

export function InstallRow({ cmd, children }: { cmd: string; children?: ReactNode }) {
  return (
    <div className="install-row">
      <CodeBox cmd={cmd} />
      <CopyButton text={cmd} className="btn" />
      {children}
    </div>
  );
}

export function BackLink({ href = '#/', label = t.nav.back }: { href?: string; label?: string }) {
  return (
    <a className="back" href={href}>
      {label}
    </a>
  );
}

export function Notice({
  emoji,
  title,
  text,
  children,
}: {
  emoji: string;
  title: string;
  text: string;
  children?: ReactNode;
}) {
  return (
    <section className="notice">
      <div className="emoji">{emoji}</div>
      <h2>{title}</h2>
      <p>{text}</p>
      {children && <div className="row">{children}</div>}
    </section>
  );
}
