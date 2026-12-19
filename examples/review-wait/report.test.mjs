import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { summarize } from './report.mjs';

test('counts only human reviews and uses the earliest submission', () => {
  const example = JSON.parse(readFileSync(new URL('./example.json', import.meta.url), 'utf8'));
  assert.deepEqual(summarize(example), {
    total: 3, reviewed: 1, unreviewed: 1, invalid: 1, meanWaitMinutes: 30,
  });
});

test('counts missing review timestamps as invalid and reports no average', () => {
  assert.deepEqual(summarize([
    { openedAt: '2026-01-01T10:00:00Z', reviews: [{ kind: 'review', actor: 'human' }] },
    { openedAt: '2026-01-01T10:00:00Z', reviews: [] },
  ]), { total: 2, reviewed: 0, unreviewed: 1, invalid: 1, meanWaitMinutes: null });
});
