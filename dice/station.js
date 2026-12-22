// The dice orchestra as a station of the studio: four seats around one table between workbench and stage (stations/PLACES.md).
import { tableStation } from '../tables/station.js';
import { DiceTable } from './table.js';

export const PLACE = { x: 3.10, z: 8.15 };
/** clock: the studio's clock; friends(): the game's Friends (friends/friends.js), then up to four play here at once */
export const diceStation = ({ scene, room, clock, friends = null }) => tableStation({ id: 'dice', name: 'the dice orchestra', where: 'Dice corner', ask: 'Throw the dice', at: PLACE, table: new DiceTable({ materials: room.materials, clock }), scene, room, friends });
