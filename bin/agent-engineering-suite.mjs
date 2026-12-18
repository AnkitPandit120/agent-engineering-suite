#!/usr/bin/env node
import {fileURLToPath} from 'node:url';
import {lint} from '../skills/aes-spec-flow/toolkit/src/evidence.mjs';

const [command, ...args] = process.argv.slice(2);
if (!command || command === '--help' || command === '-h') {
  console.log(`agent-engineering-suite demo
  Read-only structural check of a shipped fictional example. No key, account or network.
agent-engineering-suite evidence --help
  Use the existing spec-evidence CLI on changes in your own project.`);
} else if (command === 'demo' && !args.length) {
  const root = fileURLToPath(new URL('../skills/aes-spec-flow/toolkit/examples/', import.meta.url));
  const result = lint({root, changesDir: 'changes', change: 'example', stage: 'apply'});
  console.log(JSON.stringify(result, null, 2));
  if (result.issues.length) process.exitCode = 1;
} else if (command === 'evidence') {
  process.argv.splice(2, 1);
  await import('../skills/aes-spec-flow/toolkit/bin/spec-evidence.mjs');
} else {
  console.error('Unknown command or demo arguments. See --help.');
  process.exitCode = 1;
}
