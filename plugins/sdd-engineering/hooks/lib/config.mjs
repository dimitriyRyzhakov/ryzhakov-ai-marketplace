// Project settings for the guards, read from <project>/.claude/sdd-guards.json (optional).
// Every field has a default, so the guards work without the file. The implementer guard blocks
// edits under .claude/, so an agent cannot loosen its own guard by editing this file.
//
// {
//   "specDirs": ["specs", "*/specs"],          // where spec-creator may write ("*" = one folder level)
//   "checkScripts": ["typecheck", "test", "lint"], // package.json scripts read-only agents may run
//   "protectedPaths": ["src/vendor/ui"],        // extra paths the implementer must not edit
//   "immutableTrackedPaths": ["db/migrations"], // tracked files here are never edited (new files are fine)
//   "blockedScripts": ["lint:arch:baseline"],   // scripts no agent may run (e.g. baseline rewrites)
//   "secretPaths": ["~/.myapp"]                 // extra secret files / folders no agent may read
// }
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

export const ROOT = process.env.CLAUDE_PROJECT_DIR || process.cwd();

const DEFAULTS = {
  specDirs: ['specs', '*/specs'],
  checkScripts: ['typecheck', 'test', 'lint'],
  protectedPaths: [],
  immutableTrackedPaths: [],
  blockedScripts: [],
  secretPaths: [],
};

const strings = (v) => (Array.isArray(v) ? v.filter((x) => typeof x === 'string' && x.trim() !== '') : null);

let cached;

/** Merged settings. A broken file falls back to the defaults (the defaults are the strict side). */
export function loadConfig(root = ROOT) {
  if (cached && cached.root === root) return cached.value;
  let file = {};
  try {
    file = JSON.parse(readFileSync(join(root, '.claude', 'sdd-guards.json'), 'utf8')) || {};
  } catch {
    file = {};
  }
  const value = {};
  for (const [k, def] of Object.entries(DEFAULTS)) value[k] = strings(file[k]) ?? def;
  // The spec dirs and check scripts may be replaced; the rest only adds to the built-in rules.
  value.specDirs = value.specDirs.map((d) => d.replace(/^\.\/|\/+$/g, ''));
  value.protectedPaths = value.protectedPaths.map((d) => d.replace(/^\.\/|\/+$/g, ''));
  value.immutableTrackedPaths = value.immutableTrackedPaths.map((d) => d.replace(/^\.\/|\/+$/g, ''));
  cached = { root, value };
  return value;
}

/** Test helper: forget the cached settings. */
export function resetConfig() {
  cached = undefined;
}
