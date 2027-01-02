// Small line icons drawn as inline SVG so the UI never falls back to text glyphs.
const wrap = (body) => `<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">${body}</svg>`;
export const ICONS = {
  undo: wrap('<path d="M9 14 4 9l5-5"/><path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11"/>'),
  reset: wrap('<path d="M3 12a9 9 0 1 0 3-6.7"/><path d="M3 4v5h5"/>'),
  hint: wrap('<path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8z"/><path d="M19 17l.7 2 2 .7-2 .7-.7 2-.7-2-2-.7 2-.7z"/>'),
  sound: wrap('<path d="M4 9v6h4l5 4V5L8 9z"/><path d="M16.5 8.5a5 5 0 0 1 0 7"/><path d="M19 6a8.5 8.5 0 0 1 0 12"/>'),
  menu: wrap('<path d="M4 7h16M4 12h16M4 17h16"/>'),
  mirror: wrap('<path d="M5 19 19 5"/><path d="M7.5 20.5 20.5 7.5" opacity=".45"/><ellipse cx="12" cy="20" rx="8" ry="2" opacity=".6"/>'),
  prism: wrap('<path d="M12 2 18 10 12 20 6 10z"/><path d="M6 10h12M12 2v18" opacity=".5"/>'),
};
export const STAR = '<svg viewBox="0 0 24 24" class="star"><path fill="currentColor" d="M12 2.5l2.9 6.1 6.6.8-4.9 4.6 1.3 6.6L12 17.3l-5.9 3.3 1.3-6.6-4.9-4.6 6.6-.8z"/></svg>';
