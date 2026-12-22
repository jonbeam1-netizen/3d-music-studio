// The big desk: the full Wavehouse opens out of the big screen, and the screen shows the song (or the loudness) while
// everybody walks around. The song goes through the studio's own volume, meter and mute, and belongs to that floor.
import * as T from '../lib/three.module.min.js';
import { Desk } from '../desk/desk.js';
import { linkOf } from '../desk/clock.js';
import { BigScreen } from '../desk/mini.js';
import { BPM } from '../gear/steps.js';
import { DAIS } from '../world/nooks.js';

const W = 2.17, H = W * 9 / 16, Z = 9.96; // the screen; Z: the middle of the desk in the room
const pause = (ms) => new Promise((ok) => setTimeout(ok, ms)), CSS = `
  .settling .title { visibility: hidden; } .title-together, .title-online, .online-btn, .menu-online, [data-action="menu"][data-id="online"] { display: none !important; }`; // rooms are made and joined on the studio's own page (ui/friends.js)
export function deskStation({ scene, camera, sound, clock, meter, mute, wake, time, covered, left, ready, test }) {
  const holder = new T.Group(); holder.position.set(DAIS.x, DAIS.h, Z); holder.rotation.y = Math.PI; scene.add(holder);
  let drawn = false, bus = null, begun = null; // the song's way into the studio's sound; it may be asked for before the studio's own sound stands
  const desk = new Desk({
    context: () => { wake(); return sound.context; }, mute, test,
    out: () => { const c = sound.context; if (!c) return null; if (bus?.context !== c) { bus = c.createGain(); sound.start().then(() => bus.connect(sound.from('studio')), () => {}); } return bus; },
    onOpen: () => { covered(true); curtain(settle); }, onClose: () => { covered(false); left(); }, onReady: (inside) => { furnish(inside); if (!desk.isOpen && !drawn) desk.frame.style.visibility = 'hidden'; if (desk.isOpen) settle(); clock.attach(linkOf(inside)); ready?.(inside); },
  });
  /** Wavehouse moves in: no second way into a room, and a new song takes the tempo the studio has. */
  function furnish({ game, window: w }) {
    const style = w.document.createElement('style'), put = game.store.replace; style.textContent = CSS; w.document.head.append(style); w.document.body.classList.add('settling');
    game.store.replace = (song) => { if (song.name === 'New song' && !Object.keys(song.placements).length && Object.values(song.patterns).every((p) => !JSON.stringify(p).includes('"pitch"')) && song.bpm === 120 && game.room()?.status().role !== 'guest') song.bpm = clock.bpm; put(song); };
  }
  // The very first time, Wavehouse needs up to a second to open the song and paint its whole surface. That stood as a
  // frozen picture in the middle of the opening. Now the desk opens with a curtain, and it lifts when pictures flow again.
  async function curtain(work) {
    if (drawn || desk.state !== 'ready') { drawn = true; return work(); } drawn = true;
    const c = document.createElement('div'), head = document.createElement('h2'), bar = document.createElement('div'); c.className = 'wait'; c.style.opacity = '.99'; c.setAttribute('role', 'status'); head.textContent = 'Opening your song'; bar.className = 'bar'; bar.innerHTML = '<i></i>'; // .99: or the browser would not paint what lies behind
    bar.firstChild.animate([{ transform: 'scaleX(0)' }, { transform: 'scaleX(.92)' }], { duration: 1100, easing: 'cubic-bezier(.2,.7,.3,1)', fill: 'forwards' }); c.append(head, bar); desk.stage.append(c); const f = desk.frame; // still hidden since it got ready
    const picture = () => new Promise((ok) => { const t = setTimeout(() => ok(200), 200); requestAnimationFrame((a) => requestAnimationFrame((b) => { clearTimeout(t); ok(b - a); })); });
    try { await pause(290); f.style.visibility = ''; if (desk.isOpen) desk.focus(); await pause(30); await work(); await pause(60); for (let calm = 0, end = performance.now() + 1800; calm < 3 && performance.now() < end;) calm = await picture() < 45 ? calm + 1 : 0; } finally { f.style.visibility = ''; const gone = () => c.remove(); c.animate([{ opacity: 0.99 }, { opacity: 0 }], { duration: 180 }).onfinish = gone; setTimeout(gone, 400); }
  }
  let settling = null;
  /** Straight into the last song, or a new one when there is none. The studio's tempo stays what it is: the last song was only out of sight, as if the knob had been turned with it open. */
  const settle = () => settling ||= (async () => {
    const { game, window: w } = desk.inside || {}; if (!game || game.ui().screen === 'work') return; const there = async () => { for (let i = 0; i < 250 && game.ui().screen !== 'work'; i++) await pause(20); return game.ui().screen === 'work'; }, own = clock.bpm;
    game.act('continueSong'); if (!await there()) { game.act('newSong'); await there(); } w.document.body.classList.remove('settling');
    const v = game.song().bpm; if (Math.round(Math.max(BPM.min, Math.min(BPM.max, v))) !== Math.round(own)) game.store.request({ op: 'songSet', key: 'bpm', value: own }, { gesture: 'studio-tempo' });
  })().catch((e) => console.warn('The song did not open:', e)).finally(() => { settling = null; });
  const big = new BigScreen({ desk, meter }), tex = new T.CanvasTexture(big.canvas); tex.colorSpace = T.SRGBColorSpace; tex.anisotropy = 8;
  const screen = new T.Mesh(new T.PlaneGeometry(W, H), new T.MeshBasicMaterial({ map: tex, toneMapped: false })); screen.position.set(0, 1.86, -0.838); holder.add(screen); holder.updateMatrixWorld(true);
  const at = screen.getWorldPosition(new T.Vector3()), V = new T.Vector3(), M = new T.Matrix4(), F = new T.Frustum(), ball = new T.Sphere(at, 1.25), none = () => {};
  /** Where the screen is on the page, in pixels: the desk grows out of it. */
  const place = () => {
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (let i = 0; i < 4; i++) { V.set(i & 1 ? W / 2 : -W / 2, i & 2 ? H / 2 : -H / 2, 0); screen.localToWorld(V).project(camera); if (V.z > 1) return null; const x = (V.x + 1) / 2 * innerWidth, y = (1 - V.y) / 2 * innerHeight; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
    return x1 < 0 || x0 > innerWidth || y1 < 0 || y0 > innerHeight ? null : { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
  };
  const seen = () => { V.copy(camera.position).sub(at); if (V.z > -0.2 || V.length() > 16) return false; M.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse); return F.setFromProjectionMatrix(M).intersectsSphere(ball); };
  const hand = (x) => ({ p: [x, 0.80, 0.36], dir: [0, -0.12, -0.99], palm: [0, -1, 0], curl: 0.25 });
  const gear = {
    see: [at, ...[[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([x, y]) => new T.Vector3(at.x + x * W * 0.42, at.y + y * H * 0.42, at.z))],
    name: 'big desk', info: { id: 'desk', name: 'big desk', short: 'Big desk' }, group: new T.Group(), panel: holder, controls: [], by: {}, tall: 0.95, hint: 'The desk opens. F9 or "Step away" brings you back into the room',
    camera: { eye: [0, 1.80, 0.66], look: [0, 1.86, -0.838], fov: 47 }, stand: { x: -0.74, z: 0.80, heading: Math.PI - 0.35 }, hands: { L: hand(-0.92), R: hand(-0.56), look: [0, 1.86, -0.84] },
    press: none, release: none, turn: none, key: () => false, letGo: none, stop: () => me.stop(), arrived: () => desk.open(place()),
    /** What the list of playing things calls it. */ get plays() { return desk.inside?.game.song().name || 'The song'; },
    get running() { return !!desk.inside?.game.sessionStore.session.playing; },
  };
  const me = {
    id: 'desk', name: 'the big desk', desk, big, settle, screen, places: [{ id: 'desk', holder, place: { x: DAIS.x, z: Z, rot: Math.PI, name: 'Big desk' }, gear, fixed: true, ask: 'Sit down at the big desk', around: [1.35, 0.44], front: [0, 0, 0.95], reach: 0.85 }],
    /** From anywhere in the room (F9). */
    open: () => desk.open(seen() ? place() : null),
    /** A click on the big screen: the song or the loudness. */
    click(ray) { if (ray.intersectObject(screen).length) { big.flip(); return true; } return false; },
    draw() { if (big.tick(time(), seen())) tex.needsUpdate = true; },
    update() { // the echo and the pedals follow the bars of the song
      const s = clock.song; if (!s || s.waiting) { begun = null; return; } const beat = 60 / clock.bpm, start = s.time - (s.step - s.phase) / s.rate;
      if (begun !== null) { const d = (start - begun) / beat; if (Math.abs(d - Math.round(d)) * beat < 0.012) return; } begun = start; sound.setTempo(clock.bpm, start);
    },
    stop() { if (gear.running) desk.inside.game.sessionStore.request({ op: 'stop' }); },
  };
  return me;
}
