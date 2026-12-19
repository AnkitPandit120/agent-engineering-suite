import assert from 'node:assert/strict';
import test from 'node:test';
import {compareScopes} from './compare.mjs';

const left = Object.freeze({
  repository: 'example/reports', writer: 'A', confirmed: true, base: 'a'.repeat(40),
  files: Object.freeze(['src/store.mts', 'tests/date.test.mts'])
});
const right = {...left, writer: 'B', files: ['docs/export.md', 'src/store.mts', 'src/store.mts']};

test('identify both writers, the overlap and the other declared paths', () => {
  assert.deepEqual(compareScopes(left, right), {
    status: 'overlap', writers: ['A', 'B'], shared: ['src/store.mts'],
    exclusive: [['tests/date.test.mts'], ['docs/export.md']]
  });
});

test('a shared directory alone is not an overlapping file', () => {
  const report = compareScopes(left, {...right, files: ['src/export.mts']});
  assert.equal(report.status, 'disjoint');
  assert.deepEqual(report.shared, []);
});

test('insufficient or ambiguous information never produces an independent work list', () => {
  for (const change of [
    {repository: 'other/project'}, {base: 'b'.repeat(40)}, {writer: 'A'}, {writer: ''},
    {confirmed: false}, {files: undefined}, {files: []}, {files: ['../a']},
    {files: ['src/STORE.mts']}, {files: ['src/*']}, {files: ['/absolute']}, {files: ['src']}
  ]) {
    const result = compareScopes(left, {...right, ...change});
    assert.equal(result.status, 'unknown');
    assert.ok(result.reason);
    assert.ok(!('exclusive' in result));
  }
  assert.equal(compareScopes(null, right).status, 'unknown');
  assert.equal(compareScopes({...left, base: 'main'}, {...right, base: 'main'}).status, 'unknown');
});
