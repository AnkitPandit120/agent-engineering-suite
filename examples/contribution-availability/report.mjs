import {readFileSync} from 'node:fs';
import {availability} from './availability.mjs';

try {
  if (process.argv.length !== 3) throw Error('Usage: node report.mjs <local.json>');
  const snapshot = JSON.parse(readFileSync(process.argv[2], 'utf8'));
  console.log(JSON.stringify(availability(snapshot), null, 2));
} catch (error) {
  console.error(error instanceof SyntaxError ? 'Invalid JSON' : error.code ?? error.message);
  process.exitCode = 1;
}
