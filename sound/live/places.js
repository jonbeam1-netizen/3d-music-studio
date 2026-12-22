// What sounds in the studio beside the spots on the tables, as lists: add a name at the END of a list and everything
// else follows (channel, output, level light). The tables come first everywhere; how many there are is told to GearSound.

/** Places with a channel of their own. They never take the channel of a table, and cost nothing before gear is put there. */
export const PLACES = Object.freeze(['wall', 'floor', 'bowls', 'dice', 'drumSet', 'deck']);
/** Outputs of the sound node after 'mix' (0) and the tables (1 and up): 'scope' = the two pictures the giant synth draws (X and Y), 'board' = what comes back from the effects board, 'heard' = what this player hears (floors.js); 0 is always the whole mix, for recordings. */
export const OUTPUTS = Object.freeze(['wall', 'scope', 'floor', 'bowls', 'dice', 'board', 'drumSet', 'deck', 'heard']);
/** The order in the list of level lights, after the tables. */
export const LEVELS = Object.freeze(['wall', 'board', 'floor', 'bowls', 'dice', 'drumSet', 'deck']);

/** What stands in the basement: its name in this list is all a new instrument needs. Everything else is in the studio. */
export const BASEMENT = Object.freeze([]);
export const floorOf = (id) => (BASEMENT.includes(id) ? 1 : 0);

/** Number of the output that carries this alone, with so many tables; -1 = none. */
export const outputAt = (name, tables) => { const i = OUTPUTS.indexOf(name); return i < 0 ? -1 : 1 + tables + i; };
export const outputsFor = (tables) => 1 + tables + OUTPUTS.length;
/** Where its peak stands in the list of level lights; the auto level in dB comes right behind it. */
export const levelAt = (name, tables) => { const i = LEVELS.indexOf(name); return i < 0 ? -1 : 4 + 2 * (tables + i); };
export const levelsFor = (tables) => 4 + 2 * (tables + LEVELS.length);
