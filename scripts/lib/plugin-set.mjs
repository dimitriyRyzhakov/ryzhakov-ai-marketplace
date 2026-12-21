// Lays a complete sdd-engineering plugin set (the plugin and its six
// dependencies) out in one folder, from the working copy or from the copies
// installed from a marketplace. Used by eval.mjs and cost-experiment.mjs.

import { spawnSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

export const root = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..');
const OWN = ['sdd-engineering', 'engineering-paved-path', 'research-tools', 'architecture-review'];
const UPSTREAM = ['fastify-best-practices', 'typescript-expert', 'zod'];


function listInstalled() {
  // PLUGIN_CONFIG_DIR reads the installed plugins of another Claude Code
  // configuration, such as a clean one used for a rehearsal.
  const env = { ...process.env };
  if (env.PLUGIN_CONFIG_DIR) env.CLAUDE_CONFIG_DIR = env.PLUGIN_CONFIG_DIR;
  const listed = spawnSync('claude', ['plugin', 'list', '--json'], { encoding: 'utf8', env });
  if (listed.status !== 0) throw new Error(`claude plugin list failed: ${listed.stderr}`);
  return JSON.parse(listed.stdout);
}

/** Copies the set into `work` and returns the plugin folders. `source`: "repo" or a marketplace name. */
export function layOutPlugins(source, work) {
  const installed = listInstalled();
  const installedPath = (name) => {
    const hit = installed.find(
      (p) => (source === 'repo' ? p.id.startsWith(`${name}@ryzhakov-ai-marketplace`) : p.id === `${name}@${source}`) && existsSync(p.installPath),
    );
    if (!hit) throw new Error(`${name} is not installed${source === 'repo' ? '' : ` from ${source}`}`);
    return hit.installPath;
  };

  return [...OWN, ...UPSTREAM].map((name) => {
    const own = OWN.includes(name);
    const to = join(work, name);
    cpSync(own && source === 'repo' ? join(root, 'plugins', name) : installedPath(name), to, { recursive: true });
    const manifest = join(to, '.claude-plugin', 'plugin.json');
    // Upstream plugins are bare skill folders: marketplace.json describes them, not a manifest.
    if (!existsSync(manifest)) {
      mkdirSync(dirname(manifest), { recursive: true });
      writeFileSync(manifest, JSON.stringify({ name, version: '0.0.0', skills: ['./'] }));
    }
    if (own) console.log(`${name} ${JSON.parse(readFileSync(manifest, 'utf8')).version} (${source})`);
    return to;
  });
}
