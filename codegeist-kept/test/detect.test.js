import test from 'node:test';
import assert from 'node:assert/strict';
import { detectPromises, adfToText, ownerFromSentence, evaluate, stats, STATUS } from '../src/detect.js';

// Wednesday 2 Dec 2026, 10:00 in Taipei (UTC+8)
const now = new Date('2026-12-02T02:00:00Z');
const tz = 480;
const local = (ms) => new Date(ms + tz * 60000).toISOString().slice(0, 16);

test('finds a promise with a weekday', () => {
  const [p] = detectPromises("Thanks for the report. I'll fix the login bug by Friday.", { now, tzOffsetMinutes: tz });
  assert.ok(p);
  assert.equal(local(p.dueAt), '2026-12-04T23:59');
  assert.equal(p.confidence, 'high');
  assert.match(p.sentence, /fix the login bug/);
});

test('ETA tomorrow EOD and explicit dates', () => {
  assert.equal(local(detectPromises('ETA tomorrow EOD', { now, tzOffsetMinutes: tz })[0].dueAt), '2026-12-03T23:59');
  assert.equal(local(detectPromises('We should have a PR up by Dec 10.', { now, tzOffsetMinutes: tz })[0].dueAt), '2026-12-10T23:59');
  assert.equal(local(detectPromises('I will deploy it at 3pm today', { now, tzOffsetMinutes: tz })[0].dueAt), '2026-12-02T15:00');
});

test('next week means end of next week', () => {
  const [p] = detectPromises("I'll take a look next week", { now, tzOffsetMinutes: tz });
  assert.equal(local(p.dueAt), '2026-12-11T23:59');
});

test('ignores questions, past tense, refusals and dateless talk', () => {
  for (const t of [
    'Can you fix this by Friday?',
    'I already fixed it on Monday.',
    'It was merged yesterday.',
    "I won't be able to do it by Friday",
    'Will do.',
    'The customer reported this on Monday.',
    'Friday is a holiday',
  ]) {
    assert.deepEqual(detectPromises(t, { now, tzOffsetMinutes: tz }), [], t);
  }
});

test('hedged promises are flagged', () => {
  const [p] = detectPromises("I'll probably have it ready by Thursday", { now, tzOffsetMinutes: tz });
  assert.equal(p.hedged, true);
});

test('multiple sentences, multiple promises', () => {
  const ps = detectPromises("I'll send the draft tomorrow.\nWe will ship the fix by Dec 15. Thanks!", { now, tzOffsetMinutes: tz });
  assert.equal(ps.length, 2);
});

test('ADF to text with mentions and owner detection', () => {
  const adf = {
    type: 'doc',
    version: 1,
    content: [
      {
        type: 'paragraph',
        content: [
          { type: 'mention', attrs: { id: 'acc-ana', text: '@Ana Tran' } },
          { type: 'text', text: ' will have the fix ready by Friday.' },
        ],
      },
      { type: 'codeBlock', content: [{ type: 'text', text: "I'll deploy by Monday" }] },
    ],
  };
  const { text, mentions } = adfToText(adf);
  assert.equal(text, '@Ana Tran will have the fix ready by Friday.');
  const [p] = detectPromises(text, { now, tzOffsetMinutes: tz });
  assert.ok(p);
  assert.equal(ownerFromSentence(p.sentence, mentions), 'acc-ana');
});

test('evaluate and stats', () => {
  const p = { status: STATUS.OPEN, dueAt: now.getTime() + 1000 };
  assert.equal(evaluate(p, { issueDone: true, doneAt: now.getTime() }), STATUS.KEPT);
  assert.equal(evaluate(p, { issueDone: true, doneAt: now.getTime() + 5000 }), STATUS.KEPT_LATE);
  assert.equal(evaluate(p, { issueDone: false, now: now.getTime() + 5000 }), STATUS.LATE);
  assert.equal(evaluate(p, { issueDone: false, now: now.getTime() }), STATUS.OPEN);
  const s = stats([
    { status: STATUS.KEPT },
    { status: STATUS.RENEGOTIATED },
    { status: STATUS.LATE },
    { status: STATUS.OPEN, dueAt: now.getTime() + 1000 },
  ], now.getTime());
  assert.equal(s.reliability, 67);
  assert.equal(s.dueSoon, 1);
});
