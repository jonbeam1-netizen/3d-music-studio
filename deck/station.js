// The DJ deck beside the big desk as a station of the studio (the shape is told in stations/stations.js): walk up, the robot goes
// around the booth and stands behind it. One player at a time; friends see his hands, the records and the lights, and hear it.
// Shapes: deck/booth.js. Screen: deck/screen.js. Songs, sound and what goes over the line: deck/decks.js.
import * as T from '../lib/three.module.min.js';
import { clamp, damp } from '../core/util.js';
import { Kit, assemble, cap, faderCap } from '../gear/kit.js';
import { Values, knobGeo } from '../gear/parts.js';
import { sheetOf } from '../gear/front.js';
import { TableNet } from '../tables/net.js';
import { BY, KNOBS } from './controls.js';
import { Decks, ONLY_YOU } from './decks.js';
import { Booth, CROSS, FADER, MARKS, PD, PLATE, PW, PZ, SIDE, SPOT, STAND, TEMPO, TOP, at as A } from './booth.js';
import { DeckScreen } from './screen.js';
import { DeckHands } from './hands.js';

const ID = 'deck', SIDES = [0, 1], NONE = { song: null, loading: '', wrong: '', second: 0, seconds: 0, speed: 0, angle: 0, playing: false, touched: false, bpm: 0, key: '', beat: 0, loop: null, cues: [], peak: 0 };
/** Letters of the two sides: they are printed on the keys. */
const PADS = [['1', '2', '3', '4', 'Q', 'W', 'E', 'R'], ['7', '8', '9', '0', 'U', 'I', 'O', 'P']], PLAY = ['A', 'L'], CUE = ['S', 'K'], LOOP = ['D', 'J'], SCRATCH = [['Z', 'X', 'C'], ['N', 'M', ',']], HOW = ['SLOW', 'QUICK', 'LONG'];
const codeOf = (l) => (l === ',' ? 'Comma' : /\d/.test(l) ? 'Digit' + l : 'Key' + l), CODES = { Space: 'start', KeyG: 'fx1.on' };
for (const s of SIDES) { PADS[s].forEach((l, i) => { CODES[codeOf(l)] = `pad${s}.${i + 1}`; }); SCRATCH[s].forEach((l, i) => { CODES[codeOf(l)] = `scratch${s}.${i}`; }); CODES[codeOf(PLAY[s])] = 'play' + s; CODES[codeOf(CUE[s])] = 'cue' + s; CODES[codeOf(LOOP[s])] = 'loop' + s; }

/** sound, clock, robot, camera, view (the canvas): of the game; desk(): the big desk; friends(): the game's Friends */
export function deckStation({ scene, room, sound, clock, robot, camera, view, desk = null, friends = null }) {
  const holder = new T.Group(); holder.position.set(SPOT.x, room.groundY(SPOT.x, SPOT.z), SPOT.z); holder.rotation.y = SPOT.rot; scene.add(holder);
  const booth = new Booth(room.materials), { group, panel } = booth, decks = new Decks({ sound, clock, desk }), screen = new DeckScreen(group, decks), body = new DeckHands(STAND); holder.add(group); holder.updateMatrixWorld(true);
  const values = new Values(KNOBS.map((k) => (k.step ? { ...k, steps: Array.from({ length: k.max - k.min + 1 }, (_, i) => { const n = i + k.min; return n > 0 ? '+' + n : String(n); }) } : k))), kit = new Kit(ID, { panel, group, values }), V = new T.Vector3();
  values.port = { param: (id, v) => decks.set(id, v), changed() {} };
  let used = null, net = null, time = 0, views = [NONE, NONE], own = null, grab = null, hover = null, slide = 0, note = '', noteLeft = 0, learned = 0, both = 0, way = null, songs = null, sent = 0, picker = null, startedAt = 0;
  const mine = () => used === places[0] && !!robot.pose, playing = () => views[0].playing || views[1].playing, flash = new Map();
  const later = (t) => { note = t; noteLeft = 6; };

  // ---- the controls ----
  const sheet = (w, h, size, more = {}) => ({ ...sheetOf(w, h, size), ...more }), two = { wrap: true, weight: 800 }, X = (s, v) => (s ? v : -v);
  kit.kind('knob', { look: 'knob', geo: () => knobGeo(0.0150, 0.0140, 12, { skirt: '#2a2422', ridge: '#191514', cap: '#ffffff', mark: '#17131a' }), y: 0.0003, roughness: 0.55 }).kind('volume', { look: 'fader', geo: faderCap(0.0300, 0.0150, 0.0170, '#1b1a20'), y: 0.0078, roughness: 0.45 })
    .kind('cross', { look: 'switch', geo: () => { const g = faderCap(0.0420, 0.0180, 0.0220, '#1b1a20')(); return g.rotateY(Math.PI / 2); }, y: 0.0092, sink: 0, roughness: 0.42 })
    .kind('small', { geo: cap(0.0560, 0.0100, 0.0290, 0.0040), y: 0.0050, roughness: 0.62, words: sheet(0.0500, 0.0190, 52) }).kind('tall', { geo: cap(0.0580, 0.0100, 0.0370, 0.0040), y: 0.0050, roughness: 0.62, words: sheet(0.0520, 0.0310, 46, two) }).kind('bit', { geo: cap(0.0400, 0.0100, 0.0270, 0.0040), y: 0.0050, roughness: 0.62, words: sheet(0.0350, 0.0200, 58) })
    .kind('wide', { geo: cap(0.1180, 0.0100, 0.0290, 0.0040), y: 0.0050, roughness: 0.62, words: sheet(0.1140, 0.0200, 54) }).kind('pad', { geo: cap(A.pads.w, 0.0090, A.pads.d, 0.0044, 3), y: 0.0045, sink: 0.0030, roughness: 0.70, words: sheet(0.0400, 0.0300, 84) })
    .kind('round', { geo: () => new T.CylinderGeometry(0.0335, 0.0355, 0.0130, 44).translate(0, 0, 0), y: 0.0065, sink: 0.0036, roughness: 0.60, words: sheet(0.0560, 0.0420, 58, two) }).kind('start', { geo: () => new T.CylinderGeometry(0.0400, 0.0430, 0.0170, 56), y: 0.0085, sink: 0.0050, roughness: 0.55, words: sheet(0.0700, 0.0480, 74, two) });
  const button = (set, id, label, tip, text, x, z, w, d, o = {}) => kit.add(set, { id, label, tip, text, x, z, w, d, h: 0.014, ...o });
  const press = (s, what) => ({ act: () => { decks.press(s + 1, what, true); }, up: () => { if (what === 'cue') decks.press(s + 1, what, false); } });
  for (const s of SIDES) {
    const c = `c${s + 1}.`, col = SIDE[s], pale = s ? '#c6eee6' : '#ffe0b0', sx = (s ? 1 : -1) * PLATE.x; for (const [id, z] of A.knobs) kit.add('knob', { id: c + id, param: c + id, x: X(s, 0.130), z, w: 0.040, d: 0.044, h: 0.018, color: '#f4ead4' });
    kit.add('knob', { id: c + 'filter', param: c + 'filter', x: X(s, 0.130), z: A.filter - 0.0040, w: 0.046, d: 0.046, h: 0.018, color: col, shows: (v) => (Math.abs(v) < 0.02 ? 'open' : v < 0 ? 'only deep' : 'only bright') });
    kit.add('volume', { id: c + 'fader', param: c + 'fader', x: X(s, FADER.x), z: FADER.z, w: 0.044, d: FADER.travel + 0.022, h: 0.018, travel: FADER.travel, color: col }); kit.add('volume', { id: c + 'tempo', param: c + 'tempo', x: X(s, TEMPO.x), z: TEMPO.z, w: 0.044, d: TEMPO.travel + 0.022, h: 0.018, travel: TEMPO.travel, color: '#f4ead4', shows: () => (views[s].bpm ? views[s].bpm.toFixed(1) + ' beats a minute' : 'a little faster or slower') });
    const on = (id) => ({ param: c + id, lit: () => (decks.get(c + id) ? 0.55 : 0), tint: () => (decks.get(c + id) ? col : '#cfc3a8') }); button('small', c + 'sync', 'IN TIME', undefined, 'IN TIME', X(s, A.sync[0]), A.sync[1], 0.058, 0.031, on('sync')); button('tall', c + 'slip', 'LAND ON BEAT', undefined, 'LAND ON BEAT', X(s, A.slip[0]), A.slip[1], 0.060, 0.039, on('slip'));
    button('small', 'song' + s, 'CHOOSE SONG', 'Opens the list of songs on the screen', 'SONGS', X(s, A.song[0]), A.song[1], 0.058, 0.031, { color: pale, act: () => screen.open(screen.page === 'songs' && screen.side === s ? 'play' : 'songs', s), lit: () => (screen.page === 'songs' && screen.side === s ? 0.6 : 0) });
    HOW.forEach((t, i) => button('small', `scratch${s}.${i}`, 'SCRATCH, ' + t, 'The robot scratches by itself, in time, and lands on the beat', `${SCRATCH[s][i]}  ${t}`, X(s, A.scratch[0]), A.scratch[1][i], 0.058, 0.031, { color: pale, act: () => { decks.scratch(s + 1, i); learn(3); } }));
    // the row under the record
    let x = sx - 0.1170; const row = (set, id, w, ...o) => { button(set, id + s, o[0], o[1], o[2], x + w / 2, A.row, w, 0.030, { color: pale, ...press(s, id), ...o[3] }); x += w + 0.0055; };
    row('small', 'loop', 0.056, 'LOOP', 'Goes around the last beats again and again. Once more: on with the song', 'LOOP ' + LOOP[s], { lit: () => (views[s].loop ? 1.1 : 0), tint: () => (views[s].loop ? col : pale) }); row('bit', 'half', 0.040, 'SHORTER', 'Half as long a loop', '\u00F7 2'); row('bit', 'double', 0.040, 'LONGER', 'Twice as long a loop', '\u00D7 2'); row('bit', 'back', 0.040, 'BACK', 'Four beats back', '\u25C2 4'); row('bit', 'on', 0.040, 'ON', 'Four beats on', '4 \u25B8');
    for (let i = 0; i < 8; i++) button('pad', `pad${s}.${i + 1}`, 'JUMP TO PART ' + (i + 1), 'Jumps to the mark of the same colour in the song. An empty one sets a mark here. With Shift: takes the mark away', PADS[s][i], sx + (i % 4 - 1.5) * A.pads.step, A.pads.z[i >> 2], A.pads.w + 0.002, A.pads.d + 0.002, { act: () => { decks.press(s + 1, (shift ? 'wipe' : 'pad') + (i + 1), true); hit[s][i] = 1; learn(4); }, tint: () => (views[s].cues?.[i] != null ? MARKS[s][i] : '#3d4a44'), lit: () => (views[s].cues?.[i] != null ? 0.30 + 1.3 * hit[s][i] : 0), inkNow: () => (views[s].cues?.[i] != null ? '#1c0f0c' : '#d8ccb0') });
    button('round', 'cue' + s, 'CUE', 'Stopped: puts the start mark here, and plays as long as you hold it. Playing: back to the start mark', 'CUE ' + CUE[s], X(s, A.cue[0]), A.cue[1], 0.058, 0.058, { color: '#efe2c4', sx: 0.80, sz: 0.80, ...press(s, 'cue'), lit: () => (views[s].song && !views[s].playing ? 0.35 : 0) }); button('round', 'play' + s, 'PLAY', 'Starts and stops this record', 'PLAY ' + PLAY[s], X(s, A.play[0]), A.play[1], 0.072, 0.072, { color: col, ...press(s, 'play'), lit: () => (views[s].playing ? 1.0 : 0.04) });
  }
  const hit = [Array(8).fill(0), Array(8).fill(0)]; let shift = false;
  kit.choice('wide', { id: 'fx1.kind', param: 'fx1.kind', x: 0, z: -0.2165, w: 0.120, d: 0.031, h: 0.014, arrows: true, plain: BY.get('fx1.kind').steps.map((t) => `\u25C2 ${t} \u25B8`), shows: (v) => BY.get('fx1.kind').steps[v], color: '#efe2c4' });
  kit.add('knob', { id: 'fx1.amount', param: 'fx1.amount', x: -0.036, z: -0.1735, w: 0.042, d: 0.042, h: 0.018, color: '#f4ead4' }); kit.add('knob', { id: 'fx1.beats', param: 'fx1.beats', x: 0.036, z: -0.1735, w: 0.042, d: 0.042, h: 0.018, color: '#f4ead4', shows: (v) => BY.get('fx1.beats').steps[v] + ' beat' });
  button('wide', 'fx1.on', 'EFFECT ON', undefined, 'EFFECT ON  G', 0, -0.1170, 0.120, 0.031, { param: 'fx1.on', lit: () => (decks.get('fx1.on') ? 1.1 : 0), tint: () => (decks.get('fx1.on') ? '#ff8f7a' : '#efe2c4') });
  kit.add('knob', { id: 'master', param: 'master', x: 0, z: -0.066, w: 0.042, d: 0.042, h: 0.018, color: '#ffffff' });
  button('start', 'start', 'START', 'Two songs start together, in time with each other. Once more: everything stops', null, 0, A.start, 0.086, 0.086, { h: 0.018, texts: ['START SPACE', 'STOP SPACE', 'WAIT ...'], says: () => (busy() ? 'WAIT ...' : playing() ? 'STOP SPACE' : 'START SPACE'), act: start, tint: () => (playing() ? '#e9d6b0' : '#ffcf6a'), lit: () => (playing() ? 0.05 : 0.75 + 0.45 * Math.sin(time * 4.2)) });
  kit.add('cross', { id: 'cross', param: 'cross', kind: 'slider', x: 0, z: CROSS.z, w: CROSS.travel + 0.036, d: 0.052, h: 0.022, travel: CROSS.travel, color: '#fff3da', tip: 'Left: song 1. Right: song 2. In between: both, always in time (arrow keys)', shows: (v) => (v < 0.02 ? 'only song 1' : v > 0.98 ? 'only song 2' : Math.abs(v - 0.5) < 0.03 ? 'both' : v < 0.5 ? 'more of song 1' : 'more of song 2') });
  kit.done(); for (const s of SIDES) kit.more([{ id: 'plate' + s, plate: s, kind: 'button', get label() { return learned < 3 || !views[s].song ? 'RECORD ' + (s + 1) : ''; }, get tip() { return this.label && 'Hold it and pull it to and fro: it scratches'; }, on: panel, x: X(s, PLATE.x), z: PLATE.z, w: PLATE.r * 1.76, d: PLATE.r * 1.76, h: PLATE.y }]);
  // ---- the glass: its keys change with the page ----
  const fixed = kit.controls.length, tipOf = (id) => (id.endsWith('.beat') ? 'The beat was found too fast or too slow: halve or double it' : BY.get(id)?.tip);
  screen.onKeys = (list) => { for (const c of kit.controls.splice(fixed)) delete kit.by[c.id]; kit.more(list.map((k) => { const deep = k.id.startsWith('deep:') ? k.id.slice(5) : null; return { id: 'glass:' + k.id, glass: k.id, deep, kind: 'button', label: k.label || reads(deep)[0], tip: k.tip || tipOf(deep), on: screen.group, x: k.cx, z: k.cz, w: k.cw, d: k.cd, h: 0.004, low: -0.004 }; })); };
  function reads(id) {
    const m = /^c([12])\.beat$/.exec(id); if (m) { const o = views[m[1] - 1].song; return ['BEAT  \u00F72  \u00D72', o ? String(Math.round(o.bpm)) : 'no song']; } const k = BY.get(id), v = decks.get(id), l = (id.startsWith('fx2') ? '2ND ' : '') + k.label;
    return [id === 'fx2.on' ? '2ND EFFECT ON' : id === 'fx1.to' ? 'EFFECT ON WHAT' : id === 'fx2.to' ? '2ND ON WHAT' : l, k.steps ? k.steps[v - k.min].replace(/^(\d)$/, id.endsWith('.to') ? 'Song $1' : '$1') : k.step ? (v > 0 ? '+' : '') + v : id === 'curve' ? (v < 0.34 ? 'Smooth' : v > 0.66 ? 'Sharp' : 'Between') : id === 'brake' ? (v < 0.05 ? 'At once' : Math.round(v * 100) + ' %') : (k.min < 0 && v > 0 ? '+' : '') + Math.round(v * 100) + (k.min < 0 ? '' : ' %')];
  }
  function deeper(id, d) {
    const m = /^c([12])\.beat$/.exec(id); if (m) { decks.fixBeat(+m[1], { bpm: d < 0 ? 'half' : 'double' }); return; } const k = BY.get(id), v = decks.get(id); let to = k.steps || k.step ? v + d : Math.round((v + d * (k.max - k.min) / (id === 'curve' ? 2 : 10)) * 100) / 100; const top = id.endsWith('.to') ? 2 : k.max;
    if (k.steps) to = to < k.min ? top : to > top ? k.min : to; decks.set(id, clamp(to, k.min, top));
  }
  function glass(c) {
    const id = c.glass; if (c.deep) { deeper(c.deep, (c.hx ?? 1) < 0 ? -1 : 1); return; } if (id.startsWith('songs')) { screen.open('songs', +id[5]); return; } if (id === 'more') screen.open('more'); else if (id === 'close') screen.open('play'); else if (id === 'up' || id === 'down') screen.scroll(id === 'up' ? -1 : 1); else if (id === 'files') files();
    else if (id.startsWith('line')) { const s = +id[4], v = views[s]; if (v.song) decks.seek(s + 1, clamp((c.hx ?? 0) / c.w + 0.5, 0, 0.995) * v.seconds); } else if (id.startsWith('song:')) { decks.load(screen.side + 1, id.slice(5)); screen.open('play'); }
  }
  // ---- own music files: from the button, or dropped onto the window ----
  function files() { if (!picker) { picker = document.createElement('input'); picker.type = 'file'; picker.multiple = true; picker.accept = 'audio/*,.mp3,.wav,.ogg,.flac,.m4a,.aac,.opus'; picker.addEventListener('change', () => { bring([...picker.files], screen.side); picker.value = ''; }); } picker.click(); }
  async function bring(list, s) { if (!list.length) return; try { const all = await decks.addFiles(list); if (all.wrong?.length) later(`This is not music I can read: ${all.wrong[0]}`); if (all[0]) { decks.load(s + 1, all[0].id); screen.open(all.length > 1 ? 'songs' : 'play', s); } } catch (e) { later(e.message); } }
  for (const type of ['dragover', 'drop']) addEventListener(type, (e) => { if (!mine() || ![...(e.dataTransfer?.types || [])].includes('Files')) return; e.preventDefault(); e.stopPropagation(); if (type === 'drop') bring([...e.dataTransfer.files], e.clientX < innerWidth / 2 ? 0 : 1); }, true);

  // ---- START, and what to try next ----
  const busy = () => !!(views[0].loading || views[1].loading) && time - startedAt < 20 && startedAt > 0 && !playing();
  function start() { if (playing()) { decks.stop(); startedAt = 0; return; } if (busy()) return; startedAt = time || 1e-3; if (screen.page !== 'play') screen.open('play'); learn(1); decks.party().catch((e) => later(e.message)); }
  const learn = (n) => { if (learned === n - 1) learned = n; };
  function hint() {
    if (noteLeft > 0) return [note, '']; if (views.some((v) => v.song && !v.song.everybody)) return ONLY_YOU.split(/(?<=\.) /); if (busy()) return ['The songs are being put on ...', '']; if (!playing()) return ['Press the big START button', 'Two songs play in time by themselves'];
    return [['', ''], ['Pull the slider at the front', 'to the right: song 2 comes in'], ['Hold a record and pull it to and fro', 'or press Z, X, C: it scratches by itself'], ['1 2 3 4 jump to a part of song 1', '7 8 9 0 to a part of song 2'], ['Now play! Turn a FILTER knob', 'or press G for an effect']][learned || 1];
  }
  // ---- the mouse on a record: every little movement counts, also those between two pictures ----
  const ray = new T.Raycaster(), ndc = new T.Vector2(), flat = new T.Plane(), up = new T.Vector3(), P = new T.Vector3(), aim = (e) => { const r = view.getBoundingClientRect(); ndc.set((e.clientX - r.left) / r.width * 2 - 1, 1 - (e.clientY - r.top) / r.height * 2); ray.setFromCamera(ndc, camera); return ray.ray; };
  const spotOn = (e, s) => { up.set(0, 1, 0).transformDirection(panel.matrixWorld); flat.setFromNormalAndCoplanarPoint(up, panel.localToWorld(V.set(0, PLATE.y, 0))); if (!aim(e).intersectPlane(flat, P)) return null; panel.worldToLocal(P); return [P.x - X(s, PLATE.x), P.z - PLATE.z]; };
  let last = null; addEventListener('pointerdown', (e) => { last = e; }, true);
  addEventListener('pointermove', (e) => {
    last = e; shift = e.shiftKey; if (used !== places[0]) return; if (!grab) { const g = screen.group; up.set(0, 1, 0).transformDirection(g.matrixWorld); flat.setFromNormalAndCoplanarPoint(up, g.getWorldPosition(V)); hover = null; if (aim(e).intersectPlane(flat, P)) { g.worldToLocal(P); hover = screen.keys.find((k, i) => { const c = kit.controls[fixed + i]; return c && Math.abs(P.x - c.x) < c.w / 2 && Math.abs(P.z - c.z) < c.d / 2; })?.id ?? null; } return; }
    const all = e.getCoalescedEvents?.() || []; for (const q of all.length ? all : [e]) { const p = spotOn(q, grab.s); if (!p) continue; const r = Math.hypot(p[0], p[1]); if (r < 0.012) continue; const a = Math.atan2(p[1], p[0]), d = Math.atan2(Math.sin(a - grab.a), Math.cos(a - grab.a)); grab.a = a; grab.far += Math.abs(d); grab.sum += d; if (d) decks.turn(grab.s + 1, d, true, q.timeStamp); } if (grab.far > 1.5) learn(3);
  }, true);
  const skew = [0, 0]; // the record in one's own hand is drawn exactly where the hand is; the sound thread's own count comes a moment later and drifts a little
  const take = (s) => { if (!views[s].song) { later(views[s].loading ? 'The record is being put on ...' : 'There is no record on this side yet: CHOOSE SONG'); return; } const p = last ? spotOn(last, s) : null; grab = { s, a: p ? Math.atan2(p[1], p[0]) : 0, p, far: 0, sum: 0, base: views[s].angle + skew[s] }; decks.touch(s + 1, true); }, drop = () => { if (!grab) return; decks.touch(grab.s + 1, false); grab = null; };

  // ---- the shape of a machine ----
  kit.reach = (c) => { if (!c.set) return; const p = kit.at(c, c.id === 'cross' ? 0 : c.kind === 'slider' ? c.travel * (0.5 - (c.shown ?? 0.5)) : 0); if (c.id === 'cross') p[0] += CROSS.travel * ((c.shown ?? 0.5) - 0.5); body.reach(p, c.kind === 'button', 1.0); };
  const cameraAt = { eye: [0, 2.03, 0.200], look: [0, 0.965, -0.112], fov: 46.5 }, down = new Set();
  const front = assemble(kit, {
    info: { id: ID, name: 'DJ deck', short: 'DJ DECK' }, group, hands: { update: () => own || body.update(0, null) }, rail: { y: TOP, z: PZ + PD / 2 }, stand: STAND, tall: 1.42, camera: cameraAt, clear: () => 0, plays: 'DJ deck', sound: null,
    hint: 'Space: start. Arrows: from song to song. Pull a record: scratch. Esc: leave',
    press(c) { if (c.plate !== undefined) { take(c.plate); return true; } if (c.glass) { glass(c); return true; } if (c.id === 'cross') { const u = clamp((c.hx ?? 0) / c.travel + 0.5, 0, 1); if (Math.abs(u - decks.get('cross')) * c.travel > 0.013) values.set('cross', u); c.held = true; kit.tell(c); learn(2); return true; } },
    release(c) { if (c.plate !== undefined) drop(); c.up?.(c); },
    turn(c, amount, dx, dy) { if (c.id !== 'cross') return false; const to = clamp((c.rawOf === decks.get('cross') ? c.raw : decks.get('cross')) + dx / (c.travel * innerHeight * 1.18), 0, 1); values.set('cross', to); c.raw = to; c.rawOf = decks.get('cross'); kit.tell(c); if (to > 0.3) learn(2); return true; },
    text: (id) => { const c = kit.by[id]; return !c?.param || c.kind === 'button' ? '' : c.shows ? c.shows(values.v[c.param]) : values.text(c.param); },
    key(code, on) {
      if (code === 'ShiftLeft' || code === 'ShiftRight') { shift = on; return false; } if (code === 'ArrowLeft' || code === 'ArrowRight') { const d = code === 'ArrowLeft' ? -1 : 1; if (on) slide = d; else if (slide === d) slide = 0; return true; }
      const id = CODES[code]; if (!id) return false; if (on === down.has(code)) return id; on ? down.add(code) : down.delete(code); if (!on) front.release(id); else if (mine()) front.press(id); return id;
    },
    letGo() { drop(); slide = 0; for (const code of down) kit.by[CODES[code]]?.up?.(); down.clear(); }, stop() { drop(); decks.stop(); },
  });
  Object.defineProperty(front, 'running', { get: playing }); Object.defineProperty(front, 'hands', { get: () => own, set() {} });

  // ---- the places: behind the deck, and the way around it, past its right end ----
  const box = new T.Box3().setFromObject(group), at = (x, z) => { V.set(x, 0, z); return holder.localToWorld(V); }, mineAt = (x, z) => { P.set(x, 0, z); return holder.worldToLocal(P); };
  const ask = () => (net?.taken.size ? '' : 'Play the DJ deck'), WAY = [[STAND.x, STAND.z, STAND.heading], [1.13, 0.66, -Math.PI / 2, 0], [1.17, -0.62, 0, 1]];
  const zone = (x, z) => { const p = mineAt(x, z); return p.z > 0.36 && p.x < 0.95 ? 0 : p.z > -0.30 ? 1 : 2; }, step = (i) => ({ info: front.info, name: 'DJ deck', tall: 1.42, group, panel, controls: [], by: {}, sound: null, camera: cameraAt, stand: { x: WAY[i][0], z: WAY[i][1], heading: WAY[i][2] }, get hint() { return front.hint; }, hands: null, running: false, clear: () => 0.70, press() {}, release() {}, turn() {}, key: () => false, letGo() {}, stop() {}, text: () => null, wall: { get walk() { const p = at(WAY[i][0], WAY[i][1]); return Math.hypot(p.x - robot.x, p.z - robot.z) < 0.34 ? places[WAY[i][3]] : null; } } });
  const places = WAY.map((_, i) => ({ id: ID + (i + 1), holder, place: { x: at(0, 0).x, z: at(0, 0).z, rot: SPOT.rot, name: 'DJ deck' }, gear: i ? step(i) : front, fixed: true, own: true, get ask() { return ask(); }, box, s: i, near: (x, z) => { if (net?.taken.size || zone(x, z) !== i) return Infinity; const p = mineAt(x, z); return Math.hypot(Math.max(0, Math.abs(p.x) - 0.85), Math.max(0, Math.abs(p.z) - 0.36)) / 0.95; } }));
  /** Behind the booth there is no way ahead: after leaving, the robot walks out by itself, and any key takes over. */
  const out = () => { way = [1, 2].map((i) => { const v = at(WAY[i][0], WAY[i][1]); return { x: v.x, z: v.z, heading: SPOT.rot + (i === 1 ? Math.PI / 2 : Math.PI) }; }); robot.goal = way[0]; };
  function goOut() { if (robot.goal !== way[0]) { way = null; return; } const d = Math.hypot(way[0].x - robot.x, way[0].z - robot.z); if (d < 0.40 && way.length > 1) { way.shift(); robot.goal = way[0]; } else if ((way.length < 2 && d < 0.30) || robot.move.k > 0 || way[0].t > 3) robot.goal = way = null; }

  // ---- friends: whoever stands at the deck says what his hands do; every PC makes the sound itself ----
  let count = 0, bag = null, bagAt = 0; const seen = new Map(), post = (d, must) => state.onSend?.({ w: state.me, n: ++count, ...d }, must);
  const empty = () => { if (bag) { post({ set: null, m: Object.entries(bag).map(([id, value]) => ({ do: 'set', id, value })) }, false); bag = null; } };
  const tell = (m) => { if (m.do === 'set') { (bag ||= {})[m.id] = m.value; return; } empty(); post({ m }, m.do !== 'turns' && m.do !== 'nudge'); };
  const state = {
    me: 'me', onSend: null, sendAll() { if (decks.starting) post({ state: decks.whole(net.now()) }, false); }, leave() {},
    take(d) {
      const at0 = net.taken.get(0); if (!Number.isFinite(d.n)) return; const l = seen.get(d.w) || seen.set(d.w, new Set()).get(d.w); if (l.has(d.n)) return; l.add(d.n); if (l.size > 400) for (const n of l) { l.delete(n); if (l.size < 200) break; }
      if (used === places[0] && !at0) return; if (d.state) { if (!at0 || at0 === d.w) decks.mirror(d.state, net.now()).catch(() => {}); return; } if (at0 && at0 !== d.w) return; for (const m of (Array.isArray(d.m) ? d.m : [d.m]).slice(0, 60)) { decks.take(m); shown(m); }
    },
  };
  /** His hand goes there too, and the key moves. */
  function shown(m) { if (!m || typeof m !== 'object') return; const s = m.ch - 1, c = m.do === 'set' ? kit.by[m.id] : m.do === 'scratch' ? kit.by[`scratch${s}.${m.how}`] : m.do === 'press' ? kit.by[/^pad\d$/.test(m.what) ? `pad${s}.${m.what[3]}` : m.what + s] : null; if (!c?.set) return; if (c.kind === 'button') { c.held = true; flash.set(c, 0.14); if (/^pad/.test(c.id)) hit[s][c.id.split('.')[1] - 1] = 1; } kit.reach(c); }
  decks.listen((what, x) => { if (what === 'knob') { if (values.k.has(x)) values.v[x] = decks.get(x); } else if (what === 'song') { screen.song(x); const v = decks.view(x), s = x - 1; if (booth.plates[s]) booth.plates[s].say(v.song?.name || 'No song', v.song?.by || ''); if (v.song) me.changed?.(); } else if (what === 'list') screen.song(0); else if (what === 'note') later(x); });
  for (const s of SIDES) booth.plates[s].say(s ? 'Night Bus' : 'Porch Lights', 'Made here');
  /** The records are laid on as soon as somebody comes to the deck, so that START starts at once. */
  let asked = false; function prepare() { if (asked) return; asked = true; decks.ready().then(async () => { const l = decks.list(), want = songs || []; for (const s of SIDES) if (!decks.view(s + 1).song && !decks.view(s + 1).loading) await decks.load(s + 1, l.find((e) => e.id === want[s])?.id || l[s].id); }).catch(() => { asked = false; }); }

  const me = {
    id: ID, name: 'the DJ deck', places, state, decks, booth, screen, holder, front, get net() { return net; }, get views() { return views; },
    data: () => ({ songs: SIDES.map((s) => views[s].song?.id || songs?.[s] || '') }), load(d) { if (Array.isArray(d?.songs)) songs = d.songs.slice(0, 2).map(String); },
    solids(S) { const q = at(0, -0.02); S.box(q.x, q.z, 1.70, 0.72, SPOT.rot, 0, 1.0, { cam: false }); },
    enterRoom({ id, host }) { state.me = id; seen.clear(); if (!host) decks.stop(); }, leaveRoom() { state.me = 'me'; state.onSend = null; bag = null; }, move() {}, listen() {}, quality() {},
    stop() { if (used === places[0] || !net?.taken.size) decks.stop(); },
    update(dt, now, away) {
      time += dt; net?.update(dt, now); if (now !== used) { if (used === places[0]) { front.letGo(); if (!robot.goal) out(); if (screen.page !== 'play') screen.open('play'); empty(); } else if (now) way = null; used = now; } if (way) goOut(); if (used) prepare();
      decks.out = used === places[0] && state.onSend ? tell : null; if (bag && time - bagAt > 0.05) { bagAt = time; empty(); } const friend = net?.taken.size ? [...net.taken][0] : null, his = friend?.[0] === 0;
      if (state.onSend && decks.starting && time - sent > 2 && (used === places[0] || (!friend && net.crew?.role === 'host' && playing()))) { sent = time; state.sendAll(); }
      both = friend && now && friend[1] < state.me ? both + dt : 0; if (both > 0.5) { both = 0; friends()?.game.leave(); }
      if (decks.starting) for (const s of SIDES) views[s] = decks.view(s + 1); const near = away < 9 || !!now;
      if (slide && mine()) { values.set('cross', clamp(decks.get('cross') + slide * dt * 1.1, 0, 1)); kit.reach(kit.by.cross); kit.tell(kit.by.cross); if (decks.get('cross') > 0.3) learn(2); }
      for (const [c, t] of flash) { if (t - dt <= 0) { c.held = false; flash.delete(c); } else flash.set(c, t - dt); } for (const l of hit) for (let i = 0; i < 8; i++) l[i] = damp(l[i], 0, 7, dt); noteLeft = Math.max(0, noteLeft - dt);
      const stands = now === places[0] || his, heard = views[1].playing && (!views[0].playing || decks.get('cross') > 0.5) ? 1 : 0; for (const s of SIDES) { const v = views[s], p = booth.plates[s]; if (grab?.s === s) skew[s] = grab.base + grab.sum - v.angle; const angle = v.angle + skew[s]; p.spin.rotation.y = -angle; booth.level(s, v.playing || v.touched ? Math.min(1, v.peak * 1.5) * Math.sqrt(decks.get(`c${s + 1}.fader`)) : 0); if (stands) body.record(s, v.touched, angle, grab?.s === s ? grab.p : null); }
      own = stands ? body.update(dt, playing() ? views[heard].beat : null) : null; if (now === places[0]) front.update(dt); else kit.update(dt);
      if (near) screen.update({ views, words: SIDES.map((s) => (decks.starting ? decks.words(s + 1) : 'Ready to play')), hint: hint(), hover: now === places[0] ? hover : null, reads });
    },
  };
  screen.lay(); if (friends) net = new TableNet({ kind: ID, friends, me, places }); let ticked = 0; const update = me.update; me.update = (dt, now, away) => { ticked = performance.now(); update(dt, now, away); };
  setInterval(() => { const t = performance.now(); if (t - ticked < 250) return; ticked = t; net?.update(0.25, used); if (used === places[0] && state.onSend && decks.starting) state.sendAll(); }, 500); // nothing is drawn (the big desk lies over it): friends hear on
  return me;
}
