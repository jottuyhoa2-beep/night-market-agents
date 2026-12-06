# Kept: promises in Jira

Teams make small promises in Jira comments every day: *"I'll fix this by Friday"*, *"ETA tomorrow EOD"*, *"@Ana will have the copy ready by Dec 10"*. Nobody tracks them. Dates slip quietly and plans break.

**Kept** reads every new comment, finds the promise and its due date, and tracks it until it is **kept**, **renegotiated** or **late**. It works without anyone filling in a form.

Built on Atlassian Forge for **Codegeist 2026** (category: Apps for Software Teams).

**Demo video (2:36):** https://youtu.be/th1UhSHElJg

## What it does

- **Automatic promise detection.** A product trigger reads each new comment. A rule-based detector finds commitment phrases and parses the date (chrono-node) in the **commenter's own time zone**. It handles "by Friday", "tomorrow EOD", "next week", "Dec 18" and "3pm today". It skips questions ("can you…?"), past tense, refusals, and code blocks. Soft promises ("probably", "try to") are flagged. A comment that starts with a mention ("@Ana will…") makes Ana the owner.
- **Automatic settling.** When the issue moves to Done, its promises become **kept**, or **kept late** if the due date had passed. Re-opened issues go back to being watched.
- **Hourly sweep.** Missed promises are marked **late**. A friendly heads-up comment is posted 24h before a due date (each project can turn this off).
- **Renegotiate early, without blame.** The owner can move the date from the issue panel or by asking the Rovo agent. Kept posts a short note on the issue. Moving a date *before* it passes counts as reliable. Moving it after missing still counts as missed.
- **Promise board (project page).** Shows the reliability score, open / due in 48h / late counts, a donut chart, tabs (Late, Due soon, Mine, All open, Settled), and "promise pile-up" warnings when one person holds 3+ promises due in the next 7 days.
- **Issue panel.** Lists every promise on the issue with status, due date and history, plus *Kept it*, *Move date* and *Release* buttons for the owner.
- **Backfill.** One click scans the last 60 days of comments, so the board is useful right after install.

## Rovo agent + MCP

The **Promise Keeper** Rovo agent (`rovo:agent`) uses 6 Rovo actions. The same actions are exposed to any MCP client (Claude, Cursor, VS Code…) through the `rovo:mcp` module:

| Action | Verb | What it does |
|---|---|---|
| `kept-project-health` | GET | Reliability, late, due-soon, hedged and overloaded people for a project |
| `kept-list-promises` | GET | Filter by project, issue, owner ("me"), status and due window |
| `kept-renegotiate` | UPDATE | Owner moves their own promise to a new date ("next Tuesday") with a reason |
| `kept-settle` | UPDATE | Owner marks a promise kept or released |
| `kept-record-promise` | CREATE | Record a promise said in chat ("I'll review SHOP-12 by Thursday") |
| `kept-scan-project` | TRIGGER | Backfill a project from recent comments |

Example prompts: *"What did I promise this week?"*, *"Which promises in SHOP are late?"*, *"Move my promise on SHOP-4 to next Tuesday, waiting on legal."*

**Security:** every action and UI call checks, as the app, that the signed-in user has *Browse projects* permission on the project (`/rest/api/3/user/permission/search`). Only the person who made a promise can renegotiate or settle it. The user's account ID always comes from the Forge context, never from LLM-filled inputs.

## Architecture

```
comment ──► avi:jira:commented:issue ──► detect.js (rules + chrono, user TZ) ──► KVS entity "promise"
issue status ──► avi:jira:updated:issue ──► evaluate() kept / kept_late / reopened     (indexes: by-issue,
hourly ──► scheduledTrigger ──► late + heads-up comment                                  by-project-due,
UI Kit issue panel + project page ──► resolver ─┐                                        by-owner-due,
Rovo agent / MCP client ──► rovo:action ────────┴──► core.js ──► Jira REST               by-status-due)
```

- `src/detect.js`: pure promise detection, ADF-to-text, status rules and reliability stats (unit tested)
- `src/core.js`: ingest, refresh, sweep, renegotiate and backfill logic
- `src/index.js`: triggers, UI resolver and Rovo/MCP action handlers
- `src/frontend/*.jsx`: UI Kit issue panel and project page

Everything runs on Forge (Runs on Atlassian). No external servers, no LLM calls of its own, and no data leaves Atlassian.

## Develop

```bash
npm install
npm test                 # 14 tests: detection + full flow with mocked Jira/KVS
forge register           # first time only, sets app.id
forge deploy
forge install --site <your-site>.atlassian.net --product jira
```

## License

MIT
