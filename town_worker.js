// town_worker.js - prepares a city beside the picture (Web Worker): roads, the way to its neighbours, the island with its cliffs cut to squares. cities.js only puts the finished arrays on the card.
import * as THREE from './lib/r188/three.core.js';
import { cut } from './cull.js';
self.window = self; self.THREE = THREE;
const ready = (async () => { for (const f of ['terrain.js', 'island.js', 'street_geo.js', 'town.js']) { const r = await fetch(new URL(f, import.meta.url)); if (!r.ok) throw Error('missing ' + f); (0, eval)(await r.text()); } })();
self.onmessage = async e => { const { id, q, cell } = e.data; try { await ready; const out = Town.prepare(THREE, q), L = new Set(), walk = v => { if (!v || typeof v !== 'object') return; if (ArrayBuffer.isView(v)) L.add(v.buffer); else if (!Array.isArray(v) || typeof v[0] === 'object') for (const k in v) walk(v[k]); };
  out.IS = Object.assign({}, out.IS, { top: cut(out.IS.top, cell), rock: cut(out.IS.rock, cell) }); walk(out); self.postMessage({ id, out }, [...L]); } catch (x) { self.postMessage({ id, err: String(x && x.stack || x) }); } };
