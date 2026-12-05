// End-to-end flow against an in-memory fake of Jira REST and Forge KVS.
// Run with: node --experimental-test-module-mocks --test test/*.test.js
import test, { mock } from 'node:test';
import assert from 'node:assert/strict';

const DAY = 86400000;
const NOW = Date.now();

// ---- fake Jira ----
const jiraState = {
  users: { u1: { accountId: 'u1', displayName: 'Ana', timeZone: 'Asia/Taipei' }, u2: { accountId: 'u2', displayName: 'Bao', timeZone: 'Europe/Berlin' } },
  issues: {},
  comments: {},
  posted: [],
};
function addIssue(id, key, done = false, doneAt) {
  jiraState.issues[id] = {
    id,
    key,
    fields: {
      summary: `Summary of ${key}`,
      project: { key: key.split('-')[0] },
      status: { name: done ? 'Done' : 'In Progress', statusCategory: { key: done ? 'done' : 'indeterminate' } },
      resolutiondate: doneAt ? new Date(doneAt).toISOString() : null,
    },
  };
  jiraState.comments[id] ||= [];
}
function para(text) {
  return { type: 'doc', version: 1, content: [{ type: 'paragraph', content: [{ type: 'text', text }] }] };
}
function addComment(issueId, cid, author, text, created) {
  const c = { id: cid, author: { accountId: author, accountType: 'atlassian' }, body: para(text), created: new Date(created).toISOString() };
  jiraState.comments[issueId].push(c);
  return c;
}
const findIssue = (idOrKey) => Object.values(jiraState.issues).find((i) => i.id === idOrKey || i.key === idOrKey);
const ok = (body) => ({ ok: true, status: 200, json: async () => body, text: async () => JSON.stringify(body) });
const notFound = () => ({ ok: false, status: 404, json: async () => ({}), text: async () => 'not found' });

async function requestJira(path, opts = {}) {
  const url = new URL(path, 'https://x');
  const p = url.pathname;
  let m;
  if ((m = p.match(/^\/rest\/api\/3\/issue\/([^/]+)\/comment\/([^/]+)$/))) {
    return ok(jiraState.comments[findIssue(m[1]).id].find((c) => c.id === m[2]));
  }
  if ((m = p.match(/^\/rest\/api\/3\/issue\/([^/]+)\/comment$/))) {
    const issue = findIssue(m[1]);
    if (opts.method === 'POST') {
      jiraState.posted.push({ issue: issue.key, body: JSON.parse(opts.body).body });
      return ok({ id: 'new' });
    }
    return ok({ comments: jiraState.comments[issue.id] });
  }
  if ((m = p.match(/^\/rest\/api\/3\/issue\/([^/]+)$/))) {
    const i = findIssue(m[1]);
    return i ? ok(i) : notFound();
  }
  if (p === '/rest/api/3/user') return ok(jiraState.users[url.searchParams.get('accountId')]);
  if (p === '/rest/api/3/user/permission/search') {
    const id = url.searchParams.get('accountId');
    return ok(id === 'stranger' ? [] : [{ accountId: id }]);
  }
  if (p === '/rest/api/3/search/jql') {
    const { jql } = JSON.parse(opts.body);
    const proj = /project = "([^"]+)"/.exec(jql)[1];
    return ok({ issues: Object.values(jiraState.issues).filter((i) => i.fields.project.key === proj) });
  }
  throw new Error(`unmocked ${p}`);
}

mock.module('@forge/api', {
  defaultExport: { asApp: () => ({ requestJira }), asUser: () => ({ requestJira }) },
  namedExports: { route: (s, ...v) => s.reduce((a, str, i) => a + str + (i < v.length ? encodeURIComponent(v[i]) : ''), '') },
});

// ---- fake KVS with index queries ----
const rows = new Map();
const plain = new Map();
const INDEX = { 'by-issue': ['issueId', 'createdAt'], 'by-project-due': ['projectKey', 'dueAt'], 'by-owner-due': ['ownerId', 'dueAt'], 'by-status-due': ['status', 'dueAt'] };
function queryBuilder() {
  const st = {};
  const b = {
    index(name, { partition }) {
      st.index = name;
      st.partition = partition[0];
      return b;
    },
    where(c) {
      st.where = c;
      return b;
    },
    sort(s) {
      st.sort = s;
      return b;
    },
    cursor() {
      return b;
    },
    limit() {
      return b;
    },
    async getMany() {
      const [part, range] = INDEX[st.index];
      let list = [...rows.values()].filter((v) => String(v[part]) === String(st.partition));
      if (st.where) {
        const w = st.where;
        list = list.filter((v) => (w.condition === 'LESS_THAN' ? v[range] < w.values[0] : w.condition === 'BETWEEN' ? v[range] >= w.values[0] && v[range] <= w.values[1] : true));
      }
      list.sort((a, b2) => a[range] - b2[range]);
      return { results: list.map((v) => ({ key: v.id, value: structuredClone(v) })) };
    },
  };
  return b;
}
const kvs = {
  entity: () => ({
    get: async (k) => (rows.has(k) ? structuredClone(rows.get(k)) : undefined),
    set: async (k, v, o) => {
      if (o?.keyPolicy === 'FAIL_IF_EXISTS' && rows.has(k)) throw new Error('exists');
      rows.set(k, structuredClone(v));
    },
    delete: async (k) => rows.delete(k),
    query: () => queryBuilder(),
  }),
  get: async (k) => plain.get(k),
  set: async (k, v) => plain.set(k, v),
};
const realConditions = await import('@forge/kvs').then((m) => m.WhereConditions);
mock.module('@forge/kvs', { defaultExport: kvs, namedExports: { WhereConditions: realConditions } });
mock.module('@forge/resolver', {
  defaultExport: class {
    constructor() {
      this.defs = {};
    }
    define(k, f) {
      this.defs[k] = f;
    }
    getDefinitions() {
      return this.defs;
    }
  },
});

const app = await import('../src/index.js');

test('comment trigger records a promise, issue done settles it as kept', async () => {
  addIssue('10', 'SHOP-1');
  addComment('10', 'c1', 'u1', "Thanks! I'll fix the checkout bug by tomorrow EOD.", NOW - 3600000);
  await app.onComment({ issue: { id: '10' }, comment: { id: 'c1', author: { accountType: 'atlassian' } } });
  let list = await app.actionListPromises({ issueKey: 'SHOP-1' }, { principal: { accountId: 'u1' } });
  assert.equal(list.ok, true);
  assert.equal(list.count, 1);
  assert.equal(list.promises[0].status, 'open');
  assert.equal(list.promises[0].ownerAccountId, 'u1');

  // Same comment again (retry) must not duplicate
  await app.onComment({ issue: { id: '10' }, comment: { id: 'c1', author: { accountType: 'atlassian' } } });
  list = await app.actionListPromises({ issueKey: 'SHOP-1', status: 'all' }, { principal: { accountId: 'u1' } });
  assert.equal(list.count, 1);

  addIssue('10', 'SHOP-1', true, NOW);
  await app.onIssueUpdated({ issue: { id: '10' }, changelog: { items: [{ field: 'status' }] } });
  list = await app.actionListPromises({ issueKey: 'SHOP-1', status: 'all' }, { principal: { accountId: 'u1' } });
  assert.equal(list.promises[0].status, 'kept');
});

test('backfill finds past promises; missed ones become late; health reports them', async () => {
  addIssue('20', 'SHOP-2');
  addComment('20', 'c2', 'u2', 'ETA Friday, we will have the API ready by then.', NOW - 20 * DAY);
  addIssue('21', 'SHOP-3', true, NOW - 15 * DAY);
  addComment('21', 'c3', 'u2', "I'll ship the banner by Dec 31.", NOW - 18 * DAY);
  const r = await app.actionScanProject({ projectKey: 'SHOP' }, { principal: { accountId: 'u1' } });
  assert.equal(r.ok, true);
  assert.ok(r.promisesAdded >= 2, JSON.stringify(r));
  const h = await app.actionProjectHealth({ projectKey: 'shop' }, { principal: { accountId: 'u1' } });
  assert.equal(h.ok, true);
  assert.equal(h.counts.late, 1);
  assert.ok(h.counts.kept >= 2);
});

test('only the owner can renegotiate; renegotiation posts a note and creates a follow-up', async () => {
  addIssue('30', 'SHOP-4');
  addComment('30', 'c4', 'u1', 'I will deliver the copy deck by next Friday.', NOW - 3600000);
  await app.onComment({ issue: { id: '30' }, comment: { id: 'c4' } });
  const { promises } = await app.actionListPromises({ issueKey: 'SHOP-4' }, { principal: { accountId: 'u1' } });
  const id = promises[0].id;
  const denied = await app.actionRenegotiate({ promiseId: id, newDueDate: 'in 3 weeks' }, { principal: { accountId: 'u2' } });
  assert.equal(denied.ok, false);
  const before = jiraState.posted.length;
  const moved = await app.actionRenegotiate({ promiseId: id, newDueDate: 'in 3 weeks', reason: 'Waiting on legal' }, { principal: { accountId: 'u1' } });
  assert.equal(moved.ok, true, JSON.stringify(moved));
  assert.equal(jiraState.posted.length, before + 1);
  const all = await app.actionListPromises({ issueKey: 'SHOP-4', status: 'all' }, { principal: { accountId: 'u1' } });
  assert.deepEqual(all.promises.map((p) => p.status).sort(), ['open', 'renegotiated']);
});

test('strangers without project access get nothing', async () => {
  const r = await app.actionProjectHealth({ projectKey: 'SHOP' }, { principal: { accountId: 'stranger' } });
  assert.equal(r.ok, false);
});

test('hourly sweep sends one heads-up before the due date', async () => {
  addIssue('40', 'SHOP-5');
  addComment('40', 'c5', 'u1', 'I will send the invoice in 5 hours.', NOW - 60000);
  await app.onComment({ issue: { id: '40' }, comment: { id: 'c5' } });
  const before = jiraState.posted.length;
  await app.onSchedule();
  await app.onSchedule();
  const mine = jiraState.posted.slice(before).filter((x) => x.issue === 'SHOP-5');
  assert.equal(mine.length, 1);
  assert.equal(JSON.stringify(mine[0].body).includes('heads-up'), true);
});

test('record a promise from chat', async () => {
  addIssue('50', 'SHOP-6');
  const r = await app.actionRecordPromise({ issueKey: 'SHOP-6', promise: "I'll review the PR by Thursday" }, { principal: { accountId: 'u2' } });
  assert.equal(r.ok, true, JSON.stringify(r));
  const mine = await app.actionListPromises({ projectKey: 'SHOP', owner: 'me' }, { principal: { accountId: 'u2' } });
  assert.ok(mine.promises.some((p) => p.issueKey === 'SHOP-6'));
});

// Regression (2026-11-29): asking Rovo about the PROJECT while an issue page was open
// returned only that issue's promise, because context issueKey overrode projectKey.
test('project question asked from an issue page lists the whole project', async () => {
  const r = await app.actionListPromises(
    { projectKey: 'SHOP', status: 'all', context: { jira: { issueKey: 'SHOP-6' } } },
    { principal: { accountId: 'u2' } }
  );
  assert.equal(r.ok, true, JSON.stringify(r));
  const keys = new Set(r.promises.map((p) => p.issueKey));
  assert.ok(keys.size > 1, `expected several issues, got ${[...keys]}`);
});

// Regression (2026-12-04): "Scan last 60 days" turned the app's own heads-up comments
// (which quote the promise) into new promises owned by the app ("Kept has 3 promises").
test("backfill ignores the app's own comments and removes promises made from them earlier", async () => {
  addIssue('60', 'APPX-1');
  addComment('60', 'c6', 'u1', 'I will update the pricing page by tomorrow.', NOW - 3600000);
  const appComment = addComment('60', 'c7', 'kept-app', 'Friendly heads-up: this promise is due in 5 hours. "I will update the pricing page by tomorrow."', NOW - 60000);
  appComment.author.accountType = 'app';
  // A stale record an older version created from the app comment
  rows.set('stale', { id: 'stale', issueId: '60', issueKey: 'APPX-1', projectKey: 'APPX', commentId: 'c7', authorId: 'kept-app', ownerId: 'kept-app', sentence: 'x', when: 'tomorrow', dueAt: NOW + 3 * 3600000, createdAt: NOW - 60000, status: 'open', history: [] });
  const r = await app.actionScanProject({ projectKey: 'APPX' }, { principal: { accountId: 'u1' } });
  assert.equal(r.ok, true, JSON.stringify(r));
  const all = await app.actionListPromises({ projectKey: 'APPX', status: 'all' }, { principal: { accountId: 'u1' } });
  assert.equal(all.count, 1, JSON.stringify(all.promises));
  assert.equal(all.promises[0].ownerAccountId, 'u1');
});
test('promises remember the promiser time zone; rescan fills it in for old records', async () => {
  addIssue('70', 'TZ-1');
  addComment('70', 'c8', 'u2', 'I will ship the export fix by Thursday.', NOW - 3600000);
  await app.onComment({ issue: { id: '70' }, comment: { id: 'c8' } });
  const [p] = [...rows.values()].filter((r) => r.issueId === '70');
  assert.equal(p.tz, 'Europe/Berlin');
  // Simulate a record saved before tz existed
  rows.set(p.id, { ...p, tz: undefined });
  await app.actionScanProject({ projectKey: 'TZ' }, { principal: { accountId: 'u2' } });
  assert.equal(rows.get(p.id).tz, 'Europe/Berlin');
});
test('rescan re-derives untouched promises after a time-zone change, but leaves moved ones alone', async () => {
  addIssue('80', 'TZB-1');
  addComment('80', 'c9', 'u1', 'I will send the draft by Thursday.', NOW - 3600000);
  addComment('80', 'c10', 'u1', 'I will review the copy by Friday.', NOW - 3600000);
  jiraState.users.u1.timeZone = 'America/New_York';
  await app.actionScanProject({ projectKey: 'TZB' }, { principal: { accountId: 'u1' } });
  const byComment = (cid) => [...rows.values()].find((r) => r.commentId === cid && !r.renegotiatedFrom);
  const before = byComment('c9').dueAt;
  // c10 gets moved by its owner, so it must not be re-derived later
  await app.actionRenegotiate({ promiseId: byComment('c10').id, newDueDate: 'in 3 weeks' }, { principal: { accountId: 'u1' } });
  const movedDue = byComment('c10').dueAt;
  jiraState.users.u1.timeZone = 'Asia/Taipei';
  await app.actionScanProject({ projectKey: 'TZB' }, { principal: { accountId: 'u1' } });
  assert.equal(byComment('c9').tz, 'Asia/Taipei');
  assert.equal(before - byComment('c9').dueAt, 13 * 3600000, 'end of Thursday moves 13h earlier from New York to Taipei');
  assert.equal(byComment('c10').dueAt, movedDue);
  assert.equal(byComment('c10').status, 'renegotiated');
});

test('deleting a comment removes all promises made in it, including moved ones', async () => {
  addIssue('90', 'DEL-1');
  addComment('90', 'c11', 'u1', 'I will fix the footer by Friday.', NOW - 3600000);
  await app.onComment({ issue: { id: '90' }, comment: { id: 'c11' } });
  const p = [...rows.values()].find((r) => r.commentId === 'c11');
  await app.actionRenegotiate({ promiseId: p.id, newDueDate: 'in 3 weeks' }, { principal: { accountId: 'u1' } });
  assert.equal([...rows.values()].filter((r) => r.commentId === 'c11').length, 2);
  await app.onCommentDeleted({ issue: { id: '90' }, comment: { id: 'c11' } });
  assert.equal([...rows.values()].filter((r) => r.commentId === 'c11').length, 0);
});