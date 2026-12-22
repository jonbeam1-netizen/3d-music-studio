// Hands the pedal board to the sound thread. GearSound.plugBoard() loads this file there; the game runs without it.
import { Board } from '../pedals/board.js';
globalThis.studioBoard = Board;
