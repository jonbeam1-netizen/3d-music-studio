import { PAINTERS } from './paint.js';
onmessage = ({ data: { name, fine } }) => { const out = PAINTERS[name](fine); postMessage({ name, out }, Object.values(out).map((s) => s.data.buffer)); };
postMessage({ ready: true });
