import test from 'node:test'; import assert from 'node:assert/strict';
import { CHAPTERS, REACT, UI, FINALE, isTrue, oddOne, partsIn } from '../src/story.js';
const combos = (ch) => ch.slots.reduce((a, s) => a.flatMap((c) => partsIn(ch, s).map((p) => [...c, p])), [[]]);
const two = (t) => Array.isArray(t) && t.length === 2 && t.every((x) => x && x.trim());
for (const ch of CHAPTERS) test(ch.id, () => {
  const all = combos(ch), ok = all.filter(isTrue), sets = new Set(ch.parts.map((p) => p.set));
  assert.equal(ok.length, sets.size);
  assert.equal(all.length, sets.size ** ch.slots.length);
  assert.equal(REACT[ch.id].length, sets.size);
  for (const c of all) if (!isTrue(c)) assert.ok(oddOne(c), 'every false memory needs a reply');
  for (const p of ch.parts) { assert.ok(two(p.say)); assert.ok(p.marks.length); p.marks.forEach((m) => assert.ok(two(m.text))); }
  const kinds = (p) => p.marks.map((m) => m.kind), shared = [...sets].map((k) => ch.parts.filter((p) => p.set === k).map(kinds).reduce((a, b) => a.filter((x) => b.includes(x))));
  for (const k of sets) { assert.equal(shared[k].length, 1, 'exactly one mark is shared'); for (const p of ch.parts) if (p.set !== k) for (const x of ch.parts.filter((q) => q.set === k).flatMap(kinds)) assert.ok(!kinds(p).includes(x), `${x} appears in two objects`); }
  // paint must never give the answer away: no set is a single colour, and no colour match is a solution
  for (const c of ok) assert.ok(new Set(c.map((p) => p.paint)).size === c.length, 'true sets use different paints');
});
test('ui text', () => { Object.values(UI).forEach((t) => assert.ok(t.length === 2 && t.every(Boolean))); FINALE.choices.forEach((t) => assert.ok(two(t))); });
