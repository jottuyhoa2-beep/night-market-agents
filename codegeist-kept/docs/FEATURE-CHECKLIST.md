# Kept — Feature Checklist

Run before every deploy/release:

- [ ] `npm test` passes (includes `test/manifest.test.js` storage-schema contract).
- [ ] `forge lint` clean; `forge deploy` succeeds; `forge storage entities indexes list` shows all indexes ACTIVE.
- [ ] Any new custom-entity attribute holding epoch ms / large numbers is `float`, never `integer` (32-bit).
- [ ] Never retype or remove a deployed entity attribute — Forge rejects it; add a new entity/attribute instead.
- [ ] Storage writes never swallow errors silently; failures appear in `forge logs`.
- [ ] Real-site smoke test: post a promise comment on an issue → panel lists it; "Scan existing comments" backfills older ones; `forge logs` shows `onComment ... recorded N promise(s)`.
- [ ] Due date shown in the panel matches the commenter's intended day (timezone check; author's profile tz is used).
- [ ] Rovo: ask a project-wide question while an issue page is open → answer covers the whole project, not just that issue.
- [ ] Deleting a promise comment removes its promise from the panel and Promise board.
- [ ] Backfill/rescan never records promises from the app's own comments (heads-ups, renegotiation notes); the pile-up banner never names "Kept".
- [ ] Type quickly into every UI Kit text field (Move date, Reason) on the real site; no characters are lost. Prefer uncontrolled Textfields.
- [ ] A promise "by Thursday" shows Thursday in the panel and the board for every viewer, whatever their browser time zone (date is shown in the promiser's zone).
- [ ] After changing a user's profile time zone, "Rescan" updates untouched promises; moved/settled ones keep their dates.
