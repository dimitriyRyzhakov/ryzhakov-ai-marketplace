import { useEffect, useRef, useState } from 'react';
import { t } from '../i18n';
import { useCatalog } from '../lib/catalog';
import { buildHash, navigate, type Route } from '../lib/router';

export function Header({
  route,
  theme,
  onToggleTheme,
  onOpenPalette,
}: {
  route: Route;
  theme: 'dark' | 'light';
  onToggleTheme: () => void;
  onOpenPalette: () => void;
}) {
  const { catalog } = useCatalog();
  const input = useRef<HTMLInputElement>(null);
  const [text, setText] = useState('');

  // Follow the URL (back/forward, links) unless the user is typing here.
  useEffect(() => {
    if (document.activeElement === input.current) return;
    setText(route.path.startsWith('/search') ? (route.params.get('q') ?? '') : '');
  }, [route]);

  const onChange = (value: string) => {
    setText(value);
    const q = value.trim();
    const keep = route.path.startsWith('/search') ? Object.fromEntries(route.params) : {};
    navigate(q ? buildHash('/search', { ...keep, q }) : '#/', { replace: true });
  };

  return (
    <header className="topbar">
      <a className="brand" href="#/">
        <span className="brand-mark">◆</span>
        <span className="brand-name">{t.header.brand}</span>
        <span className="brand-tag">{catalog.marketplace.name}</span>
      </a>
      <div className="topbar-search">
        <span className="search-icon">⌕</span>
        <input
          ref={input}
          type="search"
          value={text}
          placeholder={t.header.searchPlaceholder}
          autoComplete="off"
          aria-label={t.header.searchLabel}
          onChange={(e) => onChange(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') navigate(text.trim() ? buildHash('/search', { q: text.trim() }) : '#/');
          }}
        />
      </div>
      <button className="btn-icon kbd" type="button" title={t.header.paletteTitle} onClick={onOpenPalette}>
        {t.header.paletteButton}
      </button>
      <button
        className="btn-icon"
        type="button"
        aria-label={t.header.themeToggle}
        title={t.header.themeToggle}
        onClick={onToggleTheme}
      >
        {theme === 'dark' ? '☾' : '☀'}
      </button>
      <a className="topbar-link" href={catalog.marketplace.url} target="_blank" rel="noopener">
        {t.header.github}
      </a>
    </header>
  );
}
