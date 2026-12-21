# Catalog site

Search UI for this marketplace, published to GitHub Pages. React + TypeScript, built with Vite. It is separate from the marketplace itself: nothing here is installed with a plugin.

## Develop

Needs Node 20+.

```bash
cd site
npm install
npm run dev
```

Opens on http://localhost:5173. Before starting, the dev server builds `public/data/catalog.json` from `../plugins` and `../.claude-plugin/marketplace.json`. It rebuilds the catalog and reloads the page whenever you change a plugin.

To work on the UI with data from another marketplace checkout (for example a sample one):

```bash
MARKETPLACE_ROOT=/path/to/other/marketplace npm run dev
```

## Scripts

| Command | What it does |
| :- | :- |
| `npm run dev` | Dev server with hot reload and catalog rebuilds |
| `npm run build` | Typecheck, build the catalog, bundle to `dist/` |
| `npm run preview` | Serve `dist/` locally to check the production build |
| `npm test` | Unit tests (search) and catalog-builder tests |
| `npm run typecheck` | TypeScript only |
| `npm run catalog` | Build `public/data/catalog.json` without starting Vite |

## Layout

- `src/`: the app. `lib/search.ts` is the search engine, `lib/router.ts` a small hash router (GitHub Pages has no SPA fallback, so routes live in `#/…`).
- `public/design/`: the original design prototype, copied unchanged. Served at `design/Catalog.dc.html`.
- `public/data/`: generated, not committed.
- `../scripts/build-catalog.mjs`: reads the marketplace and writes the catalog JSON.

## Translations

All UI text lives in `src/i18n/en.ts`; components read it through `t` from `src/i18n`. `tests/i18n.test.ts` fails if a component hardcodes text in JSX or in `placeholder`/`title`/`aria-label`/`alt`/`label`. To add a language, copy `en.ts` with the same shape and select it in `src/i18n/index.ts`.

## CI and deploy

`.github/workflows/site.yml` ("Catalog site") is separate from the marketplace checks in `validate.yml`:

- **Build & test** runs on every PR and push that touches `site/`, `plugins/`, `.claude-plugin/` or the catalog script: typecheck, unit tests, catalog build, bundle. The run summary shows plugin and artifact counts.
- **Deploy to GitHub Pages** runs only on pushes to `main`, after Build & test passes.

In the repository settings, set Pages → Source to "GitHub Actions".
