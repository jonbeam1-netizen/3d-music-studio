// The way to the sound. The floor has a channel of its own there ('floor', sound/live/places.js) and its own engine (kind 'floor').
// It is silent unless somebody has switched it on: until then no instrument stands on that channel at all, so nothing can be heard.
import { KINDS } from '../sound/kinds.js';
import { ROOM_GEAR } from '../sound/gear/roomGear.js';

const ID = 'floor', STAND = 'glassKeys'; // without the engine another machine would stand in: the same notes, no drums
export function plugFloor(sound, own = !!KINDS?.[ID]) {
  let live = false; return {
    stand: !own, get now() { return sound.now; }, get live() { return live; },
    /** The instrument comes, with these settings (those of the lights are left out). */
    on(params) { const mine = Object.fromEntries(ROOM_GEAR.floor.knobs.filter((k) => k.id in params).map((k) => [k.id, params[k.id]])); live = true; sound.put(ID, own ? ID : STAND, own ? mine : {}); sound.param(ID, 'volume', own ? params.volume : 0.3); },
    /** It goes: a fade of a few thousandths of a second, also for held notes and what was still to come. */
    off() { if (!live) return; live = false; sound.unqueue(ID); sound.remove(ID); },
    param: (id, v) => { if (live && (own || id === 'volume')) sound.param(ID, id, v); },
    noteOn: (n, vel, time = 0, slide = 0) => { if (live) sound.noteOn(ID, n, vel, time, slide); }, noteOff: (n, time = 0) => { if (live) sound.noteOff(ID, n, time); }, unqueue: () => { if (live) sound.unqueue(ID); },
  };
}
