// Input is a redacted point-in-time export. All references are inert labels.
function check(ok, field) {
  if (!ok) throw Error('Invalid ' + field);
}
const label = value => typeof value === 'string' && value.length > 0 && value.trim() === value;
const revision = value => label(value) && /^[a-f0-9]{40}$/.test(value);

function time(value) {
  check(label(value) && /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\dZ$/.test(value), 'UTC time');
  const ms = Date.parse(value);
  check(Number.isFinite(ms) && new Date(ms).toISOString() === value.replace('Z', '.000Z'), 'UTC time');
  return ms;
}

function receipt(record, cutoff) {
  check(label(record?.source), 'source');
  const at = time(record.at);
  check(at <= cutoff, 'observation after snapshot');
  return at;
}

const followUp = {
  'needs-fix': 'Investigate the failed attempts and identify the fix owner.',
  'pending-deploy': 'Confirm the exact fixed revision on the affected service.',
  'pending-recheck': 'Recheck the original user outcome against the observed deployment.',
  'reproduced': 'Return the failing evidence to the fix owner.',
  'verified': 'Retain the supporting receipts for human closure.',
  'unknown': 'Reconcile revision, environment, service, timing and missing evidence.'
};

function disposition(job, lastFailure, cutoff) {
  const {fix, deployment, recheck} = job;
  if (!fix) return fix === null && !deployment && !recheck ? 'needs-fix' : 'unknown';
  const fixedAt = receipt(fix, cutoff);
  check(revision(fix.revision), 'fix revision');
  if (!deployment) return 'unknown';
  const observed = receipt(deployment, cutoff);
  if (observed < fixedAt || deployment.service !== job.service ||
      deployment.environment !== 'production' || deployment.revision !== fix.revision) return 'unknown';
  if (deployment.state === 'pending' && !recheck) return 'pending-deploy';
  if (deployment.state !== 'observed' || !label(deployment.id) ||
      !label(fix.sha256) || !/^[0-9a-f]{64}$/.test(fix.sha256) ||
      deployment.sha256 !== fix.sha256) return 'unknown';
  if (!recheck) return 'pending-recheck';
  const checked = receipt(recheck, cutoff);
  if (recheck.deploymentId !== deployment.id || recheck.revision !== fix.revision ||
      recheck.sha256 !== fix.sha256 || recheck.jobId !== job.id ||
      checked <= observed || checked <= lastFailure) return 'unknown';
  if (recheck.result === 'failed') return 'reproduced';
  if (recheck.result === 'passed') return 'verified';
  return 'unknown';
}

function reference(item) {
  if (!item) return null;
  return {source: item.source ?? null, revision: item.revision ?? null, sha256: item.sha256 ?? null, at: item.at ?? null};
}

export function triage(data) {
  check(data?.schemaVersion === 1 && Array.isArray(data.jobs), 'incident export');
  const from = time(data.from), until = time(data.until), cutoff = time(data.asOf);
  check(from < until && until <= cutoff, 'window');
  const report = {from: data.from, until: data.until, asOf: data.asOf,
    affectedJobs: 0, failedAttempts: 0, excludedTests: 0, unclassified: [], outstanding: [], verified: []};
  const jobs = new Set();
  for (const job of data.jobs) {
    check(label(job?.id) && !jobs.has(job.id), 'unique job ID');
    jobs.add(job.id);
    check(Array.isArray(job.failures), 'failure list');
    const attempts = new Set();
    const failures = [];
    let lastFailure = -Infinity;
    for (const row of job.failures) {
      check(label(row?.attemptId) && !attempts.has(row.attemptId), 'unique attempt ID within job');
      attempts.add(row.attemptId);
      const at = receipt(row, cutoff);
      lastFailure = Math.max(lastFailure, at);
      if (at >= from && at < until) failures.push({attemptId: row.attemptId, at: row.at, source: row.source});
    }
    if (!failures.length) continue;
    if (job.origin === 'test') { report.excludedTests++; continue; }
    if (job.origin !== 'production') {
      report.unclassified.push({id: job.id, failures});
      continue;
    }
    check(label(job.service), 'service');
    const status = disposition(job, lastFailure, cutoff);
    report.affectedJobs++;
    report.failedAttempts += failures.length;
    report[status === 'verified' ? 'verified' : 'outstanding'].push({
      id: job.id, service: job.service, status, failures, lastFailure: new Date(lastFailure).toISOString(),
      evidence: {fix: reference(job.fix), deployment: reference(job.deployment), recheck: reference(job.recheck)},
      next: followUp[status]
    });
  }
  return report;
}

export function recovery(data) {
  check(data?.schemaVersion === 1 && label(data.jobId), 'recovery snapshot');
  const cutoff = time(data.asOf);
  const {report, execution, delivery} = data;
  const states = [
    [report, ['readable', 'missing', 'unknown']],
    [execution, ['active', 'interrupted', 'finished', 'unknown']],
    [delivery, ['delivered', 'not-sent', 'unknown']]
  ];
  const evidence = [];
  for (const [record, allowed] of states) {
    if (record == null) continue;
    check(record.jobId === data.jobId && allowed.includes(record.state), 'job or observation state');
    receipt(record, cutoff);
    evidence.push({state: record.state, at: record.at, source: record.source});
  }
  const result = report?.state ?? 'unknown';
  const worker = execution?.state ?? 'unknown';
  const sent = delivery?.state ?? 'unknown';
  const readable = result === 'readable';
  const checkpoint = label(execution?.checkpoint) ? execution.checkpoint : null;
  const stops = [];
  if (sent === 'unknown') stops.push('reconcile-delivery-before-any-resend');
  if (sent === 'delivered') stops.push('already-delivered-do-not-resend');
  if (worker === 'active' || worker === 'unknown') stops.push('confirm-worker-ownership');
  if (readable) stops.push('reuse-saved-result-do-not-regenerate');
  if (result === 'unknown') stops.push('verify-result-storage');
  if (result === 'missing' && worker === 'finished') stops.push('investigate-missing-result');
  if (result === 'missing' && worker === 'interrupted' && !checkpoint) stops.push('locate-checkpoint');
  const handoff = worker === 'interrupted' && result === 'missing' && sent === 'not-sent' && !!checkpoint;
  return {jobId: data.jobId, asOf: data.asOf, result, worker, delivery: sent,
    recoveryPoint: readable ? report.source : checkpoint,
    next: handoff ? 'review-checkpoint-ownership-and-idempotency' : stops[0],
    stops, retryAuthorized: false, evidence};
}
