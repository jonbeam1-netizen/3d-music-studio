// The way to the sound. The floor has a channel of its own there ('floor', sound/live/places.js) and its own engine.
// As long as that engine is missing, another machine of the studio stands in: the same notes, without drums.
import { KINDS } from '../sound/kinds.js';
import { ROOM_GEAR } from '../sound/gear/roomGear.js';

const ID = 'floor', STAND = 'glassKeys';
export function plugFloor(sound, params, own = !!KINDS?.[ID]) {
  const mine = Object.fromEntries(ROOM_GEAR.floor.knobs.filter((k) => k.id in params).map((k) => [k.id, params[k.id]])); // not those of the lights
  sound.put(ID, own ? ID : STAND, own ? mine : {}); sound.param(ID, 'volume', own ? params.volume : 0.6);
  return {
    stand: !own, get now() { return sound.now; }, param: (id, v) => { if (own || id === 'volume') sound.param(ID, id, v); },
    noteOn: (n, vel, time = 0, slide = 0) => sound.noteOn(ID, n, vel, time, slide), noteOff: (n, time = 0) => sound.noteOff(ID, n, time), unqueue: () => sound.unqueue(ID),
  };
}
