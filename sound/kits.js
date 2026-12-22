// The ten drum kits as choices on both drum machines: names, which sound each drum of the machine gets, and which of
// its knobs do something. Plain data for the panels, the page and the sound thread alike; the sound itself is made in
// live/kitBox.js. On the machine a kit is one more setting, `kit`: 0 = the machine's own sound, 1 to 10 = these.
import { DRUMS as BOOMY } from './gear/boomyDrums.js';
import { DRUMS as PUNCHY } from './gear/punchyDrums.js';

export const MACHINES = Object.freeze({ boomyDrums: BOOMY, punchyDrums: PUNCHY });
/** In this order for ever, because saved studios hold the number: new ones go to the end. */
export const KIT_IDS = Object.freeze(['singing', 'robot', 'dusty', 'organbox', 'club', 'machine', 'computer', 'island', 'breaks', 'scrapyard']);
export const KIT_TITLES = Object.freeze({ singing: 'Long singing bass', robot: 'Short dry robot', dusty: 'Dusty old record', organbox: 'Soft organ box', club: 'House club', machine: 'Hard machine hall', computer: 'Big eighties computer', island: 'Bouncy island party', breaks: 'Fast chopped drummer', scrapyard: 'Heavy scrapyard' });

/** drum of the machine: [note in the kit, semitones up or down, name for the panel]. No two drums of a machine are the same. */
const map = (list) => Object.freeze(Object.fromEntries(list.trim().split('\n').map((l) => { const [id, note, semis, ...name] = l.trim().split(' '); return [id, Object.freeze([+note, +semis, name.join(' ')])]; })));
export const KIT_MAP = Object.freeze({
  singing: map(`kick 36 0 LONG BASS
    snare 38 0 SNARE
    lowTom 45 0 LOW TOM
    midTom 47 0 MID TOM
    highTom 50 0 HI TOM
    lowConga 45 5 LOW DRUM
    midConga 47 4 MID DRUM
    highConga 50 5 HI DRUM
    rim 37 0 SNAP
    claves 37 -6 LOW SNAP
    clap 39 0 CLAP
    shaker 42 -9 SOFT TICK
    cowbell 50 9 TOP DRUM
    cymbal 49 0 CRASH
    crash 49 0 CRASH
    ride 46 -4 RIDE
    openHat 46 0 OPEN HAT
    closedHat 42 0 TICK`),
  robot: map(`kick 36 0 THUMP
    snare 38 0 SNAP
    lowTom 45 -4 LOW ZAP
    midTom 45 2 ZAP
    highTom 47 2 HI ZAP
    lowConga 37 -8 LOW KNOCK
    midConga 37 -4 KNOCK
    highConga 37 4 HI KNOCK
    rim 37 0 RIM
    claves 56 -5 LOW BLIP
    clap 39 0 CLAP
    shaker 42 -9 LOW BUZZ
    cowbell 56 0 BLIP
    cymbal 49 0 CRASH
    crash 49 0 CRASH
    ride 46 -8 LONG BUZZ
    openHat 46 0 OPEN BUZZ
    closedHat 42 0 BUZZ`),
  dusty: map(`kick 36 0 KICK
    snare 38 0 SNARE
    lowTom 50 -5 LOW TOM
    midTom 50 0 MID TOM
    highTom 50 5 HI TOM
    lowConga 45 0 TUMBA
    midConga 47 0 BONGO
    highConga 47 5 HI BONGO
    rim 37 0 CLICK
    claves 37 5 HI CLICK
    clap 39 0 SNAP
    shaker 70 0 SHAKER
    cowbell 39 -5 LOW SNAP
    cymbal 49 0 CRASH
    crash 49 0 CRASH
    ride 49 5 RIDE
    openHat 46 0 OPEN HAT
    closedHat 42 0 HAT`),
  organbox: map(`kick 36 0 BUMP
    snare 38 0 BRUSH
    lowTom 36 5 HI BUMP
    midTom 45 -6 LOW SKIN
    highTom 45 -3 MID SKIN
    lowConga 45 0 LOW CONGA
    midConga 47 -3 MID CONGA
    highConga 47 0 HI CONGA
    rim 37 0 WOOD
    claves 75 0 LOW WOOD
    clap 50 0 SCRAPER
    shaker 70 0 SHAKER
    cowbell 75 -5 DEEP WOOD
    cymbal 46 -5 LONG HISS
    crash 46 -5 LONG HISS
    ride 70 5 HI SHAKER
    openHat 46 0 OPEN HAT
    closedHat 42 0 TICK`),
  club: map(`kick 36 0 KICK
    snare 38 0 SNARE
    lowTom 45 -8 LOW TOM
    midTom 45 -5 MID TOM
    highTom 45 -2 HI TOM
    lowConga 45 0 CONGA
    midConga 45 2 MID CONGA
    highConga 47 0 HI CONGA
    rim 37 0 RIM
    claves 37 5 HI RIM
    clap 39 0 BIG CLAP
    shaker 70 0 SHAKER
    cowbell 37 -5 LOW RIM
    cymbal 49 0 CRASH
    crash 49 0 CRASH
    ride 46 5 RIDE
    openHat 46 0 OPEN HAT
    closedHat 42 0 HAT`),
  machine: map(`kick 36 0 HARD KICK
    snare 38 0 CLANK
    lowTom 35 0 RUMBLE
    midTom 45 -5 LOW STAB
    highTom 45 0 STAB
    lowConga 45 -2 STAB 2
    midConga 45 3 STAB 3
    highConga 45 7 HI STAB
    rim 38 6 HI CLANK
    claves 38 -5 LOW CLANK
    clap 39 0 CLAP
    shaker 42 -9 GRIT
    cowbell 45 10 TOP STAB
    cymbal 49 0 CRASH
    crash 49 0 CRASH
    ride 51 0 RIDE
    openHat 46 0 OPEN HAT
    closedHat 42 0 HAT`),
  computer: map(`kick 36 0 KICK
    snare 38 0 BIG SNARE
    lowTom 45 0 LOW TOM
    midTom 47 0 MID TOM
    highTom 50 0 HI TOM
    lowConga 45 3 LOW DRUM
    midConga 47 3 MID DRUM
    highConga 50 5 HI DRUM
    rim 56 -7 KNOCK
    claves 56 -3 LOW BELL
    clap 39 0 CLAP
    shaker 42 -9 LOW TICK
    cowbell 56 0 COWBELL
    cymbal 49 0 CRASH
    crash 49 0 CRASH
    ride 46 -9 RIDE
    openHat 46 0 OPEN HAT
    closedHat 42 0 HAT`),
  island: map(`kick 36 0 KNOCK
    snare 38 0 HIGH SKIN
    lowTom 45 -5 DEEP DRUM
    midTom 45 -2 LOW DRUM
    highTom 47 -4 MID DRUM
    lowConga 45 0 LOW CONGA
    midConga 47 -2 MID CONGA
    highConga 47 0 HI CONGA
    rim 37 0 WOOD
    claves 37 4 HI WOOD
    clap 40 0 TOP SKIN
    shaker 70 0 SHAKER
    cowbell 56 0 BELL
    cymbal 46 -9 LONG RATTLE
    crash 46 -9 LONG RATTLE
    ride 70 5 HI SHAKER
    openHat 46 0 RATTLE
    closedHat 42 0 SWISH`),
  breaks: map(`kick 36 0 KICK
    snare 38 0 SNARE
    lowTom 45 -4 LOW TOM
    midTom 45 0 MID TOM
    highTom 45 5 HI TOM
    lowConga 47 -5 LOW BONGO
    midConga 47 0 BONGO
    highConga 47 4 HI BONGO
    rim 40 0 GHOST
    claves 40 5 HI GHOST
    clap 39 0 CLAP
    shaker 70 0 SHAKER
    cowbell 47 8 TOP BONGO
    cymbal 49 0 CRASH
    crash 49 0 CRASH
    ride 49 5 RIDE
    openHat 46 0 OPEN HAT
    closedHat 42 0 HAT`),
  scrapyard: map(`kick 36 0 IRON DOOR
    snare 38 0 HOLLOW PIPE
    lowTom 45 0 LOW PIPE
    midTom 47 0 MID PIPE
    highTom 50 0 HI PIPE
    lowConga 45 4 PIPE 2
    midConga 47 -3 PIPE 3
    highConga 47 3 PIPE 4
    rim 50 4 TOP PIPE
    claves 50 -3 PIPE 5
    clap 38 6 HI HOLLOW
    shaker 70 0 SCRAPE
    cowbell 38 -5 LOW HOLLOW
    cymbal 49 0 CRASH
    crash 49 0 CRASH
    ride 42 8 THIN CHAIN
    openHat 46 0 STEAM
    closedHat 42 0 CHAIN`),
});
/** Knobs that do hardly anything on a kit: { kit: ['drum.knob', ...] }; their kicks have no click to turn up. Everything else works. Measured by tools/live_check.py. */
export const DEAF = Object.freeze({ organbox: ['kick.attack'], dusty: ['kick.attack'] });

/** The setting as a knob like all others, for a panel that keeps its knobs in a list. */
export const KIT_KNOB = Object.freeze({ id: 'kit', label: 'KIT', min: 0, max: KIT_IDS.length, default: 0, steps: Object.freeze(['OWN SOUND', ...KIT_IDS.map((k) => KIT_TITLES[k].toUpperCase())]) });
/** '' or the id of a kit, from a number, an id, or a machine's settings. */
export const kitOf = (v) => { if (v && typeof v === 'object') v = v.kit; return KIT_IDS.includes(v) ? v : KIT_IDS[Math.round(+v) - 1] || ''; };
/** What a machine offers with a kit (0 or '' = its own sound): [{ id, name, note, knobs }] in the machine's own order. */
export function kitDrums(kind, kit) {
  const k = kitOf(kit), deaf = DEAF[k] || []; return MACHINES[kind].map((d) => ({ id: d.id, name: k ? KIT_MAP[k][d.id][2] : d.name, note: d.note, knobs: ['level', ...d.knobs].filter((q) => !deaf.includes(d.id + '.' + q)) }));
}
/** The settings with which a kit sounds as in its clip: load these when it is chosen. The volume is left alone. */
export const kitStart = (kind, kit) => ({ kit: KIT_IDS.indexOf(kitOf(kit)) + 1, ...Object.fromEntries(MACHINES[kind].flatMap((d) => [[d.id + '.level', 0.8], ...d.knobs.map((k) => [d.id + '.' + k, 0.5])])) });
/** Name of a machine with its kit, as looks.js and the mixer know it: 'boomyDrums', or 'kit:club'. */
export const deskOf = (kind, params) => { const k = MACHINES[kind] ? kitOf(params) : ''; return k ? 'kit:' + k : kind; };
