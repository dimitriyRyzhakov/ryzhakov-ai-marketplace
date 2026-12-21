// Read-only guard for the read-only agents (researcher, architecture-reviewer, plan-verifier).
// Bash is an ALLOWLIST: every simple command must be a known read-only command. Anything unknown is
// blocked. Read: secret files (.env*, key files, credential folders, configured secretPaths) are
// blocked; other paths, also outside the repo, pass. Grep: only paths inside the repo, and no glob that
// could reach secrets. Returns a block reason or null; the dispatcher (../guard.mjs) turns it into exit 2.
import { existsSync } from 'node:fs';
import { homedir } from 'node:os';
import { isAbsolute, relative, resolve, sep } from 'node:path';
import { ROOT, loadConfig } from './config.mjs';
import { envPrefixes, gitSubcommand, hasDynamicCommand, segments, unsafeShellChar, wrapperReason } from './shell-segments.mjs';
import { eslintArgsReason, gitArgsReason, testScriptArgsReason, vitestArgsReason } from './tool-flags.mjs';

const GIT_ALLOWED = new Set(['diff', 'log', 'show', 'status', 'ls-files', 'rev-parse', 'grep', 'blame']);
const FILE_READERS = new Set(['ls', 'cat', 'head', 'tail', 'wc']);
// git flags: exact-spelling allowlist per subcommand (tool-flags.mjs#gitArgsReason) — git accepts
// abbreviations (`--untrac`, `--conte=`, `--open=`), so a denylist of full names is bypassable.
const PM_GLOBAL_BANNED = /^(-C|--dir(=.*)?|--prefix(=.*)?|--cwd(=.*)?|--filter(=.*)?|-F|-r|--recursive|-w|--workspace(=.*)?|--workspace-root|--workspaces)$/;
const PACKAGE_MANAGERS = new Set(['pnpm', 'npm', 'yarn', 'bun']);
const RUNNERS = new Set(['npx', 'pnpx', 'bunx']);
// git subcommands whose positional args may name files: every path-like arg is checked, not only
// pathspecs after `--` — `git diff /dev/null app/.env` silently switches to --no-index mode.
const GIT_PATH_SUBS = new Set(['diff', 'log', 'show', 'grep', 'blame']);
const DEPCRUISE_OUTPUT_TYPES = new Set(['err', 'err-long', 'text']);

function insideRoot(abs) {
  const rel = relative(ROOT, abs);
  return rel === '' || (!rel.startsWith('..') && !isAbsolute(rel));
}

/** Shell quote removal: `app/'.env'` and `"app/.env"` both name app/.env. */
const unquote = (a) => String(a).replace(/['"]/g, '');
/** Glob / brace / escape characters: the shell would expand them into names we never saw. */
const GLOB_CHARS = /[*?[\]{}\\]/;
const expandHome = (p) => (p === '~' || p.startsWith('~/') ? homedir() + p.slice(1) : p);

/** Built-in secret locations (home-relative) on top of .env* files. */
const SECRET_HOME_DIRS = ['.ssh', '.aws', '.gnupg', '.config/gh', '.docker', '.kube', '.netrc', '.npmrc', '.pypirc'];
const SECRET_FILE = /^(id_[a-z0-9]+|.*\.(pem|key|p12|pfx|jks|keystore)|credentials(\.json)?|secrets?\.(json|ya?ml|toml))$/i;

/** Secret file check shared by Bash readers, git path args and the Read / Grep tools. */
function secretReason(p) {
  // Case-insensitive: APFS resolves .ENV to the real file.
  const norm = expandHome(unquote(p)).split(sep).join('/').toLowerCase();
  const home = homedir().split(sep).join('/').toLowerCase();
  for (const d of SECRET_HOME_DIRS) {
    const abs = `${home}/${d}`;
    if (norm === abs || norm.startsWith(`${abs}/`)) return `${p} is inside ~/${d} (credentials); read-only agents never read it.`;
  }
  for (const extra of loadConfig().secretPaths) {
    const e = expandHome(extra).split(sep).join('/').toLowerCase().replace(/\/+$/, '');
    const abs = isAbsolute(e) ? e : resolve(ROOT, e).split(sep).join('/').toLowerCase();
    const n = isAbsolute(norm) ? norm : resolve(ROOT, norm).split(sep).join('/').toLowerCase();
    if (n === abs || n.startsWith(`${abs}/`)) return `${p} is a configured secret path; read-only agents never read it.`;
  }
  const base = norm.replace(/\/+$/, '').split('/').pop();
  if (/^\.env(\..*)?$/i.test(base) && base !== '.env.example') {
    return `${p} is a secrets file (.env*); read-only agents never read it.`;
  }
  if (SECRET_FILE.test(base)) return `${p} looks like a key / credentials file; read-only agents never read it.`;
  return null;
}

/** Read path check. Paths outside the repo stay allowed (tool-result files); secrets do not. */
export function checkReadPath(filePath) {
  if (filePath === undefined || filePath === null || filePath === '') return null;
  const s = secretReason(filePath);
  if (s) return s;
  // A relative path resolves against the project dir; re-check the absolute form (e.g. ../../.ssh).
  return secretReason(resolve(ROOT, expandHome(String(filePath))));
}

/** Glob that could match a secrets file: names .env / secrets / keys, or `.e*` / `.en?`-style. */
function secretGlob(glob) {
  const g = String(glob);
  if (/^(\*\*\/)?\.env\.example$/i.test(g)) return false;
  if (/secret|credential|\.pem|\.key\b|id_rsa|id_ed25519/i.test(g)) return true;
  if (/\.env/i.test(g)) return true;
  // `.e*`, `.en?`, `.[e]nv`, `{.env,x}` at the start of a path segment
  return /(^|\/|\{|,)\.(e|\[|\*|\?)/i.test(g) || /\.en[*?[]/i.test(g);
}

/** Grep tool check: only inside the repo (or no path = project dir); no secrets-reaching glob. */
export function checkGrep(ti = {}) {
  if (ti.path !== undefined && ti.path !== null && ti.path !== '') {
    const raw = String(ti.path);
    const abs = resolve(ROOT, expandHome(unquote(raw)));
    if (!insideRoot(abs)) return `Grep path ${raw} is outside the repository; read-only agents search only the repo.`;
    const s = checkReadPath(raw);
    if (s) return s;
  }
  if (ti.glob && secretGlob(ti.glob)) return `glob ${ti.glob} could match secrets files (.env*, keys, credentials).`;
  return null;
}

function checkFileArgs(cmd, args, dir) {
  for (const raw of args) {
    if (raw.startsWith('-')) continue;
    if (GLOB_CHARS.test(raw)) return `${cmd} ${raw}: glob / brace / escape characters are not allowed; name files exactly.`;
    const a = unquote(raw);
    if (a.startsWith('~') || a.startsWith('$')) return `${cmd} ${a}: only paths inside the repository are allowed.`;
    const abs = resolve(dir, a);
    if (!insideRoot(abs)) return `${cmd} ${a}: path is outside the repository.`;
    const s = secretReason(a);
    if (s) return s;
  }
  return null;
}

function checkGit(words, dir) {
  for (let i = 1; i < words.length; i++) {
    const w = words[i];
    if (w === '-c' || w.startsWith('--config-env') || w.startsWith('--exec-path')) {
      return 'git -c / --config-env / --exec-path can run arbitrary programs; not allowed.';
    }
    if (/^--(git-dir|work-tree|namespace|super-prefix)(=|$)/.test(w)) {
      return `git ${w.split('=')[0]} points git at another repository / tree; not allowed.`;
    }
    if (w === '-C') {
      const target = words[i + 1];
      if (!target || !insideRoot(resolve(dir, target))) return 'git -C must point inside the repository.';
      i++;
      continue;
    }
    if (!w.startsWith('-')) break;
  }
  const sub = gitSubcommand(words);
  if (!sub || !GIT_ALLOWED.has(sub)) {
    return `git ${sub ?? ''} is not read-only; allowed: ${[...GIT_ALLOWED].join(', ')}.`;
  }
  const flagReason = gitArgsReason(sub, words.slice(words.indexOf(sub) + 1));
  if (flagReason) return flagReason;
  // Pathspecs after `--` must stay inside the repo and never name a secrets file.
  const dd = words.indexOf('--');
  if (dd !== -1) {
    for (const raw of words.slice(dd + 1)) {
      const a = unquote(raw);
      if (a.startsWith(':')) continue; // git pathspec magic, e.g. ':!*.lock'
      const s = secretReason(a);
      if (s) return s;
      if (a.startsWith('~') || !insideRoot(resolve(dir, a))) return `git ${sub} -- ${a}: path is outside the repository.`;
    }
  }
  if (GIT_PATH_SUBS.has(sub)) {
    // Every positional arg before `--` too: a path outside the work tree (or /dev/null) makes
    // git diff fall back to --no-index and print any file, .env included.
    const subAt = words.indexOf(sub);
    const before = words.slice(subAt + 1, dd === -1 ? words.length : dd);
    for (const raw of before) {
      if (raw.startsWith('-')) continue;
      const a = unquote(raw);
      if (a.startsWith(':')) continue;
      if (a === '/dev/null') return `git ${sub} /dev/null switches to --no-index (reads any file); not allowed.`;
      const s = secretReason(a);
      if (s) return s;
      if (a.startsWith('~')) return `git ${sub} ${a}: path is outside the repository.`;
      const abs = resolve(dir, a);
      // A revision (HEAD~1, origin/main...HEAD, HEAD^) is not a file; anything that exists on disk,
      // is absolute or starts with `.` is treated as a path and must stay inside the repo.
      const pathLike = existsSync(abs) || isAbsolute(a) || a.startsWith('.');
      if (pathLike && !insideRoot(abs)) return `git ${sub} ${a}: path is outside the repository.`;
    }
  }
  return null;
}

/** depcruise: read-only report flags only (`--config`, `--output-type err|err-long|text`, `--no-cache`). */
function depcruiseArgsReason(args) {
  for (let i = 0; i < args.length; i++) {
    const a = unquote(args[i]);
    if (!a.startsWith('-')) continue;
    const [name, inline] = a.includes('=') ? [a.slice(0, a.indexOf('=')), a.slice(a.indexOf('=') + 1)] : [a, undefined];
    if (name === '--no-cache' && inline === undefined) continue;
    if (name === '--config' || name === '--output-type' || name === '-T') {
      const v = inline ?? unquote(args[++i] ?? '');
      if (!v) return `depcruise ${name} needs a value.`;
      if (name !== '--config' && !DEPCRUISE_OUTPUT_TYPES.has(v)) return `depcruise ${name} ${v}: only err, err-long, text.`;
      // depcruise EVALUATES the config file as JavaScript: only a local .dependency-cruiser.* file.
      if (name === '--config' && !/^(\.\/)?\.dependency-cruiser\.(c?js|json)$/.test(v)) {
        return `depcruise --config ${v}: only the package's own .dependency-cruiser.* file (the config file is executed).`;
      }
      continue;
    }
    return `depcruise flag ${a} is not on the allowlist (--config, --output-type err|err-long|text, --no-cache).`;
  }
  return null;
}

/** tsc: type check only. */
function tscArgsReason(args) {
  if (!args.includes('--noEmit')) return 'tsc runs only with --noEmit (no output files).';
  for (let i = 0; i < args.length; i++) {
    const a = unquote(args[i]);
    if (a === '--noEmit' || a === '--pretty') continue;
    if (a === '-p' || a === '--project') { i++; continue; }
    if (a.startsWith('-')) return `tsc flag ${a} is not on the allowlist (--noEmit, -p/--project, --pretty).`;
  }
  return null;
}

/** A tool run through `pnpm exec`, `npx`, `yarn`, `bunx` …: vitest, eslint, depcruise, tsc only. */
function checkTool(tool, targs) {
  if (tool === 'vitest') return vitestArgsReason(targs);
  if (tool === 'eslint') return eslintArgsReason(targs);
  if (tool === 'depcruise') return depcruiseArgsReason(targs);
  if (tool === 'tsc') return tscArgsReason(targs);
  return `${tool ?? ''} is not on the read-only tool allowlist (vitest, eslint, depcruise, tsc --noEmit).`;
}

/**
 * pnpm / npm / yarn / bun: a package.json script from the project's `checkScripts` (default
 * typecheck, test, lint), or a read-only tool. Never a script from `blockedScripts`. Runs in the
 * package directory (cd into it first); flags that switch the target package are blocked.
 */
function checkPackageManager(cmd, args) {
  const cfg = loadConfig();
  if (args.some((a) => cfg.blockedScripts.includes(unquote(a)))) {
    return `${cmd} ${args.join(' ')}: this script is blocked for every agent (.claude/sdd-guards.json).`;
  }
  const globalBad = args.find((a) => PM_GLOBAL_BANNED.test(a));
  if (globalBad) return `${cmd} ${globalBad} changes the target package; cd into the package instead.`;
  // `--silent` / `-s` only quiets the package manager's own banner.
  const quiet = args.filter((a) => a !== '--silent' && a !== '-s');
  const sep2 = quiet.indexOf('--');
  const head = sep2 === -1 ? quiet : quiet.slice(0, sep2);
  const tail = sep2 === -1 ? [] : quiet.slice(sep2 + 1);
  // shell-segments drops the word `exec`, so `pnpm exec vitest` arrives as `pnpm vitest`.
  const words = head[0] === 'run' || head[0] === 'exec' || head[0] === 'x' ? head.slice(1) : head;
  const [first, ...more] = words;
  if (!first) return `${cmd} needs a script or tool name.`;
  if (['vitest', 'eslint', 'depcruise', 'tsc'].includes(first)) return checkTool(first, [...more, ...tail]);
  if (cfg.checkScripts.includes(first)) {
    if (first === 'test') return testScriptArgsReason([...more, ...tail]);
    if (more.length || tail.length) return `${cmd} ${first}: extra arguments are not allowed for check scripts.`;
    return null;
  }
  return `${cmd} ${args.join(' ')} is not on the read-only allowlist (scripts: ${cfg.checkScripts.join(', ')}; tools: vitest, eslint, depcruise, tsc --noEmit).`;
}

/** node --test with explicit *.test.mjs / *.test.js files inside the repo. */
function checkNode(args, dir) {
  if (args[0] !== '--test') return 'node is allowed only as `node --test <file>.test.mjs`.';
  const paths = args.slice(1);
  if (paths.length === 0) return 'node --test needs explicit test files.';
  for (const raw of paths) {
    const p = raw.replace(/^['"]|['"]$/g, '');
    if (p.startsWith('-')) return `node --test ${p}: flags are not allowed.`;
    if (!insideRoot(resolve(dir, p))) return `node --test ${p}: path is outside the repository.`;
    // A directory arg would also run modules that are not tests (and may wait on stdin forever).
    if (!/\.test\.(mjs|cjs|js)$/.test(p)) return `node --test ${p}: pass *.test.mjs files, not a directory.`;
  }
  return null;
}

const MASK = '\u0001';

/**
 * Neutralise shell metacharacters inside quotes so a quoted `|`, `>` or `;` (a regex, an arrow in a
 * --grep pattern) is not read as a pipe or a redirect. Single quotes: everything is literal.
 * Double quotes: `$(` and backticks still execute in a real shell, so they are kept and blocked later.
 * An unterminated quote returns null (fail closed).
 */
export function maskQuoted(text) {
  let out = '';
  let quote = null;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quote === null) {
      if (c === '\\' && i + 1 < text.length) { out += c + text[++i]; continue; }
      if (c === "'" || c === '"') quote = c;
      out += c;
      continue;
    }
    if (c === quote) { quote = null; out += c; continue; }
    if (quote === '"' && c === '\\' && i + 1 < text.length) { out += c + text[++i]; continue; }
    // Inside "…", `$(` must survive intact so the command-substitution check still sees it.
    const keepParen = quote === '"' && c === '(' && text[i - 1] === '$';
    const meta = quote === "'" ? /[|;&<>()`$\n]/ : /[|;&<>()\n]/;
    out += meta.test(c) && !keepParen ? MASK : c;
  }
  return quote === null ? out : null;
}

export function checkReadonlyBash(command, cwd = ROOT) {
  // First: anything the shell would expand or un-escape after this check (`--out\put`, `{a,b}`,
  // globs, `$`, a leading `~`) — the words approved below must be exactly the words the shell runs.
  const unsafe = unsafeShellChar(String(command));
  if (unsafe) {
    return unsafe.char === 'unterminated quote'
      ? 'unterminated quote; not allowed.'
      : `\`${unsafe.char}\` would be expanded / un-escaped by the shell; name commands, flags and files literally (quote patterns with '…').`;
  }
  const text = maskQuoted(String(command));
  if (text === null) return 'unterminated quote; not allowed.';
  // Harmless stderr/stdout plumbing is removed before the redirection check.
  const stripped = text
    .replace(/\d*>&\d/g, ' ')
    .replace(/&>\s*\/dev\/null/g, ' ')
    .replace(/\d*>\s*\/dev\/null/g, ' ');
  if (/[<>]/.test(stripped)) return 'redirection / heredoc / process substitution writes or reads files; not allowed.';
  if (/`|\$\(/.test(stripped)) return 'command substitution is not allowed.';
  if (/&/.test(stripped.replace(/&&/g, ' '))) return 'background jobs (&) are not allowed.';
  // VAR=x prefixes change what an allowed command runs (GIT_EXTERNAL_DIFF=rm git diff, GIT_CONFIG_*).
  const env = envPrefixes(stripped);
  if (env.length > 0) return `environment assignments (${env.join(', ')}) change what the command runs; not allowed.`;
  if (hasDynamicCommand(stripped)) return 'a command word built from $… or backticks is not allowed.';
  // The raw command word must be a bare name: `/usr/bin/git`, `"git"` or `\git` could be any binary.
  for (const seg of stripped.split(/\$\(|[;&|()\n`]/)) {
    const word = seg.trim().split(/\s+/)[0];
    if (word && !/^[A-Za-z][A-Za-z0-9_-]*$/.test(word)) {
      return `command word ${word} must be a bare allowlisted name (no path, quotes or escapes).`;
    }
  }

  let dir = cwd;
  for (const words of segments(stripped)) {
    const [cmd, ...args] = words;
    const wrapped = wrapperReason(words);
    if (wrapped) return wrapped;
    if (cmd === 'cd') {
      if (!args[0] || args[0].startsWith('~') || args[0].startsWith('$')) return 'cd needs an explicit path inside the repository.';
      const next = resolve(dir, args[0]);
      if (!insideRoot(next)) return `cd ${args[0]}: outside the repository.`;
      dir = next;
      continue;
    }
    let reason;
    if (cmd === 'git') reason = checkGit(words, dir);
    else if (FILE_READERS.has(cmd)) reason = checkFileArgs(cmd, args, dir);
    else if (PACKAGE_MANAGERS.has(cmd)) reason = checkPackageManager(cmd, args);
    else if (RUNNERS.has(cmd)) reason = checkTool(args[0], args.slice(1));
    else if (cmd === 'node') reason = checkNode(args, dir);
    else reason = `${cmd} is not on the read-only allowlist (cd, git diff|log|show|status|ls-files|rev-parse|grep|blame, ls, cat, head, tail, wc, pnpm|npm|yarn|bun <check script>, npx <tool>, node --test).`;
    if (reason) return reason;
  }
  return null;
}

/** Hook entry: a block reason for one PreToolUse call, or null. */
export function checkReadonly(input) {
  const tool = input.tool_name;
  const ti = input.tool_input || {};
  if (tool === 'Bash') return checkReadonlyBash(String(ti.command ?? ''), input.cwd || ROOT);
  if (tool === 'Read') return checkReadPath(ti.file_path);
  if (tool === 'Grep') return checkGrep(ti);
  return null;
}
