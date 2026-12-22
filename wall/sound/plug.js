// The page's side of the giant cable synth's sound: `const port = await plugWall(sound)`, then `wall.plug(port)`.
import { LOOK } from './WallSynth.js';

/** sound: the studio's GearSound. Give it a time limit; the wall works without sound until then. */
export async function plugWall(sound) {
  await sound.start(); const [answer] = await Promise.all([fetch(new URL('./wall.wasm', import.meta.url)), sound.context.audioWorklet.addModule(new URL('./thread.js', import.meta.url))]); if (!answer.ok) throw new Error(`The sound engine of the cable synth is missing (${answer.status})`);
  const port = {
    levels: new Float32Array(LOOK), error: null,
    param(id, value, time = 0) { sound.send({ type: 'param', id: 'wall', param: id, value, time }); },
    noteOn(pitch, vel) { sound.send({ type: 'note', id: 'wall', on: true, pitch, vel, time: 0 }); }, noteOff(pitch) { sound.send({ type: 'note', id: 'wall', on: false, pitch, time: 0 }); },
    wake() { sound.send({ type: 'wall', wake: true }); },
    /** The studio's beat (gear/steps.js), often enough: tells the sound thread at which moment of the sound clock which step falls. */
    beat(clock) { const runs = clock.running && clock.next !== null; if (runs !== port.runs || clock.bpm !== port.bpm) { port.runs = runs; port.bpm = clock.bpm; port.param('studio.bpm', clock.bpm); port.param('studio.run', runs ? 1 : 0); port.told = -99; } if (runs && clock.count >= port.told + 4) { port.told = clock.count; port.param('studio.at', clock.count, clock.next); } if (runs && clock.count < port.told) port.told = -99; },
  };
  sound.node.port.addEventListener('message', (e) => { const m = e.data; if (m.type !== 'wall') return; if (m.error) { port.error = m.error; console.warn('The cable synth is silent:', m.error); return; } port.levels = m.data; sound.send({ type: 'wall', lend: new Float32Array(LOOK) }); });
  sound.send({ type: 'wall', bytes: await answer.arrayBuffer(), lend: new Float32Array(LOOK) }); return port;
}
