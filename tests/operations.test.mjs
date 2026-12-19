import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {triage, recovery} from '../lib/operations.mjs';

const path = name => fileURLToPath(new URL('../' + name, import.meta.url));
const sample = name => JSON.parse(readFileSync(path('examples/ops/' + name + '.json'), 'utf8'));
const windowData = () => sample('window');
const restart = () => sample('restart');

test('counts unique production jobs, separates unknown origins, excludes tests', () => {
  const input = windowData();
  const before = structuredClone(input);
  const report = triage(input);
  assert.deepEqual(input, before);
  assert.equal(report.affectedJobs, 2);
  assert.equal(report.failedAttempts, 3);
  assert.equal(report.excludedTests, 1);
  assert.deepEqual(report.unclassified.map(row => row.id), ['report-43']);
  assert.equal(report.outstanding[0].status, 'pending-deploy');
  assert.equal(report.verified[0].failures.length, 2);
  assert.equal(report.verified[0].evidence.recheck.source, 'review-41');
});

test('half-open window excludes later attempts from counts but later failures invalidate a pass', () => {
  const data = windowData();
  const job = data.jobs[0];
  job.failures[0].at = data.from;
  job.failures[1].at = data.until;
  const result = triage(data);
  assert.equal(result.failedAttempts, 2);
  assert.equal(result.verified.length, 0);
  assert.equal(result.outstanding[0].status, 'unknown');
});

test('missing fix, missing deployment, pending review and reproduced issue differ', () => {
  const data = windowData();
  const job = data.jobs[0];
  job.recheck.result = 'failed';
  const state = () => triage(data).outstanding[0].status;
  assert.equal(state(), 'reproduced');
  delete job.recheck;
  assert.equal(state(), 'pending-recheck');
  delete job.deployment;
  assert.equal(state(), 'unknown');
  job.fix = null;
  assert.equal(state(), 'needs-fix');
  delete job.fix;
  assert.equal(state(), 'unknown');
});

test('stale or unrelated deployment or review never counts as verification', () => {
  for (const change of [
    j => j.deployment.sha256 = 'c'.repeat(64),
    j => delete j.fix.sha256,
    j => delete j.recheck.sha256,
    j => j.deployment.environment = 'stage',
    j => j.deployment.service = 'web',
    j => j.deployment.revision = 'b'.repeat(40),
    j => j.deployment.at = j.failures[0].at,
    j => j.recheck.at = j.deployment.at,
    j => j.recheck.jobId = 'other',
    j => j.recheck.deploymentId = 'other',
    j => j.recheck.revision = 'c'.repeat(40)
  ]) {
    const data = windowData();
    change(data.jobs[0]);
    assert.equal(triage(data).outstanding[0].status, 'unknown');
  }
});

test('reject duplicate records, impossible dates, future observations and empty windows', () => {
  for (const change of [
    d => d.jobs.push(d.jobs[0]),
    d => d.jobs[0].failures.push(d.jobs[0].failures[0]),
    d => d.jobs[0].recheck.at = '2026-02-30T00:00:00Z',
    d => d.jobs[0].failures[0].at = '2027-01-01T00:00:00Z',
    d => d.until = d.from
  ]) {
    const data = windowData();
    change(data);
    assert.throws(() => triage(data), /Invalid/);
  }
});

test('readable output and uncertain delivery are independent facts', () => {
  const data = restart();
  const result = recovery(data);
  assert.equal(result.recoveryPoint, 'saved-report-42');
  assert.equal(result.next, 'reconcile-delivery-before-any-resend');
  assert.ok(result.stops.includes('reuse-saved-result-do-not-regenerate'));
  assert.equal(result.retryAuthorized, false);
  delete data.delivery;
  assert.equal(recovery(data).delivery, 'unknown');
});

test('interrupted jobs require evidence of a checkpoint and no sent delivery', () => {
  const data = restart();
  data.report.state = 'missing';
  data.delivery.state = 'not-sent';
  assert.equal(recovery(data).next, 'locate-checkpoint');
  data.execution.checkpoint = 'checkpoint-5';
  assert.equal(recovery(data).next, 'review-checkpoint-ownership-and-idempotency');
  data.delivery.state = 'delivered';
  assert.equal(recovery(data).next, 'already-delivered-do-not-resend');
  data.delivery.jobId = 'wrong';
  assert.throws(() => recovery(data), /Invalid/);
});

test('every combination has a next check and none authorizes a retry', () => {
  const data = restart();
  for (const report of ['readable', 'missing', 'unknown']) {
    for (const worker of ['active', 'interrupted', 'finished', 'unknown']) {
      for (const delivery of ['delivered', 'not-sent', 'unknown']) {
        data.report.state = report;
        data.execution.state = worker;
        data.delivery.state = delivery;
        const result = recovery(data);
        assert.ok(result.next);
        assert.equal(result.retryAuthorized, false);
      }
    }
  }
});

test('CLI supports checkout commands, rejects incorrect input and preserves the demo', () => {
  const cli = (...args) => spawnSync(process.execPath, [path('bin/agent-engineering-suite.mjs'), ...args], {encoding:'utf8'});
  assert.equal(JSON.parse(cli('incident', path('examples/ops/window.json')).stdout).affectedJobs, 2);
  assert.equal(JSON.parse(cli('recovery', path('examples/ops/restart.json')).stdout).retryAuthorized, false);
  assert.equal(cli('incident').status, 1);
  assert.equal(cli('incident', path('examples/ops/restart.json')).status, 1);
  assert.equal(cli('recovery', path('examples/ops/window.json')).status, 1);
  assert.equal(JSON.parse(cli('demo').stdout).structuralOnly, true);
  assert.match(cli('--help').stdout, /incident/);
});
