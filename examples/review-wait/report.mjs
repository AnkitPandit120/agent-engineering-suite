import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

// Require a timezone so the same export gives the same result on every host.
function timestamp(value) {
  if (typeof value !== 'string' || !/T.*(?:Z|[+-]\d{2}:\d{2})$/.test(value)) return NaN;
  return Date.parse(value);
}

export function summarize(pullRequests) {
  if (!Array.isArray(pullRequests)) throw new Error('Expected an array of pull requests');
  const summary = {
    total: pullRequests.length,
    reviewed: 0,
    unreviewed: 0,
    invalid: 0,
    meanWaitMinutes: null,
  };
  let totalWait = 0;
  for (const { openedAt, reviews } of pullRequests) {
    const start = timestamp(openedAt);
    if (!Number.isFinite(start) || !Array.isArray(reviews)) {
      summary.invalid++;
      continue;
    }
    let first = Infinity;
    let invalidReview = false;
    for (const review of reviews) {
      if (review.kind !== 'review' || review.actor !== 'human') continue;
      const end = timestamp(review.submittedAt);
      if (!Number.isFinite(end) || end < start) {
        invalidReview = true;
        break;
      }
      first = Math.min(first, end);
    }
    if (invalidReview) {
      summary.invalid++;
    } else if (first === Infinity) {
      summary.unreviewed++;
    } else {
      summary.reviewed++;
      totalWait += first - start;
    }
  }
  if (summary.reviewed > 0) summary.meanWaitMinutes = totalWait / summary.reviewed / 60_000;
  return summary;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    const input = process.argv[2];
    if (!input) throw new Error('Usage: node report.mjs <export.json>');
    console.log(JSON.stringify(summarize(JSON.parse(readFileSync(input, 'utf8'))), null, 2));
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
