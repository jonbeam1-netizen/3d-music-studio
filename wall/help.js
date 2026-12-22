// The SHOW ME button: walks back from the loudspeaker and finds the first thing that keeps the wall silent.
import { BY, IN, INS, KNOB, MODULES, OUT } from './modules.js';

/** What a module needs before anything comes out of it: one of each group */
const NEEDS = { filter: [['in']], mouth: [['in']], fold: [['in']], cross: [['a', 'b']], amp: [['l', 'r']], echo: [['l', 'r']], room: [['l', 'r']], cloud: [['l', 'r']], strings: [['hit', 'in']], kick: [['hit']], snap: [['hit']], hats: [['hit', 'open']], tock: [['hit']], split: [['beat']], listener: [['in']], mixer: [['i1', 'i2', 'i3', 'i4', 'i5', 'i6']], small: [['i1', 'i2', 'i3', 'i4']], turns: [['a', 'b', 'c', 'd']], rise: [['beat']], slide: [['in']] };
const FROM = { s: 'tone1.out', c: 'slow1.out', n: 'steps.note', b: 'clock.d8' };
/** peak(out id): how strongly that socket moves. @returns {{ text, at: control id, ok?: true, from?: control id }} at: where the light goes */
export function why(state, peak, loud) {
  const plug = (id) => state.cable(id)?.[0], name = (m) => BY[m].title, running = state.knob('clock.run'), seen = new Set();
  if (!plug('speaker.l') && !plug('speaker.r')) return { text: 'Nothing goes into the LOUDSPEAKER. Drag a cable from any cream socket to here', at: '>speaker.l', from: '<mixer.l' };
  if (state.knob('speaker.level') < 0.05) return { text: 'LEVEL on the LOUDSPEAKER is closed. Turn it up', at: 'speaker.level' };
  if (loud > 0.012) return { ok: true, text: state.knob('speaker.level') < 0.15 ? 'It plays, but LEVEL on the LOUDSPEAKER is almost closed' : 'All good: it plays. If you hear nothing, look at the volume of your computer', at: 'speaker.level' };
  const look = (m) => { // -> what is wrong in or before module m
    if (seen.has(m)) return null; seen.add(m); const M = BY[m], t = M.type, need = NEEDS[t];
    if (t === 'keys') return state.down(m === 'keys1' ? 0 : 1).size ? null : { text: `${name(m)} waits for you: play some keys`, at: null, desk: M.col / 8 };
    if (t === 'clock' || t === 'steps' || t === 'rhythm' || (t === 'chance' && !plug('chance.beat'))) { if (!running && !(t === 'steps' && plug('steps.beat'))) return { text: 'The beat stands still. Press RUN', at: 'run' }; if (t === 'steps' && ![...Array(16).keys()].some((i) => state.knob('steps.b' + i))) return { text: 'All steps are silent. Click the little squares under the steps', at: 'steps.b0' }; if (t === 'rhythm') { const o = MODULES.length && 'abcd'.split('').find((r) => ![...Array(16).keys()].some((i) => state.knob('rhythm.' + r + i))); if (o) return { text: 'This row has no beats. Click some squares', at: `rhythm.${o}0`, soft: true }; } return null; }
    if (t === 'gear') return { text: 'YOUR GEAR is silent. Start a machine on one of the six spots, or plug something else in', at: '<gear.g1' };
    if (need) for (const g of need) if (!g.some((s) => plug(`${m}.${s}`))) { const s = IN[`${m}.${g[0]}`]; return { text: `${name(m)} has nothing in ${s.label}. Drag a cable to here${s.kind === 'b' ? ' from a yellow socket' : ''}`, at: '>' + s.id, from: '<' + FROM[s.kind] }; }
    if (t === 'mixer' || t === 'small') { const on = NEEDS[t][0].filter((s) => plug(`${m}.${s}`)); if (on.every((s) => state.knob(`${m}.v${s.slice(1)}`) < 0.08)) return { text: `${name(m)}: all loudness knobs are closed. Turn one up`, at: `${m}.v${on[0].slice(1)}` }; const alive = on.filter((s) => peak(plug(`${m}.${s}`)) > 0.004); if (alive.length) { const shut = alive.find((s) => state.knob(`${m}.v${s.slice(1)}`) < 0.08); if (shut) return { text: `LOUD ${shut.slice(1)} is closed, but there is sound in it`, at: `${m}.v${shut.slice(1)}` }; } }
    if (t === 'amp' && state.knob(m + '.level') < 0.05) return { text: `${name(m)}: LEVEL is closed. Turn it up`, at: m + '.level' }; if (t === 'filter' && state.knob(m + '.cut') < 0.12) return { text: `${name(m)} is closed: turn BRIGHT up`, at: m + '.cut' }; if ((t === 'chance' && state.knob('chance.often') < 0.06)) return { text: 'CHANCE lets no beat through: turn HOW OFTEN up', at: 'chance.often' };
    let first = null; for (const s of INS) if (s.m.id === m) { const p = plug(s.id); if (!p || (peak(p) > 0.004 && OUT[p].kind !== 'b')) continue; if (s.kind === 'n') continue; const w = look(OUT[p].m.id); if (w && (!first || (first.soft && !w.soft))) first = w; } return first;
  };
  const w = look('speaker'); if (w) return w; if (!running) return { text: 'The beat stands still. Press RUN', at: 'run' };
  return { text: 'It should start in a moment. If not: press SURPRISE, UNDO brings this patch back', at: 'surprise' };
}
export { KNOB };
