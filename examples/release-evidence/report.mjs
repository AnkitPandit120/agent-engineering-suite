import {readFileSync} from 'node:fs';
import {review} from './review.mjs';

try {
  if (process.argv.length !== 3) throw new Error('Usage: node report.mjs <local.json>');
  const raw = readFileSync(process.argv[2], 'utf8');
  console.log(JSON.stringify(review(JSON.parse(raw)), null, 2));
} catch (error) {
  console.error(error instanceof SyntaxError ? 'Expected a JSON document' : error.message);
  process.exitCode = 1;
}
