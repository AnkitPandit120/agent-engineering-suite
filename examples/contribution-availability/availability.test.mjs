import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {availability} from './availability.mjs';

const sample = () => JSON.parse(readFileSync(new URL('sample.json', import.meta.url), 'utf8'));
const one = issue => availability({schemaVersion: 1, issues: [issue]}).issues[0];

test('only the untouched complete issue is available', () => {
  const snapshot = sample();
  const before = structuredClone(snapshot);
  const view = availability(snapshot);
  assert.deepEqual(snapshot, before);
  assert.deepEqual(view.counts, {available: 1, active: 1, confirm: 1, 'handed-back': 1});
  assert.equal(view.issues[1].status, 'active');
  assert.equal(view.issues[1].history[0].comment, 201);
  assert.equal(view.issues[1].openPRs[0].number, 301);
  assert.deepEqual(view.issues[2].checkWith, ['writer-b', 'writer-a']);
});

test('an open pull without a current matching owner requires confirmation', () => {
  const [, active,, returned] = sample().issues;
  active.events = [];
  assert.equal(one(active).status, 'confirm');
  returned.openPRs = [{number: 19, author: 'writer-c'}];
  assert.deepEqual(one(returned).reasons, ['unresolved-open-pr']);
});

test('one author cannot return another author’s claim', () => {
  const [, active] = sample().issues;
  active.events.push({comment: 2, author: 'other', action: 'handback'});
  assert.deepEqual(one(active).reasons, ['unmatched-handback']);
});

test('assignment and comment ownership are independent and case insensitive', () => {
  const [free, active,, returned] = sample().issues;
  free.assignees = ['Writer-A'];
  active.assignees = ['Writer-A'];
  assert.equal(one(free).status, 'active');
  assert.equal(one(active).status, 'active');
  returned.assignees = ['writer-c'];
  assert.equal(one(returned).status, 'confirm');
});

test('a fresh claim after an explicit handback can become active', () => {
  const returned = sample().issues[3];
  returned.events.push({comment: 300, author: 'writer-d', action: 'claim'});
  assert.equal(one(returned).status, 'active');
});

test('stale, ambiguous or incomplete activities cannot free work', () => {
  const [free, active] = sample().issues;
  assert.equal(one({...active, stale: true}).status, 'confirm');
  assert.equal(one({...free, complete: false}).status, 'confirm');
  assert.equal(one({...free, stale: null}).status, 'confirm');
  free.events.push({comment: 2, author: 'a', action: 'unclear'});
  assert.equal(one(free).status, 'confirm');
});

test('duplicate records and malformed activity stop the report', () => {
  const snapshot = sample();
  snapshot.issues.push(snapshot.issues[0]);
  assert.throws(() => availability(snapshot), /duplicate/);
  const active = snapshot.issues[1];
  active.events.push(active.events[0]);
  assert.throws(() => one(active), /duplicate/);
  assert.throws(() => one({...active, events: null}), /Incomplete/);
});
