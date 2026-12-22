// Small line drawings for buttons and tabs, all drawn for this studio.
const I = (d, extra = '') => `<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="${d}"/>${extra}</svg>`;
export const icon = {
  sound: I('M4 9.5v5h3.4L12 18.6V5.4L7.4 9.5zM15.4 9a4.2 4.2 0 0 1 0 6M18 6.6a7.6 7.6 0 0 1 0 10.8'),
  picture: I('M4 5.5h16v11H4zM9 20h6M12 16.5V20M7 13l3-3.4 2.4 2.6 1.8-1.8L17 13'),
  camera: I('M3.5 8.5h11v9h-11zM14.5 11.8l6-3v8.4l-6-3', '<circle cx="7" cy="5.6" r="1.7"/><circle cx="11.6" cy="5.6" r="1.7"/>'),
  robot: I('M6 8.5h12v9H6zM12 8.5V5M3.8 11.5v3M20.2 11.5v3M9.5 20.5h5', '<circle cx="12" cy="4" r="1.1"/><path d="M9.4 11.8v2.2M14.6 11.8v2.2"/>'),
  room: I('M12 3v4.5M7 14.2c0-3.7 2.2-6.7 5-6.7s5 3 5 6.7zM10.3 17a1.8 1.8 0 0 0 3.4 0M5 19.8l1-1.4M19 19.8l-1-1.4'),
  controls: I('M3 7h18v11H3zM8 15h8', '<path d="M6.4 10.4h.1M9.6 10.4h.1M12.8 10.4h.1M16 10.4h.1M18 13h.1M6 13h.1" stroke-width="2.4"/>'),
  help: I('M9 9.2a3 3 0 1 1 4.3 2.7c-.9.5-1.3 1-1.3 2.1M12 17.4v.1', '<circle cx="12" cy="12" r="9"/>'),
  stop: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="6" y="6" width="12" height="12" rx="2.4" fill="currentColor"/></svg>',
  friends: I('M3.500 19c0-3.300 2.200-5.500 5-5.500s5 2.200 5 5.500M15.500 13.800c2.900-.300 5 1.900 5 5.200', '<circle cx="8.500" cy="8" r="3"/><circle cx="16" cy="8.600" r="2.500"/>'),
  loudness: I('M4 17v-5M8 17V8M12 17V5M16 17v-7M20 17v-4', '<path d="M3 20.500h18"/>'),
  close: I('M6 6l12 12M18 6 6 18'),
  back: I('M9 7 4.5 11.5 9 16M5 11.5h9a5 5 0 0 1 0 10h-1.4'),
};
// pictures for the help page and the first screen
const P = (body) => `<svg viewBox="0 0 96 60" aria-hidden="true" fill="none" stroke="#f6ead2" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${body}</svg>`;
const key = (x, y, t, w = 15) => `<rect x="${x}" y="${y}" width="${w}" height="15" rx="3.4" fill="#ffc678" stroke="none"/><text x="${x + w / 2}" y="${y + 11}" text-anchor="middle" font-size="10" font-weight="700" fill="#2a1810" stroke="none">${t}</text>`;
const mouse = (x, y, on = '') => `<rect x="${x}" y="${y}" width="22" height="32" rx="11"/><path d="M${x + 11} ${y}v12M${x} ${y + 13}h22"/>${on}`;
const gear = '<path d="M54 40h34l-4-13H58z"/><circle cx="64" cy="32" r="2.2"/><circle cx="71" cy="32" r="2.2"/><circle cx="78" cy="32" r="2.2"/><path d="M60 37h22"/>';
export const drawing = {
  walk: (k) => P(key(40, 12, k[0]) + key(23, 29, k[1]) + key(40, 29, k[2]) + key(57, 29, k[3])),
  look: () => P(mouse(37, 13, '<path d="M37 26V24a11 11 0 0 1 11-11v13z" fill="#ffc678" stroke="none"/>') + '<path d="M27 29H13m4.500-4.500L13 29l4.500 4.500M69 29h14m-4.500-4.500L83 29l-4.500 4.500" stroke="#ffc678"/>'),
  zoom: () => P(mouse(37, 13, '<rect x="45.500" y="17" width="5" height="9" rx="2.500" fill="#ffc678" stroke="none"/>') + '<path d="M75 25V13m-4 4 4-4 4 4M75 33v12m-4-4 4 4 4-4" stroke="#ffc678"/>'),
  play: (k) => P(key(16, 22, k) + '<path d="M37 29h8m-3-3 3 3-3 3" stroke="#ffc678"/>' + gear),
  swap: (a, b) => P(key(6, 22, a) + key(75, 22, b) + '<path d="M30 40h36l-4-13H34zM36 36h24"/><circle cx="42" cy="32" r="2"/><circle cx="48" cy="32" r="2"/><circle cx="54" cy="32" r="2"/>'),
  turn: () => P('<circle cx="34" cy="30" r="14"/><path d="M34 30 41 20"/>' + '<path d="M64 27V13m-4.500 4.500L64 13l4.500 4.500M64 33v14m-4.500-4.500L64 47l4.500-4.500" stroke="#ffc678"/>'),
  desk: () => P(key(8, 22, 'F9', 24) + '<path d="M39 29h8m-3-3 3 3-3 3" stroke="#ffc678"/><rect x="56" y="12" width="32" height="20" rx="2"/><path d="M61 27v-6M66 27v-10M71 27v-4M76 27v-8M81 27v-5" stroke="#ffc678"/><path d="M52 38h40M57 38v11M87 38v11"/>'),
  stop: (k) => P(key(10, 22, k, 30) + '<path d="M47 29h8m-3-3 3 3-3 3" stroke="#ffc678"/><rect x="64" y="20" width="19" height="19" rx="4" fill="#f6ead2" stroke="none"/>'),
};
