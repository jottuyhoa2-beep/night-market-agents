// Finds commitments ("I'll fix this by Friday") in plain comment text.
// Pure functions, no Forge imports, so they are unit tested in test/detect.test.js.
import * as chrono from 'chrono-node';

const DAY = 24 * 60 * 60 * 1000;

// A sentence must contain a forward-looking commitment cue...
const COMMIT_CUES = [
  /\b(i|we)\s*(?:'ll|’ll| will| shall)\b/i,
  /\b(i|we)\s*(?:'m|’m|'re|’re| am| are)\s+(?:going to|gonna|planning to|aiming to|hoping to|on (?:it|track))\b/i,
  /\b(i|we)\s+(?:can|could|should|plan to|aim to|intend to|expect to|promise to|commit to|hope to)\b/i,
  /\b(?:will|should|would)\s+(?:be|have|get)\s+(?:it\s+|this\s+|that\s+|a\s+|the\s+)?(?:done|ready|fixed|finished|merged|deployed|shipped|up|out|in|live|sorted|resolved|reviewed|delivered)\b/i,
  /\b(?:eta|e\.t\.a\.|target(?:ing)?|due|deadline|expected)\b\s*[:\-]?/i,
  /\bpromise\b/i,
  /(?:'ll|’ll|\bwill|\bshall)\b.*\b(?:by|before|tomorrow|tonight|today|eod)\b/i,
  /\b(?:on it|leave it with me|i got this|i've got this|i’ve got this)\b/i,
];

// ...and must not be clearly about the past, a question, or someone asking.
const REJECT = [
  /\?\s*$/,
  /\b(?:can|could|would|will) you\b/i,
  /\b(?:i|we)\s+(?:already|just)\s+\w+ed\b/i,
  /\b(?:was|were|did|had)\s+(?:done|fixed|merged|deployed|shipped|finished)\b/i,
  /\b(?:won't|will not|can't|cannot|can not)\b/i,
  /\bif\s+(?:i|we)\b.*\b(?:had|could)\b/i,
];

const SOFT_HEDGES = /\b(?:maybe|probably|hopefully|try to|might|possibly|not sure|if possible|ideally|roughly|around)\b/i;

export function splitSentences(text) {
  return String(text || '')
    .replace(/\r/g, '')
    .split(/(?<=[.!?])\s+|\n+/)
    .map((s) => s.trim())
    .filter(Boolean);
}

function endOfLocalDay(date, tzOffsetMinutes) {
  // Move to the end (23:59) of the calendar day the date falls on in the given time zone.
  const local = new Date(date.getTime() + tzOffsetMinutes * 60000);
  local.setUTCHours(23, 59, 0, 0);
  return new Date(local.getTime() - tzOffsetMinutes * 60000);
}

function cueStrength(sentence) {
  let score = 0;
  for (const re of COMMIT_CUES) if (re.test(sentence)) score += 1;
  return score;
}

/**
 * Detect promises in a piece of text.
 * @param {string} text plain text (use adfToText for Jira comments)
 * @param {object} opts
 * @param {Date|number} opts.now reference time (comment creation time)
 * @param {number} [opts.tzOffsetMinutes] commenter's UTC offset in minutes (e.g. +480 for Taipei)
 * @returns {Array<{sentence:string, when:string, dueAt:number, confidence:'high'|'medium', hedged:boolean}>}
 */
export function detectPromises(text, { now = new Date(), tzOffsetMinutes = 0 } = {}) {
  const ref = new Date(now);
  const found = [];
  for (const sentence of splitSentences(text)) {
    if (sentence.length < 6 || sentence.length > 400) continue;
    if (REJECT.some((re) => re.test(sentence))) continue;
    const strength = cueStrength(sentence);
    if (strength === 0) continue;

    const parsed = chrono.parse(sentence, { instant: ref, timezone: tzOffsetMinutes }, { forwardDate: true });
    if (!parsed.length) continue;
    // Take the latest date mentioned: "I'll start Monday and finish by Wednesday" => Wednesday.
    let best = null;
    for (const r of parsed) {
      const d = (r.end || r.start).date();
      if (!best || d > best.date) best = { r, date: d };
    }
    let due = best.date;
    const comp = best.r.end || best.r.start;
    const hourKnown = comp.isCertain('hour');
    const eod = /\b(?:eod|end of (?:the )?day|cob|close of business)\b/i.test(sentence);
    if (!hourKnown || eod) due = endOfLocalDay(due, tzOffsetMinutes);
    // Relative periods like "next week" mean "by the end of that week" in commitments.
    if (/\b(?:next|this|end of(?: the)?)\s+week\b/i.test(best.r.text) && !comp.isCertain('weekday')) {
      const local = new Date(due.getTime() + tzOffsetMinutes * 60000);
      const toFriday = (5 - local.getUTCDay() + 7) % 7;
      due = endOfLocalDay(new Date(due.getTime() + toFriday * DAY), tzOffsetMinutes);
    }
    if (due.getTime() <= ref.getTime()) continue; // promises are about the future
    if (due.getTime() - ref.getTime() > 366 * DAY) continue; // ignore far-off roadmap talk

    found.push({
      sentence: sentence.length > 240 ? `${sentence.slice(0, 237)}...` : sentence,
      when: best.r.text,
      dueAt: due.getTime(),
      confidence: strength >= 2 || /\bby\b|\beta\b|\bpromise\b/i.test(sentence) ? 'high' : 'medium',
      hedged: SOFT_HEDGES.test(sentence),
    });
  }
  return found;
}

/**
 * Convert Atlassian Document Format to plain text.
 * Mentions become "@Name" and are also collected so a promise like
 * "@Ana will have the fix by Friday" can be owned by Ana instead of the author.
 */
export function adfToText(adf) {
  const mentions = [];
  const out = [];
  const walk = (node) => {
    if (!node) return;
    if (typeof node === 'string') {
      out.push(node);
      return;
    }
    if (Array.isArray(node)) {
      node.forEach(walk);
      return;
    }
    switch (node.type) {
      case 'text':
        out.push(node.text || '');
        break;
      case 'mention': {
        const name = String(node.attrs?.text || '@someone').replace(/^@?/, '@');
        mentions.push({ accountId: node.attrs?.id, name, index: out.join('').length });
        out.push(name);
        break;
      }
      case 'hardBreak':
        out.push('\n');
        break;
      case 'date':
        if (node.attrs?.timestamp) out.push(new Date(Number(node.attrs.timestamp)).toDateString());
        break;
      case 'codeBlock':
        return; // code is not a promise
      default:
        walk(node.content);
        if (['paragraph', 'heading', 'listItem', 'blockquote'].includes(node.type)) out.push('\n');
    }
  };
  if (typeof adf === 'string') return { text: adf, mentions };
  walk(adf?.content ?? adf);
  return { text: out.join('').replace(/\n{2,}/g, '\n').trim(), mentions };
}

/** If the sentence starts with a mention ("@Ana will ..."), that person owns the promise. */
export function ownerFromSentence(sentence, mentions) {
  const m = mentions.find((x) => sentence.startsWith(x.name) && /^\S+(?:\s+\S+)?\s+(?:will|'ll|is going to|can)\b/i.test(sentence));
  return m ? m.accountId : null;
}

export const STATUS = {
  OPEN: 'open', // promised, not due yet
  LATE: 'late', // due date passed, issue not done
  KEPT: 'kept', // issue done before due date
  KEPT_LATE: 'kept_late', // done, but after the due date
  RENEGOTIATED: 'renegotiated', // owner moved the date before it passed (healthy!)
  RELEASED: 'released', // owner or team said it no longer applies
};

/** Decide the new status of a promise given issue state and time. */
export function evaluate(promise, { issueDone, doneAt, now = Date.now() }) {
  if ([STATUS.KEPT, STATUS.KEPT_LATE, STATUS.RENEGOTIATED, STATUS.RELEASED].includes(promise.status)) {
    return promise.status;
  }
  if (issueDone) {
    const at = doneAt ?? now;
    return at <= promise.dueAt ? STATUS.KEPT : STATUS.KEPT_LATE;
  }
  return now > promise.dueAt ? STATUS.LATE : STATUS.OPEN;
}

/**
 * Team reliability: renegotiating early counts as healthy, silence after a missed date does not.
 * Returns numbers the UI and Rovo agent both use.
 */
export function stats(promises, now = Date.now()) {
  const s = { total: 0, open: 0, dueSoon: 0, late: 0, kept: 0, keptLate: 0, renegotiated: 0, released: 0, missedThenReset: 0 };
  for (const p of promises) {
    s.total += 1;
    if (p.status === STATUS.OPEN) {
      s.open += 1;
      if (p.dueAt - now < 2 * DAY) s.dueSoon += 1;
    } else if (p.status === STATUS.LATE) s.late += 1;
    else if (p.status === STATUS.KEPT) s.kept += 1;
    else if (p.status === STATUS.KEPT_LATE) s.keptLate += 1;
    else if (p.status === STATUS.RENEGOTIATED) s.renegotiated += 1;
    else if (p.status === STATUS.RELEASED) {
      s.released += 1;
      if (p.missed) s.missedThenReset += 1;
    }
  }
  // A promise that was missed and only then re-promised still counts as missed.
  const settled = s.kept + s.keptLate + s.renegotiated + s.late + s.missedThenReset;
  s.reliability = settled ? Math.round(((s.kept + s.renegotiated) / settled) * 100) : null;
  return s;
}

export function humanDue(dueAt, now = Date.now()) {
  const diff = dueAt - now;
  const abs = Math.abs(diff);
  const h = Math.round(abs / 3600000);
  const d = Math.round(abs / DAY);
  const span = h < 1 ? 'less than an hour' : h < 36 ? `${h} hour${h === 1 ? '' : 's'}` : `${d} day${d === 1 ? '' : 's'}`;
  return diff >= 0 ? `in ${span}` : `${span} ago`;
}
