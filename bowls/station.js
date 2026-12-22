// The singing bowls as a station of the studio: four seats around one table in the lounge (stations/PLACES.md).
import { tableStation } from '../tables/station.js';
import { Bowls } from './table.js';

export const PLACE = { x: -2.60, z: 2.90 };
/** friends(): the game's Friends (friends/friends.js), then up to four play here at once */
export const bowlStation = ({ scene, room, friends = null }) => tableStation({ id: 'bowls', name: 'the singing bowls', where: 'Reading corner', ask: 'Play the singing bowls', at: PLACE, table: new Bowls({ materials: room.materials }), scene, room, friends });
