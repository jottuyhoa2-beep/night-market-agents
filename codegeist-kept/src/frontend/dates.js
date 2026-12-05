// Plain date helpers (no @forge/react import) so they can be unit-tested.

/**
 * "Thu, Dec 10" for a due timestamp, shown in the promiser's own time zone when known.
 * A promise made "by Thursday" in New York ends at 23:59 New York time, which is already
 * Friday in Taipei; showing the promiser's day keeps the date matching what they said.
 */
export function shortDate(ms, timeZone) {
  const opts = { weekday: 'short', month: 'short', day: 'numeric' };
  if (timeZone) {
    try {
      return new Date(ms).toLocaleDateString('en-US', { ...opts, timeZone });
    } catch (e) {
      // Unknown/invalid zone name: fall back to the viewer's zone.
    }
  }
  return new Date(ms).toLocaleDateString('en-US', opts);
}
