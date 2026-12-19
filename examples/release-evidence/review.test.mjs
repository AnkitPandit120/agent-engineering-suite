import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import {review} from './review.mjs';

const fixture = (name = 'example') => JSON.parse(readFileSync(new URL(name + '.json', import.meta.url), 'utf8'));
const statuses = data => review(data).runtime.services.map(row => row.status);

test('keep a failure and its retry, link the decision only to the named attempt', () => {
  const input = fixture();
  const before = structuredClone(input);
  const output = review(input);
  assert.deepEqual(output.stage.map(r => r.result), ['fail', 'fail', 'pass']);
  assert.equal(output.decision.status, 'linked');
  assert.deepEqual(input, before);
  input.decision.runId = 'first';
  assert.equal(review(input).decision.status, 'needs-review');
  input.decision.verdict = 'hold';
  assert.equal(review(input).decision.status, 'linked');
  assert.equal(review(input).decision.verdict, 'hold');
});

test('reject reuse of an old run or a missing run even if the decision names this candidate', () => {
  const input = fixture();
  input.stage[0].result = 'pass';
  input.decision.runId = 'previous';
  assert.equal(review(input).decision.status, 'unbound-run');
  input.decision.runId = 'missing';
  assert.equal(review(input).decision.status, 'missing-run');
});

test('rebuild at the same revision invalidates the previous artifact evidence', () => {
  const input = fixture();
  input.target.sha256 = 'd'.repeat(64);
  const output = review(input);
  assert.equal(output.stage[2].binding, 'different-artifact');
  assert.equal(output.decision.status, 'different-artifact');
  assert.equal(output.runtime.services[0].status, 'different-artifact');
  assert.match(output.recheck, /Obtain/);
});

test('missing digest cannot confirm a matching commit', () => {
  const input = fixture();
  input.target.sha256 = null;
  assert.equal(review(input).decision.status, 'digest-unknown');
  assert.equal(statuses(input)[0], 'digest-unknown');
});

test('independent service receipts, including missing and stale observations', () => {
  const input = fixture();
  assert.deepEqual(statuses(input), ['match', 'different-revision', 'not-observed']);
  input.runtime.maxAgeSeconds = 180;
  assert.deepEqual(statuses(input), ['match', 'stale', 'not-observed']);
  input.runtime.maxAgeSeconds = 179;
  assert.equal(statuses(input)[0], 'stale');
});

test('fail closed for malformed, ambiguous or cross-environment observations', () => {
  for (const change of [
    r => r.environment = 'stage',
    r => r.observedAt = '2026-02-30T12:00:00Z',
    r => r.observedAt = '2026-01-01T12:00:01Z',
    r => r.service = 'worker',
    r => r.sha256 = 'short',
    r => r.revision = 'main'
  ]) {
    const input = fixture();
    change(input.runtime.observations[0]);
    assert.throws(() => review(input), /Invalid/);
  }
});

test('duplicate attempt IDs cannot silently select a receipt', () => {
  const input = fixture();
  input.stage[0].id = 'retry';
  assert.throws(() => review(input), /unique run id/);
});

test('Fundlix 1.4.4 equal scores do not establish identical candidates or a rollout', () => {
  const output = review(fixture('fundlix-1.4.4'));
  assert.deepEqual(output.stage.map(r => r.binding), ['different-revision', 'digest-unknown']);
  assert.equal(output.decision.status, 'unrecorded');
  assert.ok(output.runtime.services.every(r => r.status === 'not-observed'));
});

test('the fixture preserves its three original files and an independent hold stays visible', () => {
  const input = fixture();
  for (const run of input.stage) {
    assert.equal(run.source, 'receipts/' + run.id + '.txt');
    const receipt = readFileSync(new URL(run.source, import.meta.url), 'utf8');
    for (const key of ['revision', 'sha256', 'result', 'summary']) {
      assert.ok(receipt.includes(key + ' = ' + run[key] + '\n'));
    }
  }
  input.decision.verdict = 'hold';
  assert.match(review(input).recheck, /hold/);
});
