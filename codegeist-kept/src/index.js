import Resolver from '@forge/resolver';
import * as core from './core.js';
import * as jira from './jira.js';
import * as store from './store.js';
import { STATUS, stats } from './detect.js';

// ---------------------------------------------------------------------------
// Product event triggers
// ---------------------------------------------------------------------------

/** avi:jira:commented:issue — read the new comment and store any promise in it. */
export async function onComment(event) {
  try {
    const issueId = event.issue?.id;
    const commentId = event.comment?.id;
    if (!issueId || !commentId) return;
    // Ignore the app's own comments (reminders, renegotiation notes).
    if (event.comment?.author?.accountType === 'app') return;
    const [issue, comment] = await Promise.all([jira.getIssue(issueId), jira.getComment(issueId, commentId)]);
    if (comment.author?.accountType === 'app') return;
    const added = await core.ingestComment(issue, comment);
    console.log(`onComment ${issue.key}/${commentId}: recorded ${added.length} promise(s)`);
  } catch (e) {
    console.error('onComment failed', e.message);
  }
}

/** avi:jira:updated:issue — when status changes, settle promises (kept / kept late / re-opened). */
export async function onIssueUpdated(event) {
  try {
    const items = event.changelog?.items || [];
    if (!items.some((i) => i.field === 'status' || i.fieldId === 'status' || i.field === 'resolution')) return;
    await core.refreshIssue(event.issue.id);
  } catch (e) {
    console.error('onIssueUpdated failed', e.message);
  }
}

/** avi:jira:deleted:comment — a deleted comment takes its promises with it. */
export async function onCommentDeleted(event) {
  try {
    const issueId = String(event.issue?.id || '');
    const commentId = String(event.comment?.id || '');
    if (!issueId || !commentId) return;
    const promises = await store.byIssue(issueId);
    for (const p of promises) {
      // A deleted comment takes every promise made in it (and their follow-ups) with it.
      if (p.commentId === commentId) await store.deletePromise(p.id);
    }
  } catch (e) {
    console.error('onCommentDeleted failed', e.message);
  }
}

/** Hourly scheduled trigger. */
export async function onSchedule() {
  const r = await core.sweep();
  console.log('sweep', JSON.stringify(r));
  return { statusCode: 204 };
}

// ---------------------------------------------------------------------------
// Resolver for the Jira UI (issue panel + project page)
// ---------------------------------------------------------------------------
const resolver = new Resolver();

async function assertProjectAccess(accountId, projectKey) {
  if (!(await jira.userCanBrowse(accountId, projectKey))) throw new Error('You do not have access to this project');
}

async function loadOwned(promiseId, accountId) {
  const p = await store.getPromise(promiseId);
  if (!p) throw new Error('Promise not found');
  await assertProjectAccess(accountId, p.projectKey);
  return p;
}

resolver.define('issuePromises', async ({ context }) => {
  const issue = context.extension?.issue;
  const promises = await core.refreshIssue(issue.id);
  return {
    me: context.accountId,
    promises: promises.sort((a, b) => a.dueAt - b.dueAt),
    stats: stats(promises),
  };
});

resolver.define('scanIssue', async ({ context }) => {
  const r = await core.scanIssue(context.extension.issue.id);
  return { added: r.added };
});

resolver.define('projectBoard', async ({ context }) => {
  const projectKey = context.extension?.project?.key;
  const h = await core.projectHealth(projectKey);
  const settings = await store.getSettings(projectKey);
  return { me: context.accountId, projectKey, stats: h.stats, promises: h.all, overloaded: h.overloaded, settings };
});

resolver.define('scanProject', async ({ context, payload }) => {
  const projectKey = context.extension?.project?.key;
  return core.scanProject(projectKey, payload?.days || 60);
});

resolver.define('saveSettings', async ({ context, payload }) => {
  const projectKey = context.extension?.project?.key;
  return store.setSettings(projectKey, { reminders: !!payload.reminders });
});

resolver.define('setStatus', async ({ context, payload }) => {
  const p = await loadOwned(payload.id, context.accountId);
  if (p.ownerId !== context.accountId && p.authorId !== context.accountId) throw new Error('Only the person who made the promise can change it');
  return core.setStatus(payload.id, payload.status, context.accountId, payload.note);
});

resolver.define('renegotiate', async ({ context, payload }) => {
  await loadOwned(payload.id, context.accountId);
  return core.renegotiate(payload.id, payload.when, payload.reason, context.accountId);
});

export const handler = resolver.getDefinitions();

// ---------------------------------------------------------------------------
// Rovo actions (also exposed as MCP tools via the rovo:mcp module)
// ---------------------------------------------------------------------------

function callerId(payload, context) {
  return context?.principal?.accountId || context?.accountId || payload?.context?.accountId || payload?.context?.principal?.accountId;
}

function contextProject(payload) {
  const ctx = payload?.context?.jira || {};
  return payload?.projectKey || ctx.projectKey || (ctx.issueKey ? ctx.issueKey.split('-')[0] : undefined);
}

function fail(message) {
  return { ok: false, error: message };
}

async function guard(payload, context, projectKey, fn) {
  const me = callerId(payload, context);
  if (!me) return fail('No user context. Please call this action as a signed-in user.');
  if (!projectKey) return fail('Please tell me which Jira project (project key, e.g. "SHOP").');
  const key = String(projectKey).toUpperCase().trim();
  if (!(await jira.userCanBrowse(me, key))) return fail(`You do not have access to project ${key}, or it does not exist.`);
  try {
    return await fn(me, key);
  } catch (e) {
    return fail(e.message);
  }
}

/** GET: promise health of a project. */
export async function actionProjectHealth(payload, context) {
  return guard(payload, context, contextProject(payload), async (me, key) => {
    const h = await core.projectHealth(key);
    return {
      ok: true,
      projectKey: key,
      reliabilityPercent: h.stats.reliability,
      counts: { open: h.stats.open, dueWithin48h: h.stats.dueSoon, late: h.stats.late, kept: h.stats.kept, keptLate: h.stats.keptLate, renegotiatedEarly: h.stats.renegotiated },
      late: h.late.slice(0, 15),
      dueSoon: h.dueSoon.slice(0, 15),
      hedgedOpen: h.hedgedOpen.slice(0, 10),
      overloadedPeople: h.overloaded,
      howReliabilityWorks: 'Kept on time and renegotiated-before-due count as reliable; late or missed-then-reset count against.',
    };
  });
}

/** GET: list promises, filtered. */
export async function actionListPromises(payload, context) {
  // An explicit projectKey means a project-wide question, even when Rovo was opened on an issue page.
  const issueKey = payload?.issueKey || (payload?.projectKey ? undefined : payload?.context?.jira?.issueKey);
  const projectKey = contextProject(payload) || (issueKey ? String(issueKey).split('-')[0] : undefined);
  return guard(payload, context, projectKey, async (me, key) => {
    let list;
    if (issueKey) {
      const issue = await jira.getIssue(issueKey);
      list = await core.refreshIssue(issue.id, issue);
    } else {
      list = await store.byProject(key);
    }
    const owner = payload?.owner === 'me' || payload?.mine === true ? me : payload?.ownerAccountId;
    if (owner) list = list.filter((p) => p.ownerId === owner);
    const status = (payload?.status || 'active').toLowerCase();
    if (status === 'active') list = list.filter((p) => p.status === STATUS.OPEN || p.status === STATUS.LATE);
    else if (status !== 'all') list = list.filter((p) => p.status === status);
    const days = Number(payload?.dueWithinDays);
    if (days > 0) list = list.filter((p) => p.dueAt - Date.now() <= days * 86400000);
    return { ok: true, projectKey: key, count: list.length, promises: list.slice(0, 40).map((p) => core.present(p)) };
  });
}

/** UPDATE: owner moves the due date of their promise. */
export async function actionRenegotiate(payload, context) {
  const id = payload?.promiseId;
  if (!id) return fail('promiseId is required. List promises first to find it.');
  const p = await store.getPromise(id);
  if (!p) return fail('Promise not found');
  return guard(payload, context, p.projectKey, async (me) => {
    const next = await core.renegotiate(id, payload.newDueDate, payload.reason, me);
    return { ok: true, message: `Moved. New due date ${new Date(next.dueAt).toDateString()}.`, promise: core.present(next) };
  });
}

/** UPDATE: owner marks a promise kept or released. */
export async function actionSettle(payload, context) {
  const id = payload?.promiseId;
  if (!id) return fail('promiseId is required.');
  const p = await store.getPromise(id);
  if (!p) return fail('Promise not found');
  return guard(payload, context, p.projectKey, async (me) => {
    if (p.ownerId !== me && p.authorId !== me) return fail('Only the person who made the promise can settle it.');
    const status = String(payload.outcome || '').toLowerCase().startsWith('rel') ? STATUS.RELEASED : STATUS.KEPT;
    const saved = await core.setStatus(id, status, me, payload.note);
    return { ok: true, promise: core.present(saved) };
  });
}

/** CREATE: record a promise said in chat, e.g. "I'll review SHOP-12 by Thursday". */
export async function actionRecordPromise(payload, context) {
  const issueKey = payload?.issueKey || payload?.context?.jira?.issueKey;
  if (!issueKey) return fail('Which issue is this promise about? Give me an issue key like SHOP-12.');
  return guard(payload, context, String(issueKey).split('-')[0], async (me) => {
    const p = await core.recordPromise(issueKey, payload.promise, me);
    return { ok: true, message: `Recorded. Due ${new Date(p.dueAt).toDateString()}.`, promise: core.present(p) };
  });
}

/** TRIGGER: scan recent comments of a project for promises. */
export async function actionScanProject(payload, context) {
  return guard(payload, context, contextProject(payload), async (me, key) => {
    const r = await core.scanProject(key, Number(payload?.days) || 60);
    return { ok: true, ...r };
  });
}
