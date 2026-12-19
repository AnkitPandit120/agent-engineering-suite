// Offline comparison only. Sources are opaque references, never fetched or executed.
function requireField(condition, field) {
  if (!condition) throw new Error('Invalid ' + field);
}

const text = value => typeof value === 'string' && value.length > 0 && value.trim() === value;
function timestamp(value) {
  requireField(text(value) && /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\dZ$/.test(value), 'UTC timestamp');
  const time = Date.parse(value);
  requireField(Number.isFinite(time) && new Date(time).toISOString() === value.replace('Z', '.000Z'), 'UTC timestamp');
  return time;
}

function checkIdentity(record) {
  requireField(text(record?.revision) && /^[0-9a-f]{40}$/.test(record.revision), 'revision');
  requireField(record.sha256 === null || (text(record.sha256) && /^[0-9a-f]{64}$/.test(record.sha256)), 'sha256');
  requireField(text(record.source), 'source');
}

function binding(target, record) {
  checkIdentity(record);
  if (record.revision !== target.revision) return 'different-revision';
  if (!target.sha256 || !record.sha256) return 'digest-unknown';
  return record.sha256 === target.sha256 ? 'match' : 'different-artifact';
}

function reviewDecision(decision, target, runs) {
  if (decision === null) return {status: 'unrecorded'};
  const identity = binding(target, decision);
  requireField(text(decision.reviewer) && text(decision.reason) && text(decision.runId) &&
    ['accept', 'hold'].includes(decision.verdict), 'decision');
  const run = runs.find(item => item.id === decision.runId);
  let status = identity;
  if (identity === 'match') {
    if (!run) status = 'missing-run';
    else if (run.binding !== 'match') status = 'unbound-run';
    else if (decision.verdict === 'accept' && run.result !== 'pass') status = 'needs-review';
    else status = 'linked';
  }
  return {status, verdict: decision.verdict, reviewer: decision.reviewer,
    reason: decision.reason, source: decision.source, runId: decision.runId};
}

const nextStep = {
  'not-observed': 'Obtain a receipt from this process in the named environment.',
  stale: 'Refresh this process receipt before drawing a conclusion.',
  'different-revision': 'Compare the active process revision with the intended revision.',
  'different-artifact': 'Compare the running artifact digest with the reviewed build receipt.',
  'digest-unknown': 'Find both artifact digests for this revision.',
  match: 'Check the user-visible outcome separately.'
};

function inventory(runtime, target) {
  const asOf = timestamp(runtime?.asOf);
  requireField(text(runtime.environment), 'environment');
  requireField(Number.isSafeInteger(runtime.maxAgeSeconds) && runtime.maxAgeSeconds > 0, 'maxAgeSeconds');
  requireField(Array.isArray(runtime.services) && runtime.services.length > 0 &&
    runtime.services.every(text) && new Set(runtime.services).size === runtime.services.length, 'services');
  requireField(Array.isArray(runtime.observations), 'observations');
  const seen = new Map();
  for (const row of runtime.observations) {
    requireField(row?.environment === runtime.environment && runtime.services.includes(row.service) &&
      !seen.has(row.service), 'service or environment');
    const age = asOf - timestamp(row.observedAt);
    requireField(age >= 0, 'future observation');
    const identity = binding(target, row);
    const status = age / 1000 > runtime.maxAgeSeconds ? 'stale' : identity;
    seen.set(row.service, {status, binding: identity, revision: row.revision,
      sha256: row.sha256, observedAt: row.observedAt, source: row.source});
  }
  return runtime.services.map(service => {
    const observation = seen.get(service) ?? {status: 'not-observed'};
    return {service, ...observation, next: nextStep[observation.status]};
  });
}

function nextReview(runs, decision) {
  if (!runs.some(run => run.binding === 'match' && run.result === 'pass')) {
    return 'Obtain a passing Stage receipt for this exact revision and artifact.';
  }
  if (decision.status !== 'linked') return 'Reconcile the decision with a specific matching run.';
  if (decision.verdict === 'hold') return 'Check the recorded hold with the reviewer.';
  return 'Review failed attempts and verify the running services separately.';
}

export function review(input) {
  requireField(input?.schemaVersion === 1, 'schemaVersion');
  const {target, stage, decision, runtime} = input;
  checkIdentity(target);
  requireField(Array.isArray(stage), 'stage');
  const ids = new Set();
  const runs = stage.map(run => {
    const identity = binding(target, run);
    requireField(text(run.id) && !ids.has(run.id), 'unique run id');
    ids.add(run.id);
    requireField(['pass', 'fail', 'unrated'].includes(run.result), 'stage result');
    requireField(text(run.summary), 'stage summary');
    return {id: run.id, revision: run.revision, sha256: run.sha256, source: run.source,
      binding: identity, result: run.result, summary: run.summary};
  });
  const reviewed = reviewDecision(decision, target, runs);
  return {
    target: {revision: target.revision, sha256: target.sha256, source: target.source},
    stage: runs,
    recheck: nextReview(runs, reviewed),
    decision: reviewed,
    runtime: {environment: runtime?.environment, asOf: runtime?.asOf, maxAgeSeconds: runtime?.maxAgeSeconds,
      services: inventory(runtime, target)}
  };
}
