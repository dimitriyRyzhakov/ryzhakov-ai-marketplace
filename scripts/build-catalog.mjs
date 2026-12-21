#!/usr/bin/env node
// Builds the static search catalog used by the GitHub Pages site.
//
// Usage:
//   node scripts/build-catalog.mjs [--root <repo>] [--out <file>]
//
// The site's Vite config runs this automatically before `npm run dev` and
// `npm run build` (see site/vite.config.ts).
//
// Reads the marketplace manifest, every plugin under plugins/, and writes one
// JSON file (default: site/public/data/catalog.json). No dependencies; Node 20+.

import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, readdirSync, statSync, mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join, basename, resolve, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const REPO = process.env.MARKETPLACE_REPO || 'dimitriyRyzhakov/ryzhakov-ai-marketplace';
const REPO_URL = `https://github.com/${REPO}`;

const args = process.argv.slice(2);
const argValue = (flag) => {
  const i = args.indexOf(flag);
  return i >= 0 ? args[i + 1] : undefined;
};
const scriptDir = dirname(fileURLToPath(import.meta.url));
const root = resolve(argValue('--root') || join(scriptDir, '..'));
const outFile = resolve(argValue('--out') || join(root, 'site', 'public', 'data', 'catalog.json'));

const readText = (p) => readFileSync(p, 'utf8');
const readJson = (p) => JSON.parse(readText(p));
const isDir = (p) => existsSync(p) && statSync(p).isDirectory();
const listDir = (p) => (isDir(p) ? readdirSync(p).sort() : []);

function warn(msg) {
  console.warn(`warning: ${msg}`);
}

// Minimal frontmatter parser: `key: value`, quoted values, `>`/`|` block
// scalars, and `[a, b]` or `a, b` lists. Enough for SKILL.md and agent files.
function parseFrontmatter(text) {
  const empty = { data: {}, body: text };
  if (!text.startsWith('---')) return empty;
  const end = text.indexOf('\n---', 3);
  if (end === -1) return empty;
  const raw = text.slice(3, end).replace(/^\r?\n/, '').split(/\r?\n/);
  const data = {};
  for (let i = 0; i < raw.length; i++) {
    const m = raw[i].match(/^([A-Za-z_][\w-]*):\s*(.*)$/);
    if (!m) continue;
    const key = m[1];
    let value = m[2].trim();
    if (value === '>' || value === '|' || value === '>-' || value === '|-') {
      const parts = [];
      while (i + 1 < raw.length && /^\s+/.test(raw[i + 1])) {
        parts.push(raw[++i].trim());
      }
      value = (value.startsWith('>') ? parts.join(' ') : parts.join('\n')).trim();
    } else {
      value = value.replace(/^(["'])(.*)\1$/, '$2');
    }
    data[key] = value;
  }
  const body = text.slice(end + 4).replace(/^\r?\n/, '');
  return { data, body };
}

function toList(value) {
  if (!value) return [];
  if (Array.isArray(value)) return value.map(String);
  return String(value)
    .replace(/^\[|\]$/g, '')
    .split(',')
    .map((s) => s.trim().replace(/^["']|["']$/g, ''))
    .filter(Boolean);
}

function humanize(name) {
  return name
    .split(/[-_]/)
    .filter(Boolean)
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(' ');
}

// Markdown body -> up to `max` plain paragraphs (headings and code skipped).
function paragraphs(md, max = 8) {
  const out = [];
  let inCode = false;
  let buf = [];
  const flush = () => {
    const text = buf.join(' ').replace(/\s+/g, ' ').trim();
    if (text) out.push(text.length > 600 ? text.slice(0, 597) + '…' : text);
    buf = [];
  };
  for (const line of md.split(/\r?\n/)) {
    if (line.trim().startsWith('```')) {
      inCode = !inCode;
      flush();
      continue;
    }
    if (inCode) continue;
    if (/^#{1,6}\s/.test(line)) {
      flush();
      continue;
    }
    if (!line.trim()) {
      flush();
      continue;
    }
    buf.push(line.trim());
  }
  flush();
  return out.slice(0, max);
}

function gitLastDate(path) {
  try {
    const out = execFileSync('git', ['log', '-1', '--format=%cs', '--', path], {
      cwd: root,
      stdio: ['ignore', 'pipe', 'ignore'],
    }).toString().trim();
    return out || '';
  } catch {
    return '';
  }
}

// CHANGELOG entries: "## [1.2.0] - 2026-06-15" or "## 1.2.0 (2026-06-15)".
function parseChangelog(md) {
  const entries = [];
  const sections = md.split(/^##\s+/m).slice(1);
  for (const section of sections) {
    const [head, ...rest] = section.split(/\r?\n/);
    const m = head.match(/\[?v?(\d+\.\d+\.\d+[\w.-]*)\]?(?:\s*[-–(]\s*(\d{4}-\d{2}-\d{2}))?/);
    if (!m) continue;
    const summary = paragraphs(rest.join('\n'), 1)[0] || '';
    const bullet = rest.map((l) => l.trim()).find((l) => /^[-*]\s+/.test(l));
    entries.push({
      version: m[1],
      date: m[2] || '',
      summary: (bullet ? bullet.replace(/^[-*]\s+/, '') : summary).slice(0, 240),
    });
  }
  return entries;
}

// plugin.json dependencies: "name" or { name, version } -> { name, range }.
function toDeps(value) {
  return (Array.isArray(value) ? value : []).map((d) =>
    typeof d === 'string' ? { name: d, range: '' } : { name: d.name, range: d.version || '' },
  );
}

function authorName(manifest) {
  const a = manifest.author;
  if (!a) return '';
  return typeof a === 'string' ? a : a.name || '';
}

function buildPlugin(dirName) {
  const pluginDir = join(root, 'plugins', dirName);
  const manifestPath = join(pluginDir, '.claude-plugin', 'plugin.json');
  if (!existsSync(manifestPath)) {
    throw new Error(`plugins/${dirName}: missing .claude-plugin/plugin.json`);
  }
  const manifest = readJson(manifestPath);
  const name = manifest.name;
  if (name !== dirName) {
    throw new Error(`plugins/${dirName}: plugin.json name "${name}" must match the folder name`);
  }
  if (!manifest.version) throw new Error(`plugins/${dirName}: plugin.json has no version`);

  const readmePath = join(pluginDir, 'README.md');
  const readme = existsSync(readmePath) ? paragraphs(readText(readmePath), 6) : [];
  const changelogPath = join(pluginDir, 'CHANGELOG.md');
  const changelog = existsSync(changelogPath) ? parseChangelog(readText(changelogPath)) : [];
  const keywords = toList(manifest.keywords);
  const pluginRel = relative(root, pluginDir);
  const updated = gitLastDate(pluginRel) || changelog[0]?.date || '';

  const plugin = {
    name,
    displayName: humanize(name),
    version: manifest.version,
    description: manifest.description || '',
    author: authorName(manifest),
    keywords,
    updated,
    githubUrl: `${REPO_URL}/tree/main/${pluginRel}`,
    installText: `/plugin install ${name}@${marketplaceName}`,
    readme,
    changelog,
    deps: toDeps(manifest.dependencies),
    validated: false,
  };

  const entries = [];
  const base = (kind, entryName, description, extra = {}) => ({
    id: `${kind}:${name}/${entryName}`,
    kind,
    name: entryName,
    displayName: humanize(entryName),
    description,
    plugin: name,
    keywords,
    author: plugin.author,
    version: plugin.version,
    updated,
    installText: plugin.installText,
    githubUrl: `${REPO_URL}/tree/main/${pluginRel}`,
    invocation: '',
    tools: [],
    body: [],
    ...extra,
  });

  // skills/<name>/SKILL.md
  for (const skillDir of listDir(join(pluginDir, 'skills'))) {
    const file = join(pluginDir, 'skills', skillDir, 'SKILL.md');
    if (!existsSync(file)) {
      warn(`plugins/${name}/skills/${skillDir}: no SKILL.md`);
      continue;
    }
    const { data, body } = parseFrontmatter(readText(file));
    const skillName = data.name || skillDir;
    if (!data.description) {
      throw new Error(`plugins/${name}/skills/${skillDir}/SKILL.md: frontmatter needs a description`);
    }
    entries.push(base('skill', skillName, data.description, {
      invocation: `/${name}:${skillName}`,
      tools: toList(data['allowed-tools']),
      githubUrl: `${REPO_URL}/tree/main/${pluginRel}/skills/${skillDir}`,
      body: paragraphs(body),
    }));
  }

  // agents/*.md
  for (const file of listDir(join(pluginDir, 'agents')).filter((f) => f.endsWith('.md'))) {
    const { data, body } = parseFrontmatter(readText(join(pluginDir, 'agents', file)));
    const agentName = data.name || basename(file, '.md');
    entries.push(base('agent', agentName, data.description || '', {
      invocation: `@${name}:${agentName}`,
      tools: toList(data.tools),
      githubUrl: `${REPO_URL}/tree/main/${pluginRel}/agents/${file}`,
      body: paragraphs(body),
    }));
  }

  // commands/*.md
  for (const file of listDir(join(pluginDir, 'commands')).filter((f) => f.endsWith('.md'))) {
    const { data, body } = parseFrontmatter(readText(join(pluginDir, 'commands', file)));
    const cmdName = basename(file, '.md');
    entries.push(base('command', cmdName, data.description || '', {
      invocation: `/${name}:${cmdName}`,
      tools: toList(data['allowed-tools']),
      githubUrl: `${REPO_URL}/tree/main/${pluginRel}/commands/${file}`,
      body: paragraphs(body),
    }));
  }

  // hooks/hooks.json -> one entry per event
  const hooksPath = join(pluginDir, 'hooks', 'hooks.json');
  if (existsSync(hooksPath)) {
    const events = readJson(hooksPath).hooks || {};
    for (const [event, groups] of Object.entries(events)) {
      const matchers = (Array.isArray(groups) ? groups : [])
        .map((g) => g.matcher)
        .filter(Boolean);
      entries.push(base('hook', event, `Runs on the ${event} event.`, {
        githubUrl: `${REPO_URL}/tree/main/${pluginRel}/hooks/hooks.json`,
        body: matchers.length ? [`Matchers: ${matchers.join(', ')}`] : [],
      }));
    }
  }

  // .mcp.json -> one entry per server
  const mcpPath = join(pluginDir, '.mcp.json');
  if (existsSync(mcpPath)) {
    const servers = readJson(mcpPath).mcpServers || {};
    for (const server of Object.keys(servers)) {
      entries.push(base('mcp', server, `MCP server "${server}" bundled with ${plugin.displayName}.`, {
        githubUrl: `${REPO_URL}/tree/main/${pluginRel}/.mcp.json`,
      }));
    }
  }

  return { plugin, entries };
}

// ---- run ----
const marketplacePath = join(root, '.claude-plugin', 'marketplace.json');
if (!existsSync(marketplacePath)) throw new Error('missing .claude-plugin/marketplace.json');
const marketplace = readJson(marketplacePath);
const marketplaceName = marketplace.name || 'marketplace';

const pluginsRoot = join(root, 'plugins');
const pluginDirs = listDir(pluginsRoot).filter((d) => isDir(join(pluginsRoot, d)));
const listed = new Set((marketplace.plugins || []).map((p) => p.name));

// Only plugins listed in marketplace.json are published. Check the listing
// before reading a folder, so a work-in-progress folder (no manifest yet) that
// is not listed cannot break the build.
for (const name of listed) {
  if (!pluginDirs.includes(name)) {
    warn(`marketplace.json lists "${name}" but plugins/${name} does not exist; not indexed`);
  }
}

const plugins = [];
const entries = [];
for (const dir of pluginDirs) {
  if (!listed.has(dir)) {
    warn(`plugins/${dir} is not listed in marketplace.json; skipped`);
    continue;
  }
  const built = buildPlugin(dir);
  // Reaching this point means the plugin passed this script's checks (manifest
  // present, name matches folder, version set, every SKILL.md has a description).
  // `claude plugin validate --strict` runs separately in validate.yml.
  built.plugin.validated = true;
  plugins.push(built.plugin);
  entries.push(...built.entries);
}

const catalog = {
  generatedAt: new Date().toISOString(),
  marketplace: { name: marketplaceName, repo: REPO, url: REPO_URL, install: `/plugin marketplace add ${REPO}` },
  plugins,
  entries,
};

mkdirSync(dirname(outFile), { recursive: true });
writeFileSync(outFile, JSON.stringify(catalog, null, 2) + '\n');
console.log(`catalog: ${plugins.length} plugin(s), ${entries.length} artifact(s) -> ${relative(root, outFile)}`);
