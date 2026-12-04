const w = (b) => `<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">${b}</svg>`;
export const ICONS = {
  coin: w('<circle cx="12" cy="12" r="8"/><path d="M9.5 9.5c.5-1 1.5-1.4 2.5-1.4 1.5 0 2.5.8 2.5 1.9 0 2.6-5 1.4-5 4 0 1.1 1 1.9 2.5 1.9 1 0 2-.4 2.5-1.4M12 6.5v1.6M12 15.9v1.6"/>'),
  heart: w('<path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z"/>'),
  home: w('<path d="M4 11 12 4l8 7"/><path d="M6 10v9h12v-9"/><path d="M6 19v2M18 19v2M10 19v-5h4v5"/>'),
  tree: w('<path d="M12 21v-8"/><path d="M12 13c-4 0-6-2-6-4.5S8.5 4 12 4s6 2 6 4.5S16 13 12 13z"/><path d="M8 21c1-3 2.5-4 4-4s3 1 4 4"/>'),
  wave: w('<path d="M2 15c2.5 0 2.5-2 5-2s2.5 2 5 2 2.5-2 5-2 2.5 2 5 2"/><path d="M2 19c2.5 0 2.5-2 5-2s2.5 2 5 2 2.5-2 5-2 2.5 2 5 2"/><path d="M12 11V3M9 6l3-3 3 3"/>'),
  eye: w('<path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>'),
  sound: w('<path d="M4 9v6h4l5 4V5L8 9z"/><path d="M16.5 8.5a5 5 0 0 1 0 7"/><path d="M19 6a8.5 8.5 0 0 1 0 12"/>'),
  help: w('<circle cx="12" cy="12" r="9"/><path d="M9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.7.3-1 .8-1 1.5V14"/><path d="M12 17.5v.01"/>'),
  menu: w('<path d="M4 7h16M4 12h16M4 17h16"/>'),
  close: w('<path d="M6 6l12 12M18 6 6 18"/>'),
  mangrove: w('<path d="M12 12V6"/><path d="M12 7c-3 0-5-1.5-5-3.2C7 2.5 9 2 12 2s5 .5 5 1.8C17 5.5 15 7 12 7z"/><path d="M12 12c-2 1-4 3-5 8M12 12c2 1 4 3 5 8M12 12v8M9 14c-1 2-1.5 4-1.5 6M15 14c1 2 1.5 4 1.5 6"/><path d="M3 20h18" opacity=".5"/>'),
  oyster: w('<path d="M4 15c0-4 3.6-7 8-7s8 3 8 7c-2.6 1.5-5.2 2-8 2s-5.4-.5-8-2z"/><path d="M8 10.5 9 16M12 9.5V17M16 10.5 15 16"/><path d="M2 20c2.5 0 2.5-1.5 5-1.5S9.5 20 12 20s2.5-1.5 5-1.5S19.5 20 22 20" opacity=".6"/>'),
  rice: w('<path d="M12 21V9"/><path d="M12 9c0-3 1.5-5 4-6-.3 3-1.6 5-4 6zM12 13c0-3-1.5-5-4-6 .3 3 1.6 5 4 6zM12 16c0-2.5 1.5-4 4-5-.3 2.5-1.6 4-4 5z"/><path d="M5 21h14"/>'),
  mixed: w('<rect x="3" y="12" width="18" height="8" rx="1.5"/><path d="M8 12V6M8 7c0-2 1-3 2.5-3.6-.2 2-1 3-2.5 3.6M8 9c0-2-1-3-2.5-3.6.2 2 1 3 2.5 3.6"/><path d="M14 16c1.2-1.6 3.2-1.6 4.5 0-1.3 1.6-3.3 1.6-4.5 0zM18.5 16l1.5-1v2z"/>'),
  sluice: w('<path d="M4 21V7M20 21V7M3 7h18"/><path d="M7 9h10v7H7z"/><path d="M7 12.5h10" opacity=".6"/><circle cx="12" cy="4" r="1.6"/><path d="M12 5.6V7"/><path d="M2 19c1.6 0 1.6-1 3.2-1M18.8 18c1.6 0 1.6 1 3.2 1" opacity=".6"/>'),
  pond: w('<rect x="3" y="8" width="18" height="11" rx="2"/><path d="M6 13c1.5 0 1.5-1 3-1s1.5 1 3 1 1.5-1 3-1 1.5 1 3 1"/><circle cx="16" cy="5" r="2"/><path d="M16 3v4M14 5h4"/>'),
  dike: w('<path d="M3 19h18"/><path d="M6 19V10h12v9"/><path d="M6 13h12M10 10v3M14 13v3M10 16v3"/><path d="M2 9c1.3 0 1.3-1 2.6-1" opacity=".6"/>'),
  hall: w('<path d="M3 10 12 4l9 6"/><path d="M5 10v10h14V10"/><path d="M9 20v-5h6v5"/><path d="M12 4V1.5h3V3h-3"/>'),
  restore: w('<path d="M4 20c4-1 6-4 8-9"/><path d="M12 11c1.5-3 4-5 8-6-1 4-3 6.5-6 8"/><path d="M3 4l5 5M8 4 3 9" opacity=".7"/>'),
};
export const STAR = '<svg viewBox="0 0 24 24"><path fill="currentColor" d="M12 2.5l2.9 6.1 6.6.8-4.9 4.6 1.3 6.6L12 17.3l-5.9 3.3 1.3-6.6-4.9-4.6 6.6-.8z"/></svg>';
