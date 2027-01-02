// OpenGame hooks: ready, pause and mute from the page, the game's scoreboards and achievements.
// Everything here is optional: outside OpenGame, or when the platform is down, the game plays on.
import { og } from '@opengamehq/sdk';

let started = null;
export function startPlatform(sound) {
  try {
    started = og.init();
    og.onPause((p) => sound.setPaused(p));
    og.audio.onHostMute((m) => sound.setHost(m));
  } catch (e) { started = Promise.resolve(); }
  return started;
}

export async function markReady() {
  try { await started; og.ready(); } catch (e) {}
}

const sent = new Set();
export async function unlock(id) {
  if (sent.has(id)) return;
  sent.add(id);
  try { await started; await og.achievements.unlock(id); } catch (e) {}
}

export async function submitScore(board, score, meta) {
  try { await started; const r = await og.leaderboard(board).submit(score, meta); return r; } catch (e) { return { ok: false }; }
}

export async function topScores(board) {
  try { await started; const r = await og.leaderboard(board).top({ limit: 5 }); return r.ok ? r.value.entries : null; } catch (e) { return null; }
}
