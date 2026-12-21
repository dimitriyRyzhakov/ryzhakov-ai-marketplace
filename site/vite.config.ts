import { execFileSync } from 'node:child_process';
import { resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import react from '@vitejs/plugin-react';
import type { Plugin } from 'vite';
import { defineConfig } from 'vitest/config';

const siteDir = fileURLToPath(new URL('.', import.meta.url));
const repoRoot = resolve(siteDir, '..');
const catalogScript = resolve(repoRoot, 'scripts', 'build-catalog.mjs');
const catalogOut = resolve(siteDir, 'public', 'data', 'catalog.json');
// Marketplace to index. Defaults to this repo; MARKETPLACE_ROOT points the
// site at another checkout (e.g. a sample marketplace while developing the UI).
const marketplaceRoot = resolve(process.env.MARKETPLACE_ROOT || repoRoot);

// Builds public/data/catalog.json from the marketplace before dev/build, and in
// dev rebuilds it (then reloads the page) whenever plugins/ or the marketplace
// manifest changes.
function marketplaceCatalog(): Plugin {
  let isServe = false;
  const run = () => {
    execFileSync(process.execPath, [catalogScript, '--root', marketplaceRoot, '--out', catalogOut], {
      cwd: repoRoot,
      stdio: 'inherit',
    });
  };
  const watched = [resolve(marketplaceRoot, 'plugins'), resolve(marketplaceRoot, '.claude-plugin')];
  const isWatched = (file: string) => watched.some((dir) => file === dir || file.startsWith(dir + sep));

  return {
    name: 'marketplace-catalog',
    configResolved(config) {
      isServe = config.command === 'serve';
    },
    buildStart() {
      try {
        run();
      } catch (err) {
        // A broken plugin must fail the production build, but not kill the dev server.
        if (!isServe) throw err;
        console.error('[catalog] build failed; fix the plugin and save again');
      }
    },
    configureServer(server) {
      server.watcher.add(watched);
      const onChange = (file: string) => {
        if (!isWatched(file)) return;
        try {
          run();
          server.ws.send({ type: 'full-reload' });
        } catch {
          server.config.logger.error('[catalog] rebuild failed; fix the plugin and save again');
        }
      };
      server.watcher.on('add', onChange);
      server.watcher.on('change', onChange);
      server.watcher.on('unlink', onChange);
    },
  };
}

export default defineConfig({
  // Relative base: works at https://<user>.github.io/<repo>/ and on a custom domain.
  base: './',
  // Tests build their own fixture catalogs; don't touch public/data under Vitest.
  plugins: process.env.VITEST ? [react()] : [react(), marketplaceCatalog()],
  server: {
    port: 5173,
    strictPort: true,
  },
  test: {
    environment: 'node',
    include: ['tests/**/*.test.ts'],
  },
});
