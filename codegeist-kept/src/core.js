// Business logic shared by triggers, the Jira UI, the Rovo agent and the MCP tools.
import * as chrono from 'chrono-node';
import { detectPromises, adfToText, ownerFromSentence, evaluate, stats, humanDue, STATUS } from './detect.js';
import * as jira from './jira.js';
import * as store from './store.js';

const HOUR = 3600 * 1000;
const DAY = 24 * HOUR;

function issueRef(issue) {
  return {
    issueId: String(issue.id),
    issueKey: issue.key,
    projectKey: issue.fields?.project?.key || issue.key.split('-')[0],
    summary: issue.fields?.summary || '',
  };
}

/** Turn one Jira comment into zero or more stored promises. Returns the new ones. */
export async function ingestComment(issue, comment) {
  // Never treat the app's own comments (heads-ups, renegotiation notes, quoted promises) as new promises.
  if (isAppComment(comment)) return [];
  const { text, mentions } = adfToText(comment.body);
  const authorId = comment.author?.accountId;
  const author = await jira.getUser(authorId);
  const created = new Date(comment.created || Date.now());
  const found = detectPromises(text, { now: created, tzOffsetMinutes: jira.tzOffsetMinutes(author?.timeZone, created) });
  const ref = issueRef(issue);
  const fresh = [];
  for (let n = 0; n < found.length; n += 1) {
    const f = found[n];
    const p = {
      id: store.promiseKey(ref.issueId, comment.id, n),
      ...ref,
      commentId: String(comment.id),
      authorId,
      // The promiser's own time zone, so 'Thursday' is shown as their Thursday to every viewer.
      tz: author?.timeZone || undefined,
      ownerId: ownerFromSentence(f.sentence, mentions) || authorId,
      sentence: f.sentence,
      when: f.when,
      dueAt: f.dueAt,
      createdAt: created.getTime(),
      confidence: f.confidence,
      hedged: f.hedged,
      status: STATUS.OPEN,
      reminded: false,
      history: [{ at: created.getTime(), status: STATUS.OPEN, note: `Promised "${f.when}"` }],
    };
    p.status = evaluate(p, { issueDone: jira.isDone(issue), doneAt: jira.doneAt(issue) });
    if (await store.createPromise(p)) fresh.push(p);
    else await rederive(p);
  }
  return fresh;
}

/** True when nobody has acted on the promise yet (no move, no manual settle), so its dates may be re-derived. */
export function isPristine(p) {
  if (p.renegotiatedFrom || p.supersededBy) return false;
  return !(p.history || []).some((h) => h.by || /^(Moved|Renegotiated|Marked|Recorded)/.test(h.note || ''));
}

/**
 * A rescan re-reads a comment that is already stored. If nobody has acted on that promise,
 * refresh what was derived from the text (due date, time zone, hedging), e.g. after the
 * author fixes their profile time zone or the detector improves. Touched promises stay as they are.
 */
async function rederive(p) {
  const existing = await store.getPromise(p.id);
  if (!existing || !isPristine(existing)) return;
  const same = existing.dueAt === p.dueAt && existing.tz === p.tz && existing.hedged === p.hedged && existing.status === p.status;
  if (same) return;
  const settled = p.status === STATUS.KEPT || p.status === STATUS.KEPT_LATE;
  await store.savePromise({
    ...existing,
    tz: p.tz,
    when: p.when,
    dueAt: p.dueAt,
    hedged: p.hedged,
    confidence: p.confidence,
    status: p.status,
    autoSettled: settled ? true : existing.autoSettled,
    reminded: existing.dueAt === p.dueAt ? existing.reminded : false,
  });
}
export const isAppComment = (comment) => comment?.author?.accountType === 'app';

/**
 * Ingest all comments of one issue. Also removes promises that earlier versions
 * wrongly created from the app's own comments (self-healing on every rescan).
 */
async function ingestAll(issue, comments) {
  let added = 0;
  const appCommentIds = new Set(comments.filter(isAppComment).map((c) => String(c.id)));
  if (appCommentIds.size) {
    for (const p of await store.byIssue(String(issue.id))) {
      if (appCommentIds.has(String(p.commentId))) await store.deletePromise(p.id);
    }
  }
  for (const c of comments) added += (await ingestComment(issue, c)).length;
  return added;
}

/** Re-check every promise on an issue against its current status. */
export async function refreshIssue(issueIdOrKey, issue) {
  const iss = issue || (await jira.getIssue(issueIdOrKey));
  const promises = await store.byIssue(String(iss.id));
  const done = jira.isDone(iss);
  const at = jira.doneAt(iss);
  for (const p of promises) {
    const next = evaluate(p, { issueDone: done, doneAt: at });
    // An issue re-opened after being "kept" goes back to being watched.
    const reopened = !done && (p.status === STATUS.KEPT || p.status === STATUS.KEPT_LATE) && p.autoSettled;
    if (reopened) {
      p.status = Date.now() > p.dueAt ? STATUS.LATE : STATUS.OPEN;
      p.autoSettled = false;
      p.history.push({ at: Date.now(), status: p.status, note: 'Issue re-opened' });
      await store.savePromise(p);
    } else if (next !== p.status) {
      p.status = next;
      if (next === STATUS.KEPT || next === STATUS.KEPT_LATE) p.autoSettled = true;
      p.history.push({ at: Date.now(), status: next, note: done ? `Issue moved to ${iss.fields.status.name}` : 'Due date passed' });
      await store.savePromise(p);
    }
    if (p.issueKey !== iss.key) {
      p.issueKey = iss.key; // issue was moved/renamed
      await store.savePromise(p);
    }
  }
  return promises;
}

/** Scan existing comments of one issue (used by "Scan" buttons and backfill). */
export async function scanIssue(issueIdOrKey) {
  const issue = await jira.getIssue(issueIdOrKey);
  const added = await ingestAll(issue, await jira.getComments(issue.id));
  const promises = await refreshIssue(issue.id, issue);
  return { issueKey: issue.key, added, promises };
}

/** Backfill a project from recent activity, so the app is useful the minute it is installed. */
export async function scanProject(projectKey, days = 60, maxIssues = 60) {
  const issues = await jira.searchIssues(`project = "${projectKey.replace(/"/g, '')}" AND updated >= -${Number(days) || 60}d ORDER BY updated DESC`, maxIssues);
  let added = 0;
  for (const issue of issues) {
    added += await ingestAll(issue, await jira.getComments(issue.id));
    await refreshIssue(issue.id, issue);
  }
  return { projectKey, issuesScanned: issues.length, promisesAdded: added };
}

/** Hourly sweep: mark missed promises late and send a gentle heads-up before due dates. */
export async function sweep(now = Date.now()) {
  // 1) open promises whose due date passed => late (unless the issue is done)
  const overdue = await store.byStatusDueBefore(STATUS.OPEN, now);
  const seen = new Set();
  for (const p of overdue) {
    if (seen.has(p.issueId)) continue;
    seen.add(p.issueId);
    try {
      await refreshIssue(p.issueId);
    } catch (e) {
      console.warn('refresh failed', p.issueId, e.message);
    }
  }
  // 2) heads-up comment shortly before the due date
  const soon = await store.byStatusDueBefore(STATUS.OPEN, now + 48 * HOUR);
  let reminded = 0;
  const settingsCache = {};
  for (const p of soon) {
    if (p.reminded || p.dueAt <= now) continue;
    const settings = (settingsCache[p.projectKey] ||= await store.getSettings(p.projectKey));
    if (!settings.reminders || p.dueAt - now > settings.reminderHours * HOUR) continue;
    const issue = await jira.getIssue(p.issueId).catch(() => null);
    if (!issue || jira.isDone(issue)) {
      if (issue) await refreshIssue(p.issueId, issue);
      continue;
    }
    await jira.addComment(p.issueId, reminderDoc(p, now));
    p.reminded = true;
    p.history.push({ at: now, status: p.status, note: 'Heads-up sent' });
    await store.savePromise(p);
    reminded += 1;
  }
  return { checked: overdue.length, reminded };
}

function reminderDoc(p, now) {
  const { doc, p: para, t, b, i, mention, date, panel } = jira.adf;
  return doc(
    panel(
      'note',
      para(t('Friendly heads-up '), mention(p.ownerId), t(': this promise is due '), b(humanDue(p.dueAt, now)), t(' ('), date(p.dueAt), t(').')),
      para(i(`“${p.sentence}”`)),
      para(t('If the date no longer works, renegotiating early keeps the plan honest. Open the '), b('Promises'), t(' panel or ask the Promise Keeper agent.'))
    )
  );
}

/** Parse "next Tuesday" / "Dec 18" / ISO date into a due timestamp in the user's zone. */
export async function parseNewDate(text, accountId, now = new Date()) {
  const user = await jira.getUser(accountId);
  const tz = jira.tzOffsetMinutes(user?.timeZone, now);
  const iso = /^\d{4}-\d{2}-\d{2}$/.test(String(text).trim());
  const [hit] = detectPromises(`I will do it by ${text}`, { now, tzOffsetMinutes: tz });
  if (hit) return hit.dueAt;
  const r = chrono.parseDate(String(text), { instant: now, timezone: tz }, { forwardDate: true });
  if (r && r.getTime() > now.getTime()) return iso ? r.getTime() + DAY - 60000 : r.getTime();
  return null;
}

/** Owner moves the date before (or after) it passes. Creates a linked follow-up promise. */
export async function renegotiate(promiseId, newDateText, reason, actorId) {
  const p = await store.getPromise(promiseId);
  if (!p) throw new Error('Promise not found');
  if (p.ownerId !== actorId && p.authorId !== actorId) throw new Error('Only the person who made the promise can renegotiate it');
  if (![STATUS.OPEN, STATUS.LATE].includes(p.status)) throw new Error(`This promise is already ${p.status}`);
  const dueAt = await parseNewDate(newDateText, actorId);
  if (!dueAt) throw new Error(`Could not understand the date "${newDateText}"`);
  const wasLate = p.status === STATUS.LATE;
  // Moved before the date: healthy renegotiation. Moved after missing it: the old one closes as released.
  p.status = wasLate ? STATUS.RELEASED : STATUS.RENEGOTIATED;
  p.history.push({ at: Date.now(), status: p.status, note: `Moved to ${new Date(dueAt).toDateString()}${reason ? `: ${reason}` : ''}` });
  if (wasLate) p.missed = true;
  p.supersededBy = `${p.id}-r${p.history.length}`;
  await store.savePromise(p);
  const next = {
    ...p,
    id: p.supersededBy,
    supersededBy: undefined,
    missed: false,
    dueAt,
    when: newDateText,
    status: STATUS.OPEN,
    reminded: false,
    renegotiatedFrom: p.id,
    createdAt: Date.now(),
    history: [{ at: Date.now(), status: STATUS.OPEN, note: `Renegotiated from ${new Date(p.dueAt).toDateString()}` }],
  };
  await store.savePromise(next);
  const { doc, p: para, t, b, mention, date, panel } = jira.adf;
  await jira.addComment(
    p.issueId,
    doc(
      panel(
        'info',
        para(mention(actorId), t(' moved a promise from '), date(p.dueAt), t(' to '), date(dueAt), t(reason ? `. Reason: ${reason}` : '.')),
        para(b(wasLate ? 'Thanks for resetting expectations.' : 'Renegotiated early, so it still counts as kept-on-time behaviour.'))
      )
    )
  );
  return next;
}

export async function setStatus(promiseId, status, actorId, note) {
  const p = await store.getPromise(promiseId);
  if (!p) throw new Error('Promise not found');
  if (![STATUS.KEPT, STATUS.RELEASED].includes(status)) throw new Error('Status can only be set to kept or released');
  if (status === STATUS.KEPT && Date.now() > p.dueAt) status = STATUS.KEPT_LATE;
  p.status = status;
  p.autoSettled = false;
  p.history.push({ at: Date.now(), status, note: note || `Marked ${status} by user`, by: actorId });
  return store.savePromise(p);
}

/** Record a promise made outside a comment (from Rovo chat: "remind me I promised X by Friday"). */
export async function recordPromise(issueKey, text, actorId) {
  const issue = await jira.getIssue(issueKey);
  const user = await jira.getUser(actorId);
  const now = new Date();
  let [hit] = detectPromises(text, { now, tzOffsetMinutes: jira.tzOffsetMinutes(user?.timeZone, now) });
  if (!hit) [hit] = detectPromises(`I will do it by ${text}`, { now, tzOffsetMinutes: jira.tzOffsetMinutes(user?.timeZone, now) });
  if (!hit) throw new Error('I could not find a due date in that promise. Try "I will ... by Friday".');
  const ref = issueRef(issue);
  const p = {
    id: store.promiseKey(ref.issueId, `chat${now.getTime()}`, 0),
    ...ref,
    commentId: '',
    authorId: actorId,
    ownerId: actorId,
    tz: user?.timeZone || undefined,
    sentence: text.slice(0, 240),
    when: hit.when,
    dueAt: hit.dueAt,
    createdAt: now.getTime(),
    confidence: 'high',
    hedged: hit.hedged,
    status: STATUS.OPEN,
    reminded: false,
    history: [{ at: now.getTime(), status: STATUS.OPEN, note: 'Recorded via Rovo' }],
  };
  await store.savePromise(p);
  return p;
}

export function present(p, now = Date.now()) {
  return {
    id: p.id,
    issueKey: p.issueKey,
    summary: p.summary,
    ownerAccountId: p.ownerId,
    promise: p.sentence,
    due: new Date(p.dueAt).toISOString(),
    dueRelative: humanDue(p.dueAt, now),
    status: p.status,
    hedged: !!p.hedged,
    renegotiatedFrom: p.renegotiatedFrom || null,
  };
}

export async function projectHealth(projectKey, now = Date.now()) {
  const all = await store.byProject(projectKey);
  const s = stats(all, now);
  const open = all.filter((p) => p.status === STATUS.OPEN);
  const late = all.filter((p) => p.status === STATUS.LATE).sort((a, b) => a.dueAt - b.dueAt);
  const dueSoon = open.filter((p) => p.dueAt - now < 2 * DAY).sort((a, b) => a.dueAt - b.dueAt);
  // Promise pile-ups: one person holding many open promises due in the same few days
  const load = {};
  for (const p of open) {
    if (p.dueAt - now > 7 * DAY) continue;
    load[p.ownerId] = (load[p.ownerId] || 0) + 1;
  }
  const overloaded = Object.entries(load)
    .filter(([, n]) => n >= 3)
    .map(([ownerId, n]) => ({ ownerAccountId: ownerId, openPromisesNext7Days: n }));
  return {
    projectKey,
    stats: s,
    late: late.map((p) => present(p, now)),
    dueSoon: dueSoon.map((p) => present(p, now)),
    hedgedOpen: open.filter((p) => p.hedged).map((p) => present(p, now)),
    overloaded,
    all,
  };
}
