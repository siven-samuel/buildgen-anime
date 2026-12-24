// walks.js - where people can walk: the sidewalks of all roads joined into one net (no renderer, metres, x / z).
// roads = [{ P: [[x, z]], cl = closed, hw = half of the asphalt, sw = width of one sidewalk }], ok(x, z) = nothing stands there.
// -> { N: [{ x, z, e: [edges] }], E: [{ a, b, l, ux, uz, sw, cross }], len }; cross = across asphalt
const { hypot, abs, min, max, ceil, round } = Math;
// walkGen = the same in small pieces of work (yield), for a city that is made while somebody walks
export const walks = (roads, ok) => { const g = walkGen(roads, ok); let r; do r = g.next(); while (!r.done); return r.value; };
export const walkGen = function* (roads, ok) {
  const S = [], N = [], ids = new Map(), E = [], G = .25;
  const node = (x, z) => { const i = round(x / G), j = round(z / G); for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) { const n = ids.get((i + a) + ',' + (j + b)); if (n && hypot(n.x - x, n.z - z) < G) return n; } const n = { x, z, e: [] }; N.push(n); ids.set(i + ',' + j, n); return n; };
  const edge = (a, b, sw, cross) => { const l = hypot(b.x - a.x, b.z - a.z); if (a === b || l < .02 || a.e.some(e => e.a === b || e.b === b)) return; const e = { a, b, l, ux: (b.x - a.x) / l, uz: (b.z - a.z) / l, sw, cross }; a.e.push(e); b.e.push(e); E.push(e); };
  const kill = e => { e.dead = true; for (const n of [e.a, e.b]) n.e = n.e.filter(q => q !== e); };
  const toSeg = (x, z, p, q) => { const dx = q[0] - p[0], dz = q[1] - p[1], t = max(0, min(1, ((x - p[0]) * dx + (z - p[1]) * dz) / (dx * dx + dz * dz || 1))); return hypot(x - p[0] - dx * t, z - p[1] - dz * t); };
  const asphalt = (x, z) => roads.some(r => { for (let i = 0; i + 1 < r.P.length; i++) if (toSeg(x, z, r.P[i], r.P[i + 1]) < r.hw - .1) return true; return false; });
  // both sidewalks of every road as pieces of a line
  roads.forEach((r, k) => { const P = r.P, n = P.length; if (n < 2 || !(r.sw > .5)) return; const D = []; for (let i = 0; i + 1 < n; i++) { const l = hypot(P[i + 1][0] - P[i][0], P[i + 1][1] - P[i][1]) || 1; D.push([(P[i + 1][0] - P[i][0]) / l, (P[i + 1][1] - P[i][1]) / l]); }
    for (const s of [1, -1]) { const L = P.map((p, i) => { const a = D[i - 1] || (r.cl ? D[n - 2] : D[0]), b = D[i] || (r.cl ? D[0] : D[n - 2]); let x = -a[1] - b[1], z = a[0] + b[0]; const l = hypot(x, z) || 1; x /= l; z /= l; const m = s * (r.hw + r.sw / 2) / max(.4, x * -a[1] + z * a[0]); return [p[0] + x * m, p[1] + z * m]; });
      for (let i = 0; i + 1 < n; i++) S.push({ p: L[i], q: L[i + 1], k, sw: r.sw, t: [0, 1] }); } });
  // cut where two of them meet
  for (let i = 0; i < S.length; i++, yield) for (let j = i + 1; j < S.length; j++) { const a = S[i], b = S[j]; if (a.k === b.k) continue; const ax = a.q[0] - a.p[0], az = a.q[1] - a.p[1], bx = b.q[0] - b.p[0], bz = b.q[1] - b.p[1], d = ax * bz - az * bx; if (abs(d) < 1e-6) continue; const cx = b.p[0] - a.p[0], cz = b.p[1] - a.p[1], t = (cx * bz - cz * bx) / d, u = (cx * az - cz * ax) / d; if (t < -.01 || t > 1.01 || u < -.01 || u > 1.01) continue; a.t.push(max(0, min(1, t))); b.t.push(max(0, min(1, u))); }
  for (const s of S) { yield; s.t.sort((a, b) => a - b); const at = t => [s.p[0] + (s.q[0] - s.p[0]) * t, s.p[1] + (s.q[1] - s.p[1]) * t]; for (let i = 0; i + 1 < s.t.length; i++) { const p = at(s.t[i]), q = at(s.t[i + 1]), l = hypot(q[0] - p[0], q[1] - p[1]); if (l < .02) continue;
      const cross = asphalt((p[0] + q[0]) / 2, (p[1] + q[1]) / 2), n = cross ? 1 : max(1, round(l / 5)); let a = node(...p); for (let k = 1; k <= n; k++) { const b = node(p[0] + (q[0] - p[0]) * k / n, p[1] + (q[1] - p[1]) * k / n); edge(a, b, s.sw, cross); a = b; } } }
  const clear = (e, w) => { for (let i = 0, n = ceil(e.l); i <= n; i++) { const t = e.l * i / n, x = e.a.x + e.ux * t, z = e.a.z + e.uz * t; if (!w.some(o => ok(x - e.uz * o, z + e.ux * o))) return false; } return true; };
  let nn = 0; for (const e of E) { if (!clear(e, [0, .4, -.4, .8, -.8])) kill(e); if (!(++nn & 15)) yield; }
  const ends = () => { for (let go = true; go;) { go = false; for (const e of E) if (!e.dead && e.cross && (e.a.e.length < 2 || e.b.e.length < 2)) { kill(e); go = true; } } }; ends();   // nobody walks to the middle of a road and back
  // the end of a road, a bend of two roads: over to the nearest other end
  const O = N.filter(n => n.e.length === 1); for (const n of O) { if (n.e.length !== 1) continue; let m = null, bd = 13; for (const q of O) { const d = hypot(q.x - n.x, q.z - n.z); if (q !== n && q.e.length === 1 && d > .1 && d < bd && q.e[0] !== n.e[0]) { bd = d; m = q; } } if (!m) continue; const k = E.length; edge(n, m, 1.6, true); if (E.length > k && !clear(E[k], [0, .4, -.4])) kill(E[k]); }
  // small lonely pieces are not worth walking on
  const seen = new Set(); for (const n of N) { if (seen.has(n) || !n.e.length) continue; const Q = [n], C = new Set(); seen.add(n); while (Q.length) for (const e of Q.pop().e) { C.add(e); for (const m of [e.a, e.b]) if (!seen.has(m)) { seen.add(m); Q.push(m); } } let l = 0; for (const e of C) l += e.l; if (l < 25) for (const e of C) kill(e); }
  const L = E.filter(e => !e.dead); return { N: N.filter(n => n.e.length), E: L, len: L.reduce((s, e) => s + (e.cross ? 0 : e.l), 0) };
};
// the net B of a neighbour (or of the bridge to it) becomes a part of A: ends that lie on each other are one place from now on. dropNet takes it out again, its edges are `dead`
export const addNet = (A, B) => { const was = A.N; for (const b of B.N) { let a = null, d = .9; for (const n of was) { const q = hypot(n.x - b.x, n.z - b.z); if (q < d) { d = q; a = n; } } if (!a) continue; for (const e of b.e) { const o = e.a === b ? e.b : e.a; if (a.e.some(f => f.a === o || f.b === o) || o === a) { e.dead = true; o.e = o.e.filter(q => q !== e); continue; } if (e.a === b) e.a = a; else e.b = a; a.e.push(e); } b.e = []; }
  A.N = [...was, ...B.N.filter(n => n.e.length)]; B.E = B.E.filter(e => !e.dead); A.E = [...A.E, ...B.E]; A.len += B.len; };
export const dropNet = (A, B) => { for (const e of B.E) { e.dead = true; for (const n of [e.a, e.b]) n.e = n.e.filter(q => q !== e); } A.E = A.E.filter(e => !e.dead); A.N = A.N.filter(n => n.e.length); A.len -= B.len; };
