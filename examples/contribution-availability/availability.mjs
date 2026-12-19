// Compare normalized declarations in a single-repository snapshot, never raw comments.
const number = n => Number.isSafeInteger(n) && n > 0;
function actor(value) {
  if (typeof value !== 'string' || !value || value.trim() !== value) throw Error('Invalid participant');
  return value.toLowerCase();
}

function classify(issue) {
  const {assignees, events, openPRs} = issue;
  if (![assignees, events, openPRs].every(Array.isArray)) throw Error('Incomplete issue structure');
  const reasons = new Set();
  if (issue.complete !== true) reasons.add('incomplete-snapshot');
  if (issue.stale === true) reasons.add('stale-claim');
  else if (issue.stale !== false) reasons.add('freshness-unconfirmed');

  const assigned = new Set(assignees.map(actor));
  const owners = new Set();
  const returned = new Set();
  const comments = new Set();
  const history = [];
  for (const event of events) {
    if (!number(event?.comment) || comments.has(event.comment)) throw Error('Invalid or duplicate comment');
    comments.add(event.comment);
    const who = actor(event.author);
    history.push({comment: event.comment, author: who, action: event.action});
    if (event.action === 'claim') {
      owners.add(who);
      returned.delete(who);
    } else if (event.action === 'handback') {
      if (!owners.delete(who)) reasons.add('unmatched-handback');
      returned.add(who);
    } else if (event.action === 'unclear') {
      reasons.add('ambiguous-comment');
    } else {
      throw Error('Unknown event');
    }
  }
  const pulls = new Map();
  for (const pr of openPRs) {
    if (!number(pr?.number) || pulls.has(pr.number)) throw Error('Invalid or duplicate pull request');
    pulls.set(pr.number, actor(pr.author));
  }
  const active = new Set([...assigned, ...owners]);
  if (active.size > 1) reasons.add('multiple-owners');
  if ([...returned].some(who => assigned.has(who))) reasons.add('assignment-after-handback');
  for (const who of pulls.values()) {
    if (!active.has(who) || returned.has(who)) reasons.add('unresolved-open-pr');
  }
  let status = 'available';
  if (reasons.size) status = 'confirm';
  else if (active.size) status = 'active';
  else if (returned.size) status = 'handed-back';

  return {
    issue: issue.number, status, reasons: [...reasons],
    assignees: [...assigned], history,
    openPRs: [...pulls].map(([number, author]) => ({number, author})),
    checkWith: [...new Set([...active, ...returned, ...pulls.values(), ...history.map(item => item.author)])]
  };
}

export function availability(snapshot) {
  if (snapshot?.schemaVersion !== 1 || !Array.isArray(snapshot.issues)) throw Error('Invalid snapshot');
  const seen = new Set();
  const counts = {available: 0, active: 0, confirm: 0, 'handed-back': 0};
  const issues = snapshot.issues.map(issue => {
    if (!number(issue?.number) || seen.has(issue.number)) throw Error('Invalid or duplicate issue');
    seen.add(issue.number);
    const result = classify(issue);
    counts[result.status]++;
    return result;
  });
  return {counts, issues};
}
