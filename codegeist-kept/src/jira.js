// Thin wrappers around the Jira Cloud REST API.
import api, { route } from '@forge/api';

const asApp = () => api.asApp();

async function json(res, what) {
  if (res.ok) return res.status === 204 ? null : res.json();
  const body = await res.text().catch(() => '');
  const err = new Error(`${what} failed: ${res.status} ${body.slice(0, 300)}`);
  err.status = res.status;
  throw err;
}

export const ISSUE_FIELDS = ['summary', 'status', 'assignee', 'project', 'resolutiondate', 'statuscategorychangedate', 'issuetype'];

export async function getIssue(idOrKey) {
  const res = await asApp().requestJira(route`/rest/api/3/issue/${idOrKey}?fields=${ISSUE_FIELDS.join(',')}`);
  return json(res, `get issue ${idOrKey}`);
}

export async function getComment(issueId, commentId) {
  const res = await asApp().requestJira(route`/rest/api/3/issue/${issueId}/comment/${commentId}`);
  return json(res, 'get comment');
}

export async function getComments(issueId, max = 100) {
  const res = await asApp().requestJira(route`/rest/api/3/issue/${issueId}/comment?maxResults=${max}&orderBy=created`);
  const data = await json(res, 'get comments');
  return data.comments || [];
}

export async function searchIssues(jql, max = 50) {
  const out = [];
  let nextPageToken;
  do {
    const res = await asApp().requestJira(route`/rest/api/3/search/jql`, {
      method: 'POST',
      headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
      body: JSON.stringify({ jql, fields: ISSUE_FIELDS, maxResults: Math.min(50, max - out.length), nextPageToken }),
    });
    const data = await json(res, 'search issues');
    out.push(...(data.issues || []));
    nextPageToken = data.nextPageToken;
  } while (nextPageToken && out.length < max);
  return out;
}

const tzCache = new Map();
export async function getUser(accountId) {
  if (!accountId) return null;
  if (tzCache.has(accountId)) return tzCache.get(accountId);
  try {
    const res = await asApp().requestJira(route`/rest/api/3/user?accountId=${accountId}`);
    const u = await json(res, 'get user');
    tzCache.set(accountId, u);
    return u;
  } catch (e) {
    return null;
  }
}

/** UTC offset in minutes of an IANA zone at a moment, e.g. Asia/Taipei => 480. */
export function tzOffsetMinutes(timeZone, at = new Date()) {
  if (!timeZone) return 0;
  try {
    const name = new Intl.DateTimeFormat('en-US', { timeZone, timeZoneName: 'longOffset' })
      .formatToParts(at)
      .find((p) => p.type === 'timeZoneName')?.value;
    const m = /GMT([+-])(\d{2}):?(\d{2})?/.exec(name || '');
    if (!m) return 0;
    const mins = Number(m[2]) * 60 + Number(m[3] || 0);
    return m[1] === '-' ? -mins : mins;
  } catch (e) {
    return 0;
  }
}

export async function addComment(issueId, adfDoc) {
  const res = await asApp().requestJira(route`/rest/api/3/issue/${issueId}/comment`, {
    method: 'POST',
    headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
    body: JSON.stringify({ body: adfDoc }),
  });
  return json(res, 'add comment');
}

/** Can this user see this project? Checked as the app so it works from Rovo, MCP, triggers and UI alike. */
export async function userCanBrowse(accountId, projectKey) {
  if (!accountId || !projectKey) return false;
  const res = await asApp().requestJira(
    route`/rest/api/3/user/permission/search?permissions=BROWSE_PROJECTS&projectKey=${projectKey}&accountId=${accountId}&maxResults=1`
  );
  if (!res.ok) return false;
  const users = await res.json();
  return Array.isArray(users) && users.some((u) => u.accountId === accountId);
}

export function isDone(issue) {
  return issue?.fields?.status?.statusCategory?.key === 'done';
}

export function doneAt(issue) {
  const f = issue?.fields || {};
  const t = f.resolutiondate || f.statuscategorychangedate;
  return t ? new Date(t).getTime() : undefined;
}

// --- ADF helpers for the comments the app writes ---
export const adf = {
  doc: (...content) => ({ type: 'doc', version: 1, content }),
  p: (...content) => ({ type: 'paragraph', content }),
  t: (text, marks) => (marks ? { type: 'text', text, marks } : { type: 'text', text }),
  b: (text) => ({ type: 'text', text, marks: [{ type: 'strong' }] }),
  i: (text) => ({ type: 'text', text, marks: [{ type: 'em' }] }),
  mention: (id) => ({ type: 'mention', attrs: { id } }),
  date: (ms) => ({ type: 'date', attrs: { timestamp: String(ms) } }),
  panel: (panelType, ...content) => ({ type: 'panel', attrs: { panelType }, content }),
};
