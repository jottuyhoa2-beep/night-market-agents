import { generate } from './core/generate.js';

self.onmessage = (ev) => {
  const { cfg, seed } = ev.data;
  let level = null;
  for (let i = 0; i < 6 && !level; i++) level = generate(cfg, seed + i * 7919);
  self.postMessage(level);
};
