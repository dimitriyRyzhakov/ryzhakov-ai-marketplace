// Guard for the `spec-creator` agent. Returns a block reason or null; ../guard.mjs turns it into exit 2.
// Deny by default: only spec files named [<tag>-]YYYY-MM-DD[-k]-<slug>.md inside a configured spec
// folder (default `specs/` and `<package>/specs/`) are writable, only while they are `Status: draft`,
// and the agent can never set `approved` / `implemented` itself. Every call is checked on the file as
// it would be AFTER the call: exactly one `Status: draft` line, a `Spec ID` that matches the file name
// and is not used by another spec. Fails closed on bad input.
import { existsSync, readFileSync, readdirSync, realpathSync } from 'node:fs';
import { dirname, isAbsolute, join, relative, resolve, sep } from 'node:path';
import { ROOT, loadConfig } from './config.mjs';


// Optional tag before the date (`M3` milestone, `X` outside the roadmap, any short upper-case tag).
const SPEC_FILE = '(?:[A-Z][A-Z0-9]{0,7}-)?\\d{4}-\\d{2}-\\d{2}(?:-\\d+)?-[a-z0-9]+(?:-[a-z0-9]+)*\\.md';
// Folders that hold test flows, never feature specs.
const NOT_SPECS = /^(e2e|tests?|cypress|playwright)\//;

/** Configured spec folders as regexes; `*` matches one folder name. */
function specDirRegexes(root) {
  return loadConfig(root).specDirs.map((d) => d.split('/').map((seg) => (seg === '*' ? '[^/]+' : seg.replace(/[.+?^${}()|[\]\\]/g, '\\$&'))).join('/'));
}

/** Existing spec folders on disk (expanded `*`), for the Spec ID uniqueness check. */
function specDirsOnDisk(root) {
  const out = [];
  for (const d of loadConfig(root).specDirs) {
    const parts = d.split('/');
    let dirs = [''];
    for (const part of parts) {
      const next = [];
      for (const base of dirs) {
        if (part === '*') {
          let names = [];
          try {
            names = readdirSync(join(root, base), { withFileTypes: true }).filter((e) => e.isDirectory() && !e.name.startsWith('.') && e.name !== 'node_modules').map((e) => e.name);
          } catch {
            names = [];
          }
          for (const n of names) next.push(base ? `${base}/${n}` : n);
        } else next.push(base ? `${base}/${part}` : part);
      }
      dirs = next;
    }
    for (const x of dirs) if (existsSync(join(root, x))) out.push(x);
  }
  return [...new Set(out)];
}
const STATUS_LINES = /^[ \t]*Status:(.*)$/gim;
const SPEC_ID_LINE = /^Spec ID:\s*(\S+)\s*$/m;
const SPEC_ID = /^SPEC-\d{4}-\d{2}-\d{2}(?:-\d+)?$/;

const toPosix = (p) => p.split(sep).join('/');
const outside = (rel) => rel === '' || rel.startsWith('..') || isAbsolute(rel);

/** Resolve symlinks of the deepest existing ancestor, so a new file in a new folder still resolves. */
function realTarget(abs) {
  let dir = abs;
  const rest = [];
  while (!existsSync(dir)) {
    rest.unshift(dir.slice(dirname(dir).length + 1));
    const up = dirname(dir);
    if (up === dir) break;
    dir = up;
  }
  return join(realpathSync(dir), ...rest);
}

/** Returns { reason } when the path is not a writable spec location, else { abs } (real path). */
export function checkPath(filePath, root = ROOT) {
  if (typeof filePath !== 'string' || filePath.trim() === '') return { reason: 'missing file_path.' };
  const abs = isAbsolute(filePath) ? resolve(filePath) : resolve(root, filePath);
  if (outside(relative(root, abs))) return { reason: `${filePath} is outside the repository.` };

  let real;
  let rel;
  try {
    real = realTarget(abs);
    rel = relative(realpathSync(root), real);
  } catch {
    return { reason: `cannot resolve ${filePath}.` };
  }
  if (outside(rel)) return { reason: `${filePath} resolves outside the repository (symlink).` };
  rel = toPosix(rel);

  if (NOT_SPECS.test(rel)) return { reason: `${rel} is in a test folder; test flows are not feature specs.` };
  const dirs = specDirRegexes(root);
  if (dirs.some((d) => new RegExp(`^${d}/${SPEC_FILE}$`).test(rel))) return { abs: real, rel };
  return {
    reason:
      `${rel} is not a spec file. Allowed: <spec dir>/<name> with spec dirs ${loadConfig(root).specDirs.join(', ')} ` +
      '(.claude/sdd-guards.json → specDirs) and <name> = [<TAG>-]YYYY-MM-DD[-k]-<kebab-slug>.md.',
  };
}

/** Applies Edit / MultiEdit edits like the tools do. Returns { text } or { reason }. */
function applyEdits(text, edits) {
  let out = text;
  for (const e of edits) {
    if (typeof e?.old_string !== 'string' || e.old_string === '') return { reason: 'missing old_string.' };
    if (typeof e?.new_string !== 'string') return { reason: 'missing new_string.' };
    const hits = out.split(e.old_string).length - 1;
    if (hits === 0 || (hits > 1 && !e.replace_all)) {
      return { reason: 'old_string must occur exactly once (or use replace_all) — re-read the file.' };
    }
    out = e.replace_all ? out.split(e.old_string).join(e.new_string) : out.replace(e.old_string, () => e.new_string);
  }
  return { text: out };
}

/** The status rule on the resulting file: exactly one Status line, and it says draft. */
function checkStatus(text) {
  const lines = [...text.matchAll(STATUS_LINES)].map((m) => m[1].trim());
  if (lines.length > 1) return 'a spec has exactly one "Status:" line, and it is "Status: draft".';
  const value = (lines[0] ?? '').replace(/[^a-z]/gi, ' ').trim().toLowerCase();
  if (/^(?:approved|implemented)\b/.test(value)) {
    return 'setting "Status: approved | implemented" is the user\'s call, not the agent\'s — keep "Status: draft".';
  }
  if (!/^draft\b/i.test(lines[0] ?? '')) return 'the Status line must stay "Status: draft" — approval is the user\'s call.';
  return null;
}

/** Spec ID must match the file name and be unique across every spec folder. */
function checkSpecId(text, rel, root) {
  const id = text.match(SPEC_ID_LINE)?.[1];
  if (!id || !SPEC_ID.test(id)) return 'a spec needs a "Spec ID: SPEC-YYYY-MM-DD[-k]" line.';
  // A digits-only segment right after the date is `-k`; a slug never starts with one.
  const name = rel.split('/').pop();
  const fromName = name.match(/^(?:[A-Z][A-Z0-9]{0,7}-)?(\d{4}-\d{2}-\d{2})((?:-\d+)?)-(?!\d+-)/);
  const body = id.slice('SPEC-'.length);
  if (!fromName || `${fromName[1]}${fromName[2]}` !== body) {
    return `Spec ID ${id} does not match the file name ${name} (expected [<TAG>-]${body}-<slug>.md, slug not starting with a number).`;
  }
  let realRoot;
  try {
    realRoot = realpathSync(root);
  } catch {
    return 'cannot resolve the repository root.';
  }
  for (const dir of specDirsOnDisk(realRoot)) {
    const abs = join(realRoot, dir);
    if (!existsSync(abs)) continue;
    for (const f of readdirSync(abs)) {
      if (!f.endsWith('.md') || `${dir}/${f}` === rel) continue;
      let other;
      try {
        other = readFileSync(join(abs, f), 'utf8');
      } catch {
        continue;
      }
      if (other.match(SPEC_ID_LINE)?.[1] === id) return `Spec ID ${id} is already used by ${dir}/${f} — take the next -k.`;
    }
  }
  return null;
}

/** Full check of one Edit / Write / MultiEdit call. Returns a block reason or null. */
export function checkCall(tool, input, root = ROOT) {
  const { reason, abs, rel } = checkPath(input?.file_path, root);
  if (reason) return reason;

  let current = null;
  if (existsSync(abs)) {
    try {
      current = readFileSync(abs, 'utf8');
    } catch {
      return `cannot read ${input.file_path}.`;
    }
    if (checkStatus(current) !== null) {
      return 'only specs with exactly one "Status: draft" line are editable; write a new spec with "Supersedes:" instead.';
    }
  }

  let next;
  if (tool === 'Write') {
    if (typeof input?.content !== 'string') return 'missing content.';
    next = input.content;
  } else {
    if (current === null) return `${input.file_path} does not exist — create it with Write.`;
    const edits = tool === 'MultiEdit' ? input?.edits : [input];
    if (!Array.isArray(edits) || edits.length === 0) return 'missing edits.';
    const applied = applyEdits(current, edits);
    if (applied.reason) return applied.reason;
    next = applied.text;
  }

  return checkStatus(next) ?? checkSpecId(next, rel, root);
}

/** Hook entry: a block reason for one PreToolUse call, or null. */
export function checkSpecCreator(input) {
  const tool = input.tool_name;
  if (tool === 'NotebookEdit') return 'spec-creator writes only Markdown spec files.';
  if (tool !== 'Edit' && tool !== 'Write' && tool !== 'MultiEdit') return null;
  return checkCall(tool, input.tool_input);
}
