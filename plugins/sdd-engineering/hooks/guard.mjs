#!/usr/bin/env node
// PreToolUse dispatcher for this plugin's agents. Claude Code ignores `hooks` in a plugin agent's
// frontmatter, so the plugin registers one hook (hooks.json) and this script picks the guard by
// `agent_type` from the hook input. The main session and other agents pass untouched (exit 0).
// A guard's block reason goes to stderr with exit 2, which blocks the tool call.
// Unparsable hook input inside a guarded agent cannot be recognised, so it is blocked (fail closed).
import { pathToFileURL } from 'node:url';
import { checkImplementer } from './lib/implementer.mjs';
import { checkReadonly } from './lib/readonly.mjs';
import { checkSpecCreator } from './lib/spec-creator.mjs';

/** Agent name → guard. */
export const GUARDS = {
  'spec-creator': checkSpecCreator,
  implementer: checkImplementer,
  'plan-verifier': checkReadonly,
};

/** `sdd-engineering:implementer` and `implementer` both name the implementer. */
export function agentName(agentType) {
  if (typeof agentType !== 'string' || agentType === '') return null;
  return agentType.split(':').pop();
}

export function decide(input) {
  const name = agentName(input?.agent_type);
  const guard = name ? GUARDS[name] : undefined;
  if (!guard) return null;
  return { name, reason: guard(input) };
}

async function main() {
  let data = '';
  for await (const chunk of process.stdin) data += chunk;
  let input;
  try {
    input = JSON.parse(data);
  } catch {
    input = null;
  }
  if (!input || typeof input !== 'object') {
    // Without the input we cannot tell which agent is calling; a guarded agent must not slip through.
    process.stderr.write('guard: blocked — unparsable hook input.\n');
    return 2;
  }
  let result;
  try {
    result = decide(input);
  } catch (err) {
    process.stderr.write(`guard: blocked — guard error: ${err?.message ?? err}\n`);
    return 2;
  }
  if (result?.reason) {
    process.stderr.write(`${result.name}-guard: blocked — ${result.reason}\n`);
    return 2;
  }
  return 0;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().then((code) => process.exit(code));
}
