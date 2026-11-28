// Seed a Jira project with realistic issues and comments that contain promises, for the demo video.
// Usage (PowerShell):
//   $env:JIRA_SITE="your-site.atlassian.net"; $env:JIRA_EMAIL="you@example.com"; $env:JIRA_TOKEN="<api token>"
//   node scripts/seed-demo.mjs SHOP
const [project = 'SHOP'] = process.argv.slice(2);
const { JIRA_SITE, JIRA_EMAIL, JIRA_TOKEN } = process.env;
if (!JIRA_SITE || !JIRA_EMAIL || !JIRA_TOKEN) {
  console.error('Set JIRA_SITE, JIRA_EMAIL and JIRA_TOKEN first.');
  process.exit(1);
}
const auth = 'Basic ' + Buffer.from(`${JIRA_EMAIL}:${JIRA_TOKEN}`).toString('base64');
async function call(method, path, body) {
  const res = await fetch(`https://${JIRA_SITE}${path}`, {
    method,
    headers: { Authorization: auth, Accept: 'application/json', 'Content-Type': 'application/json' },
    body: body ? JSON.stringify(body) : undefined,
  });
  if (!res.ok) throw new Error(`${method} ${path}: ${res.status} ${await res.text()}`);
  return res.status === 204 ? null : res.json();
}
const doc = (text) => ({ type: 'doc', version: 1, content: [{ type: 'paragraph', content: [{ type: 'text', text }] }] });

const ISSUES = [
  { summary: 'Checkout button does nothing on Safari', comments: ['Reproduced on Safari 18. Looks like a passive event listener issue.', "I'll fix this by tomorrow EOD and ping QA."] },
  { summary: 'Add Apple Pay to checkout', comments: ['Payments team approved the provider.', 'We should have a PR up by Friday.'] },
  { summary: 'Product images load slowly on mobile', comments: ["I'll probably have the lazy-loading change ready by Thursday."] },
  { summary: 'Write release notes for v2.4', comments: ['ETA Monday, waiting for the final list of fixes.'] },
  { summary: 'Fix typo in password reset email', comments: ['I will deploy it at 5pm today.'], done: true },
  { summary: 'Update privacy policy page', comments: ['Can you check this with legal by Friday?', 'Legal replied. I will publish the new text next week.'] },
  { summary: 'Search returns no results for accented words', comments: ['Root cause is the analyzer config.', "I'm going to ship the fix by Dec 12."] },
  { summary: 'Dashboard widget shows wrong totals', comments: ["I'll take a look in 2 hours.", 'Found it: timezone bug in the aggregation query.'] },
  { summary: 'Migrate CI to the new runners', comments: ['We already migrated the build job yesterday.', 'I will finish the deploy job by Wednesday.'] },
];

const types = await call('GET', `/rest/api/3/project/${project}`).then((p) => p.issueTypes.filter((t) => !t.subtask));
const type = types.find((t) => /task/i.test(t.name)) || types[0];
for (const it of ISSUES) {
  const created = await call('POST', '/rest/api/3/issue', { fields: { project: { key: project }, summary: it.summary, issuetype: { id: type.id } } });
  for (const c of it.comments) await call('POST', `/rest/api/3/issue/${created.key}/comment`, { body: doc(c) });
  if (it.done) {
    const { transitions } = await call('GET', `/rest/api/3/issue/${created.key}/transitions`);
    const done = transitions.find((t) => t.to?.statusCategory?.key === 'done');
    if (done) await call('POST', `/rest/api/3/issue/${created.key}/transitions`, { transition: { id: done.id } });
  }
  console.log('created', created.key, it.summary);
}
console.log('Done. Open the project, then the "Promise board" page.');
