// When does the next bar begin? For recording from bar to bar. `clock` is the studio's Clock (gear/steps.js), only read.
const BAR = 16;
/** The time on the sound clock at which bar `ahead` begins: 0 = the next one that can still be planned. null = no beat runs.
 *  Holds as long as nobody turns the tempo. */
export function barTime(clock, ahead = 0) {
  if (!clock.running || clock.next === null) return null;
  const left = (BAR - clock.count % BAR) % BAR; return clock.next + (left + ahead * BAR) * 15 / clock.bpm;
}
/** Seconds of so many bars at the tempo of now. */
export const barSeconds = (clock, bars = 1) => bars * BAR * 15 / clock.bpm;
