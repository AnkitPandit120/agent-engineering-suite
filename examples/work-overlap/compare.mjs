// Compare declarations only. No filesystem lookups, locks or GitHub operations.
function validPath(path) {
  return typeof path === 'string' && path.split('/').every(part =>
    part !== '.' && part !== '..' && /^[A-Za-z0-9._@+-]+$/.test(part)
  );
}

function validId(value) {
  return typeof value === 'string' && value.length > 0 && value.trim() === value;
}

export function compareScopes(left, right) {
  const pair = [left, right];
  const writers = pair.map(record => validId(record?.writer) ? record.writer : null);
  const unknown = reason => ({status: 'unknown', writers, reason});
  if (writers.includes(null) || writers[0] === writers[1]) return unknown('confirm-writers');
  if (!pair.every(record => record.confirmed === true)) return unknown('refresh-ownership');
  if (!validId(left.repository) || left.repository !== right.repository) return unknown('check-repository');
  if (typeof left.base !== 'string' || !/^[0-9a-f]{40}$/.test(left.base) ||
      left.base !== right.base) return unknown('check-base');

  const scopes = [];
  const canonical = new Map();
  for (const record of pair) {
    if (!Array.isArray(record.files) || !record.files.length) return unknown('declare-files');
    const files = new Set();
    for (const path of record.files) {
      if (!validPath(path)) return unknown('check-path');
      const key = path.toLowerCase();
      if (canonical.has(key) && canonical.get(key) !== path) return unknown('check-case');
      canonical.set(key, path);
      files.add(path);
    }
    scopes.push(files);
  }
  // A path cannot be both a file and a directory at the same revision.
  for (const key of canonical.keys()) {
    for (let i = key.indexOf('/'); i >= 0; i = key.indexOf('/', i + 1)) {
      if (canonical.has(key.slice(0, i))) return unknown('check-path');
    }
  }
  const [a, b] = scopes;
  const shared = [...a].filter(path => b.has(path)).sort();
  const exclusive = [
    [...a].filter(path => !b.has(path)).sort(),
    [...b].filter(path => !a.has(path)).sort()
  ];
  return {status: shared.length ? 'overlap' : 'disjoint', writers, shared, exclusive};
}
