// Promise records live in a Forge KVS custom entity ("promises"), indexed by project, owner, issue and status.
import kvs, { WhereConditions } from '@forge/kvs';

const ENTITY = 'promises'; // v2: 'promise' had int32 timestamps (see docs/DEBUG-LESSONS.md)
const entity = () => kvs.entity(ENTITY);

export const promiseKey = (issueId, commentId, n) => `p-${issueId}-${commentId}-${n}`;

export async function getPromise(id) {
  return entity().get(id);
}

export async function savePromise(p) {
  p.updatedAt = Date.now();
  await entity().set(p.id, p);
  return p;
}

/** Create only if new, so re-scanning a comment never duplicates or resets a promise. */
export async function createPromise(p) {
  try {
    await entity().set(p.id, p, { keyPolicy: 'FAIL_IF_EXISTS' });
    return true;
  } catch (e) {
    // An existing key is the expected "already recorded" case; anything else is a real failure.
    if (!/exist|conflict/i.test(`${e?.code || ''} ${e?.message || ''}`)) {
      console.error('createPromise failed', p.id, e?.code, e?.message);
    }
    return false;
  }
}

export async function deletePromise(id) {
  await entity().delete(id);
}

async function all(builder, limit = 500) {
  const out = [];
  let cursor;
  do {
    let q = builder();
    if (cursor) q = q.cursor(cursor);
    const page = await q.limit(100).getMany();
    out.push(...page.results.map((r) => r.value));
    cursor = page.nextCursor;
  } while (cursor && out.length < limit);
  return out;
}

export function byIssue(issueId) {
  return all(() => entity().query().index('by-issue', { partition: [String(issueId)] }).sort('ASC'));
}

export function byProject(projectKey, { from, to } = {}) {
  return all(() => {
    let q = entity().query().index('by-project-due', { partition: [projectKey] });
    if (from != null && to != null) q = q.where(WhereConditions.between(from, to));
    return q.sort('ASC');
  });
}

export function byOwner(ownerId) {
  return all(() => entity().query().index('by-owner-due', { partition: [ownerId] }).sort('ASC'));
}

export function byStatusDueBefore(status, before) {
  return all(() =>
    entity().query().index('by-status-due', { partition: [status] }).where(WhereConditions.lessThan(before)).sort('ASC')
  );
}

// Per-project settings (plain KVS keys)
const DEFAULT_SETTINGS = { reminders: true, reminderHours: 24 };
export async function getSettings(projectKey) {
  return { ...DEFAULT_SETTINGS, ...((await kvs.get(`settings-${projectKey}`)) || {}) };
}
export async function setSettings(projectKey, settings) {
  const next = { ...(await getSettings(projectKey)), ...settings };
  await kvs.set(`settings-${projectKey}`, next);
  return next;
}
