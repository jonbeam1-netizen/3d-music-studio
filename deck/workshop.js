// Beside the game, on a thread of its own: takes the two channels of a song in, gives back what deck/beatfinder.js found and the
// channels as the sound thread wants them. In: { id, L, R, rate, known }. Out: { id, found, L, R } or { id, why }.
import { analyse, pack } from './beatfinder.js';
onmessage = ({ data: m }) => { try { const found = analyse(m.L, m.R, m.rate, m.known || {}), round = Math.round((m.known?.round || 0) * m.rate), L = pack(m.L, round), R = pack(m.R, round); postMessage({ id: m.id, found, L, R }, [L.buffer, R.buffer]); } catch (e) { postMessage({ id: m.id, why: String(e && e.message || e) }); } };
