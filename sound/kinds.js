// The list of machines: which kinds of gear there are, what plays each, what plays it when its engine is missing.
// One list for everybody: the live sound (live/player.js), gear in a song and in its export (live/mixed.js), checks.
// Free of anything that belongs to a page or a sound thread, so any of them can import it.
//   A new piece: one line here, one in live/looks.js.
//   makeGear(kind, id, sampleRate)   the machine, ready to play; never fails for a known kind
//   deskOf(kind, params)   its name with its kit (kits.js): what looksOf wants and what makeGear can make, 'kit:club'
//   lookOf(kind, look), looksOf(kind)   its starting mix (live/looks.js)
// The engines must be there first: giveEngines(bytes) with fetched files, or readyEngines() from live/engines-now.js.
import { haveEngine } from './engines/engine.js';
import { deskOf, kitOf } from './kits.js';
import { KitBox } from './live/kitBox.js';
import { BoomyKit } from './engines/boomyKit.js';
import { PunchyKit } from './engines/punchyKit.js';
import { AcidLine } from './engines/acidLine.js';
import { FatLadder } from './engines/fatLadder.js';
import { GlowLadder } from './engines/glowLadder.js';
import { GlassFm } from './engines/glassFm.js';
import { PocketCalc } from './engines/pocketCalc.js';
import { StringWall } from './engines/stringWall.js';
import { ChordSix } from './engines/chordSix.js';
import { BoomyDrums } from './gear/boomyDrums.js';
import { PunchyDrums } from './gear/punchyDrums.js';
import { AcidBox } from './gear/acidBox.js';
import { FatSynth } from './gear/fatSynth.js';
import { GlowSynth } from './gear/glowSynth.js';
import { GlassKeys } from './gear/glassKeys.js';
import { TinyCalc } from './gear/tinyCalc.js';
import { ChordSynth2 } from './gear/chordSynth2.js';
import { HomeKeys } from './gear/homeKeys.js';
import { HomeKeys2 } from './gear/homeKeys2.js';
import { HandWave } from './gear/handwave.js';
import { HexPads } from './gear/hexpads.js';
import { PadSampler } from './gear/padsampler.js';
import { TapeKeys } from './gear/tapekeys.js';
import { WaveDraw } from './gear/wavedraw.js';
import { RibbonBrass } from './gear/ribbonbrass.js';
import { MusicBox } from './gear/musicbox.js';
import { TalkBox } from './gear/talkbox.js';
import { SingingBowls } from './gear/singingBowls.js';
import { DiceOrchestra } from './gear/diceOrchestra.js';
import { FloorLights } from './gear/floorLights.js';
import { DrumSet } from './gear/drumSet.js';
import { DeckEngine } from '../deck/engine.js';
export { deskOf, kitOf };
export { looksOf, lookOf } from './live/looks.js';

/** file: the engine it needs ('' = none). Main: what plays it. Stand: our older sound for when that fails. test: a note to try it with, warm: the notes of the silent rehearsal. */
const kind = (file, Main, Stand, test = 48, warm = [0, 1, 2, 3].map((i) => test + i)) => Object.freeze({ file, Main, Stand, test, warm });
export const KINDS = Object.freeze({
  boomyDrums: kind('drums', BoomyKit, BoomyDrums, 36),
  punchyDrums: kind('drums', PunchyKit, PunchyDrums, 36),
  acidBox: kind('acid', AcidLine, AcidBox),
  fatSynth: kind('ladder', FatLadder, FatSynth),
  glowSynth: kind('ladder', GlowLadder, GlowSynth),
  glassKeys: kind('fm', GlassFm, GlassKeys),
  tinyCalc: kind('calc', PocketCalc, TinyCalc),
  stringWall: kind('strings', StringWall, ChordSynth2),
  chordSynth: kind('chord', ChordSix, ChordSynth2),
  homeKeys: kind('', HomeKeys2, HomeKeys),
  handwave: kind('', HandWave, HandWave, 60),
  hexpads: kind('', HexPads, HexPads, 36),
  padsampler: kind('', PadSampler, PadSampler, 36),
  tapekeys: kind('', TapeKeys, TapeKeys, 60),
  wavedraw: kind('', WaveDraw, WaveDraw, 60),
  ribbonbrass: kind('', RibbonBrass, RibbonBrass, 48),
  musicbox: kind('', MusicBox, MusicBox, 72),
  talkbox: kind('', TalkBox, TalkBox, 48),
  // beside the tables, played by up to four at once (gear/ROOM-GEAR.md); kind and place have the same name
  bowls: kind('', SingingBowls, SingingBowls, 36),
  dice: kind('', DiceOrchestra, DiceOrchestra, 64, [64, 20, 44, 0, 97, 67, 2]), // tune, bass, chords, beat, a landing die
  floor: kind('', FloorLights, FloorLights, 40, [40, 74, 88, 104, 47, 106]), // tiles, bass, chords, drums of the band
  deck: kind('', DeckEngine, DeckEngine, 60, [60]), // songs and hands come over a line of its own: deck/decks.js
  drumSet: kind('', DrumSet, DrumSet, 36, [36, 38, 42]), // its recordings come later, with setParam('takes', ...): gear/drumPlay.js
});
export const KIND_NAMES = Object.freeze(Object.keys(KINDS));
/** Those that play notes; the deck plays songs. */
export const NOTE_KINDS = Object.freeze(KIND_NAMES.filter((k) => k !== 'deck'));
/** Could this kind play with its engine now? */
export const engineReady = (name) => !KINDS[name].file || haveEngine(KINDS[name].file);

/**
 * A machine: load({ params }, true), noteOn(pitch, vel, pan, rel, slide, semis), noteOff(pitch), setParam(id, v), allOff(),
 * activeCount(), render(L, R, n, at) which adds to the lists. `.kind` = which it is, `.stand` = the older sound plays instead.
 * @param {(kind: string, why: string) => void} [tell] called when it had to be the older sound
 */
export function makeGear(name, id, sampleRate, tell) {
  if (name.startsWith('kit:')) { const g = new KitBox(id, sampleRate, name.slice(4)); g.stand = false; g.desk = name; return g; } // fit(kind) says for which machine
  const k = KINDS[name]; if (!k) return null; let g = null, why = '';
  if (engineReady(name)) { try { g = new k.Main(id, sampleRate); } catch (e) { why = String(e && e.message || e); } } else why = 'its engine file did not load';
  const stand = !g; if (stand) { if (tell) tell(name, why); g = new k.Stand(id, sampleRate); }
  g.kind = g.desk = name; g.stand = stand; return g;
}
