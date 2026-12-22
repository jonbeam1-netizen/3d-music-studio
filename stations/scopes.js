// The four scopes that draw the sound: Porthole, Tidewater, Seesaw and the Note Compass. Where they stand: scope/scopes.js.
import { Scopes } from '../scope/scopes.js';

const LEVEL = ['low', 'medium', 'high'];
export function scopeStation({ scene, room }) {
  const all = new Scopes({ scene, materials: room.materials, ground: room.groundY });
  for (const s of all.list) {
    const g = s.gear; s.fixed = true; s.ask = 'Look at the ' + g.info.name; if (s.place.stand) { s.front = [0.85, 0, 1.06]; s.reach = 0.50; } else { s.front = [0, 0, 0.85]; s.reach = 0.95; } // the one on the big desk is reached from its right end, the middle belongs to the desk
     s.place.name ??= g.info.short;
    g.text = (id) => { const c = g.by[id]; return c?.kind !== 'knob' ? '' : c.show ? c.show(g.v[id], g) : c.steps ? (c.long || c.steps)[g.v[id]] : g.values.text(id); };
  }
  return {
    id: 'scopes', name: 'the scopes', places: all.list, all, solids: (S) => all.solids(S), async listen(sound) { await all.listen(sound); if (sound.sum) all.tap.listen('all', sound.sum, 0); }, // song and machines together
    quality: (n) => all.setQuality(LEVEL[n]),
    draw: (renderer, camera, dt, used) => all.draw(renderer, camera, dt, used),
    stop() { for (const s of all.list) if (s.gear.v.hear) s.gear.values.set('hear', 0); }, // the test tone
  };
}
