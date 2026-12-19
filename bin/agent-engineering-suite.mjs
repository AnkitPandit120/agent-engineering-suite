#!/usr/bin/env node
import {existsSync, readFileSync} from 'node:fs';
import {triage, recovery} from '../lib/operations.mjs';

// Only load a companion example when the matching checkout contains it.
// The standalone npm preview continues to package bin/spec-flow.mjs alone.
const commands = new Map([
  ['incident', {run: triage, summary: 'Group production failures and identify outstanding checks.'}],
  ['recovery', {run: recovery, summary: 'Review a saved job without retrying or sending anything.'}]
]);
const work = new URL('../examples/work-overlap/compare.mjs', import.meta.url);
const release = new URL('../examples/release-evidence/review.mjs', import.meta.url);
if (existsSync(work)) commands.set('work', {
  summary: 'Compare two declared scopes from a JSON pair.',
  async run(pair) {
    if (!Array.isArray(pair) || pair.length !== 2) throw Error('Expected two scope declarations');
    return (await import(work)).compareScopes(...pair);
  }
});
if (existsSync(release)) commands.set('release', {
  summary: 'Check release evidence and process observations.',
  async run(data) { return (await import(release)).review(data); }
});

const [command, ...args] = process.argv.slice(2);
if (!commands.has(command)) {
  await import('./spec-flow.mjs');
  if (!command || ['--help', '-h'].includes(command)) {
    for (const [name, entry] of commands) {
      console.log('agent-engineering-suite ' + name + ' <local.json>\n  ' + entry.summary);
    }
  }
} else {
  try {
    if (args.length !== 1) throw Error('Expected one local JSON file');
    const input = JSON.parse(readFileSync(args[0], 'utf8'));
    console.log(JSON.stringify(await commands.get(command).run(input), null, 2));
  } catch (error) {
    console.error(error instanceof SyntaxError ? 'Invalid JSON input' :
      error.code ? 'Cannot read input or module (' + error.code + ')' : error.message);
    process.exitCode = 1;
  }
}
