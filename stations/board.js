// The effects board on the flowered rug: any of the six gear spots can be sent through its pedals.
import * as T from '../lib/three.module.min.js';
import * as FX from '../board/board.js';
import { nameOf } from '../mixer/strips.js';

const PLACE = { x: 7.35, z: 2.35, rot: 0.10, name: 'Middle rug' }, WAY = /^way(\d)\.(on|amount)$/;
export function boardStation({ scene, room, clock, sound, spots, moved }) {
  const holder = new T.Group(); holder.position.set(PLACE.x, room.groundY(PLACE.x, PLACE.z), PLACE.z); holder.rotation.y = PLACE.rot; holder.userData.moves = true; scene.add(holder);
  const fx = FX.build({ materials: room.materials, clock }); fx.info = FX.info; fx.tall = 0.75; holder.add(fx.group); holder.updateMatrixWorld(true);
  const all = () => fx.data().params, way = (n, p) => (p[`way${n}.on`] ? p[`way${n}.amount`] : 0), shown = [], keys = fx.hint; let glow = 0, mine = false, plugged = false, slow = 0, after = 0;
  // the mixing desk's own PEDALS knob and the board's six strips are the same thing: they always agree
  const agree = (n, p = all()) => { mine = true; sound.mixer.set('spot' + n, 'pedals', way(n, p)); mine = false; };
  // A first visit: nothing is sent here yet, so the SEND buttons of what plays glow softly, and the line says what to do next.
  const sent = (p = all()) => [1, 2, 3, 4, 5, 6].some((n) => p[`way${n}.on`]), first = () => spots.list.findIndex((s) => s.gear.running);
  const line = () => { const p = all(), i = first(); if (!sent(p)) return i < 0 ? 'Start a machine on one of the tables first, then send it through here with 1 to 6. Esc: walk away' : `Press ${i + 1} or its glowing SEND button to send your ${spots.list[i].gear.name} through here. Esc: walk away`; return fx.pedals.some((q) => p[q.id + '.on']) ? keys : 'It comes through here now. Step on a pedal: click its round switch, or press Q to Y, A to H, Z to N'; };
  let said = keys, saidAt = 0; Object.defineProperty(fx, 'hint', { get: () => said });
  const invite = (dt) => { glow += dt; if ((saidAt -= dt) < 0) { saidAt = 0.2; said = line(); } const quiet = !sent(); for (let i = 0; i < 6; i++) { const c = fx.by[`way${i + 1}.on`], on = quiet && spots.list[i].gear.running; if (on) { if (!c.asked) c.m.color(c.i, FX.WAY[i]); c.m.glow(c.i, 0.75 + 0.55 * Math.sin(glow * 3.4)); } else if (c.asked && !all()[c.param]) c.m.color(c.i, '#8b8074').glow(c.i, 0); c.asked = on; } };
  const me = {
    id: 'board', name: 'the effects board', places: [{ id: 'board', holder, place: PLACE, gear: fx, fixed: true, ask: 'Use the effects board', front: [-0.75, 0, 0.80], around: [0.72, 0.42], reach: 0.75 }],
    /** The board's own loudness, for its strip on the mixing desk. */
    get level() { return all().level; }, set level(v) { const d = fx.data(); d.params.level = v; fx.load(d); sound.setBoard({ level: v }); me.changed?.(); },
    solids: (S) => S.box(PLACE.x, PLACE.z - 0.12, 1.50, 1.05, PLACE.rot, 0, 0.62),
    data: () => fx.data(), load(d) { fx.load(d); const p = all(); for (let n = 1; n <= 6; n++) agree(n, p); },
    async listen() { await sound.plugBoard(all()); plugged = true; },
    /** The echoes and rooms of the pedals end too: down in a blink, then a fresh board with the same settings. */
    stop() { if (!plugged) return; sound.setBoard({ level: 0 }); clearTimeout(after); after = setTimeout(() => { sound.pedals = all(); sound.send({ type: 'plug', values: all() }); }, 70); },
    update(dt, used, away) {
      let other = false; for (let i = 0; i < spots.list.length; i++) { const g = spots.list[i].gear.info; if (shown[i] !== g) { shown[i] = g; other = true; } } if (other) fx.showSpots(shown.map(nameOf));
      if (used || away < 6) { fx.update(dt); invite(dt); } else if ((slow += dt) > 0.25) { fx.update(slow); slow = 0; } // far away: four looks a second are plenty
      if (used) for (const p of fx.pedals) if (p.moved) { moved(PLACE); break; } // the shadow goes with the pedal
    },
  };
  fx.plug({ noteOn() {}, noteOff() {}, unqueue() {}, changed: () => me.changed?.(), param(id, v) { sound.setBoard({ [id]: v }); const m = WAY.exec(id); if (m) agree(m[1]); } });
  sound.mixer.watch((who, id, v) => { if (mine || id !== 'pedals' || !/^spot\d$/.test(who)) return; const n = who.slice(4), d = fx.data(); d.params[`way${n}.on`] = v > 0.005 ? 1 : 0; if (v > 0.005) d.params[`way${n}.amount`] = v; fx.load(d); me.changed?.(); });
  return me;
}
