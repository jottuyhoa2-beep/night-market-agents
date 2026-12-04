# Kept â€” Debug Lessons

## 2026-11-29 â€” Promises never saved: epoch-ms timestamps in a 32-bit `integer` entity field

- **Symptom:** On the dev site (one-atlas-jzrj.atlassian.net, PLAT-1) a comment "I'll fix this by Friday." was posted, the `avi:jira:commented:issue` trigger fired, but the Promises panel stayed on "No promises on this issue yet". "Scan existing comments" did nothing. `forge logs` was completely empty.
- **Root cause:** `manifest.yml` declared the `promise` custom entity's `dueAt`, `createdAt`, `updatedAt` as `type: integer`. Forge entity integers are 32-bit; epoch milliseconds (~1.8e12) overflow, so every `kvs.entity('promise').set()` failed with `INCORRECT_PROPERTY_TYPE: Data type for property "dueAt" is defined as "integer"`. `store.createPromise()` caught *every* error and returned `false` (meant for "key already exists"), and `onComment` only logged when something was added, so the failure was silent.
- **Why tests missed it:** Unit tests mock `@forge/kvs` and never validate values against the manifest's attribute types. Nothing checked the manifest schema.
- **Fix:**
  - New entity `promises` with `dueAt/createdAt/updatedAt: float` (`src/store.js` `ENTITY = 'promises'`).
  - Forge rejects retyping or removing a deployed entity (`ENTITY_VALIDATION_ERROR`), so the old `promise` entity stays declared, unused (it never held any data).
  - `createPromise` now logs every failure except key-exists; `onComment` always logs how many promises it recorded.
- **Regression test:** `test/manifest.test.js` â€” asserts epoch-ms fields of `promises` are `float`, and no entity (except frozen legacy `promise`) declares a timestamp-like attribute as `integer`.
- **Migration / deploy / cache:** No data migration needed (old entity was always empty). Deployed to development as 2.3.0; indexes for `promises` confirmed ACTIVE. Verified on PLAT-1: Scan picked up both test comments ("Friday" and "tomorrow EOD").
- **Follow-up (not a bug):** "Friday" shows as "Sat, Dec 5" for a Taipei viewer because the commenter's Atlassian profile timezone is US Eastern: end of Friday ET = Saturday afternoon in Taipei. Detection uses the author's profile timezone by design.

## 2026-11-29 â€” Rovo "Promise Keeper" answered a project question with only the open issue's promise

- **Symptom:** With PLAT-33511 open, asking Promise Keeper "Which promises in project PLAT are due soon?" listed only PLAT-33511 (due in 6 days) and missed PLAT-33517 (2h) and PLAT-33510 (25h).
- **Root cause:** `actionListPromises` took `payload.context.jira.issueKey` (the page Rovo was opened on) ahead of an explicit `projectKey`, so it scoped the query to one issue.
- **Why tests missed it:** flow tests called the action with either `issueKey` or `projectKey`, never with an explicit `projectKey` *plus* a Rovo page context.
- **Fix:** context issueKey is used only when no explicit `projectKey` is given (`src/index.js`). Agent prompt (`prompts/agent.txt`) now says to pass `projectKey` and not `issueKey` for project/team questions.
- **Regression test:** `test/flow.test.js` â€” "project question asked from an issue page lists the whole project".
- **Deploy:** development 2.4.0. Verified in Rovo on the dev site: the answer now lists PLAT-33517, PLAT-33510, PLAT-33513â€¦ (`docs/screens/rovo-promise-keeper.jpg`).

## 2026-12-04 ¡X "Scan last 60 days" turned the app's own comments into promises

- **Symptom:** On a fresh production install, the first "Scan last 60 days" showed 7 open / 11 late, a "Promise pile-up: Kept has 3 promises" banner, and rows like ¡§Friendly heads-up @Ellen Huang: this promise is due in 23 hours¡K¡¨ owned by "Kept".
- **Root cause:** The heads-up and renegotiation comments posted by the app (here, by the earlier development install) quote the promise sentence. `onComment` skipped app-authored comments, but `scanIssue`/`scanProject` called `ingestComment` for every comment with no author check.
- **Why tests missed it:** The fake Jira in `test/flow.test.js` only ever had human-authored comments; the app's own comments were posted into `jiraState.posted`, never read back by a scan.
- **Fix:** `ingestComment` returns `[]` for `author.accountType === 'app'` (one guard for every path). New `ingestAll` used by both scans also deletes promises previously created from app comments, so a rescan heals existing data.
- **Regression test:** `test/flow.test.js` ¡X "backfill ignores the app's own comments and removes promises made from them earlier".
- **Deploy / data:** production 2.1.0; clicked "Rescan last 60 days" on PLAT and the board dropped to 4 open / 4 late with all owners human. Development redeployed too.

## 2026-12-04 ¡X Move-date dialog lost keystrokes

- **Symptom:** Typing "next Tuesday" into the Move date dialog left only "y"; the reason field kept only "w".
- **Root cause:** Controlled UI Kit `Textfield` (`value={when}` + `onChange`) round-trips every keystroke through the Forge bridge; fast typing gets overwritten by stale state.
- **Why tests missed it:** No UI test for the modal; manual tests typed slowly.
- **Fix:** Textfields are uncontrolled (no `value`), `onChange` still stores the value (`src/frontend/issuePanel.jsx`).
- **Regression check:** FEATURE-CHECKLIST item: type quickly into every UI Kit text field on the real site.
- **Deploy:** production 2.2.0, development 2.7.0. Verified: both fields kept the full text and the move posted the note.
