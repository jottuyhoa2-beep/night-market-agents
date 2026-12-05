import test from 'node:test';
import assert from 'node:assert/strict';
import { shortDate } from '../src/frontend/dates.js';

// Regression (2026-12-04): "by Thursday" from a New York commenter showed as "Fri, Dec 11"
// to a Taipei viewer, because the date was formatted in the viewer's zone.
test('due date is shown in the promiser\'s own time zone', () => {
  const endOfThursdayNY = Date.parse('2026-12-10T23:59:00-05:00'); // = Fri 12:59 in Taipei
  assert.equal(shortDate(endOfThursdayNY, 'America/New_York'), 'Thu, Dec 10');
  assert.equal(shortDate(endOfThursdayNY, 'Asia/Taipei'), 'Fri, Dec 11');
});

test('unknown or missing zone falls back without throwing', () => {
  const t = Date.parse('2026-12-10T12:00:00Z');
  assert.match(shortDate(t, 'Not/AZone'), /Dec 1[01]/);
  assert.match(shortDate(t), /Dec 1[01]/);
});
