// Works out the instruments off to one side, so the picture never stutters for them.
import { make } from './synth.js';
onmessage = e => { const { k, n, m } = e.data, s = make(n, m); postMessage({ k, s }, s.ch.map(c => c.buffer)); };
