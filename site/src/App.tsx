import { useCallback, useEffect, useState } from 'react';
import { CommandPalette } from './components/CommandPalette';
import { Header } from './components/Header';
import { t } from './i18n';
import { CatalogProvider, useCatalogLoader, useFeedbackUrl } from './lib/catalog';
import { ClipboardProvider } from './lib/clipboard';
import { useRoute, type Route } from './lib/router';
import { ArtifactPage } from './pages/ArtifactPage';
import { GettingStarted } from './pages/GettingStarted';
import { Home } from './pages/Home';
import { NotFound } from './pages/NotFound';
import { PluginPage } from './pages/PluginPage';
import { Search } from './pages/Search';
import { WhatsNew } from './pages/WhatsNew';

type Theme = 'dark' | 'light';

function useTheme(): [Theme, () => void] {
  const [theme, setTheme] = useState<Theme>(() => {
    try {
      return localStorage.getItem('catalog-theme') === 'light' ? 'light' : 'dark';
    } catch {
      return 'dark';
    }
  });
  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    try {
      localStorage.setItem('catalog-theme', theme);
    } catch {
      /* private mode: theme just won't persist */
    }
  }, [theme]);
  return [theme, useCallback(() => setTheme((t) => (t === 'dark' ? 'light' : 'dark')), [])];
}

function Page({ route }: { route: Route }) {
  const [head, ...rest] = route.segments;
  switch (head) {
    case undefined:
      return <Home />;
    case 'search':
      return <Search route={route} />;
    case 'plugin':
      return <PluginPage name={rest[0] ?? ''} />;
    case 'artifact':
      return <ArtifactPage id={rest.join('/')} />;
    case 'whats-new':
      return <WhatsNew />;
    case 'getting-started':
      return <GettingStarted />;
    default:
      return <NotFound />;
  }
}

function Footer() {
  const feedbackUrl = useFeedbackUrl();
  return (
    <footer className="wrap-sm" style={{ paddingTop: 0, textAlign: 'center' }}>
      <p className="faint" style={{ fontSize: 12 }}>
        {t.footer.missing}{' '}
        <a href={feedbackUrl} target="_blank" rel="noopener">
          {t.footer.suggest}
        </a>{' '}
        · <a href={`${import.meta.env.BASE_URL}design/Catalog.dc.html`}>{t.footer.designPreview}</a>
      </p>
    </footer>
  );
}

export function App() {
  const loaded = useCatalogLoader();
  const route = useRoute();
  const [theme, toggleTheme] = useTheme();
  const [paletteOpen, setPaletteOpen] = useState(false);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setPaletteOpen((open) => !open);
      } else if (e.key === 'Escape') {
        setPaletteOpen(false);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  // New page: start at the top.
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [route.path]);

  const marketplaceName = loaded.status === 'ready' ? loaded.data.catalog.marketplace.name : '';
  useEffect(() => {
    document.title = marketplaceName ? `${t.meta.title} · ${marketplaceName}` : t.meta.title;
  }, [marketplaceName]);

  if (loaded.status === 'loading') return <div className="wrap-sm muted">{t.app.loading}</div>;
  if (loaded.status === 'error') {
    return (
      <div className="wrap-sm">
        <section className="notice">
          <div className="emoji">⚠️</div>
          <h2>{t.app.loadErrorTitle}</h2>
          <p>{loaded.message}</p>
        </section>
      </div>
    );
  }

  return (
    <CatalogProvider value={loaded.data}>
      <ClipboardProvider>
        <div className="app">
          <Header route={route} theme={theme} onToggleTheme={toggleTheme} onOpenPalette={() => setPaletteOpen(true)} />
          <main className="view">
            <Page route={route} />
            <Footer />
          </main>
          {paletteOpen && <CommandPalette onClose={() => setPaletteOpen(false)} />}
        </div>
      </ClipboardProvider>
    </CatalogProvider>
  );
}
