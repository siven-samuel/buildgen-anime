// city_geo.js - turns one building of the core (pv.items) into meshes for the city. Vertex = position f32x3, normal i8x4, colour u8x4 (square root of the linear colour, a = kind).
// near  = boxes + the full models of data/m drawn as instances (nothing is simplified up close)
// mid / far / dot = simpler copies of the same parts (data/l1, levels 1 / 2 / 3 of anime/lod.py: cut out of the real part, same colours and outlines), dot also without small boxes; cast = what throws the shadow
import * as THREE from 'three';
export const K = { plain: 0, brick: 1, boards: 2, shingle: 3, slate: 4, glass: 5, lamp: 6, leaf: 7, tint: 8, paving: 9, road: 10, shop: 11 };
const V3 = THREE.Vector3, BOX = { Kamen: 'stone', Tram: 'cream', Omietka: 'wall', Tehla: 'brick', Dosky: 'boards', Strecha: 'slate', Komin: 'brick', Podklad: 'stone_dark', Cesta: 'road', Zem: 'paving' }, BK = { Tehla: 1, Komin: 1, Dosky: 2, Omietka: 3, Strecha: 4 };
const FLAT = { SM_Zn_Okno: 'glass', SM_Zn_Doplnok: 'wood', SM_Zn_Rastlina: 'leaf', SM_Zn_Dvere: 'door' };
export const hash01 = (x, y, z) => { const r = v => Math.sign(v) * Math.round(Math.abs(v)), m = Math.imul; let h = (m(r(x), 73856093) ^ m(r(y), 19349663) ^ m(r(z), 83492791)) >>> 0; h = (h ^ (h >>> 13)) >>> 0; h = m(h, 0x5bd1e995) >>> 0; h = (h ^ (h >>> 15)) >>> 0; return (h & 0xFFFFFF) / 16777216; };
// a bunch of leaves with a lobed edge, like cut from paper: fan of 7 lobes
const bunch = (w, r, m = 6) => { const P = [], L = 7 + Math.floor(r() * 3), n = L * m, ph = r() * 6.28, q = [...Array(L)].map(() => .72 + r() * .46), sq = .7 + r() * .22, pt = i => { i %= n; const a = i / n * 6.2832, k = w * (m < 2 ? .85 : .6 + .42 * Math.sqrt(Math.abs(Math.sin(a * L / 2))) + (m > 5 && i % m === 2 ? .07 : m > 5 && i % m === 4 ? -.05 : 0)) * q[Math.floor(i / m)]; return [Math.cos(a + ph) * k * 1.22, Math.sin(a + ph) * k * sq]; }; P.push([0, 0]); for (let i = 0; i < n; i++) P.push(pt(i)); return P; };   // points right / up; the shader turns the bunch to the camera
export class Buf {
  constructor() { this.n = 0; this.m = 0; this.P = new Float32Array(3072); this.N = new Int8Array(4096); this.C = new Uint8Array(4096); this.I = new Uint32Array(4096); }
  need(v, i) { const g = (a, n) => { if (a.length >= n) return a; const b = new a.constructor(Math.max(n, a.length * 2)); b.set(a); return b; }; this.P = g(this.P, (this.n + v) * 3); this.N = g(this.N, (this.n + v) * 4); this.C = g(this.C, (this.n + v) * 4); this.I = g(this.I, this.m + i); }
  v(x, y, z, a, b, c, k) { const n = this.n++, l = 127 / (Math.hypot(a, b, c) || 1); this.P[n * 3] = x; this.P[n * 3 + 1] = y; this.P[n * 3 + 2] = z; this.N[n * 4] = a * l; this.N[n * 4 + 1] = b * l; this.N[n * 4 + 2] = c * l; for (let i = 0; i < 4; i++) this.C[n * 4 + i] = k[i]; return n; }
  tri(a, b, c) { this.I[this.m++] = a; this.I[this.m++] = b; this.I[this.m++] = c; }
  geo() { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(this.P.slice(0, this.n * 3), 3)); g.setAttribute('normal', new THREE.BufferAttribute(this.N.slice(0, this.n * 4), 4, true)); g.setAttribute('col', new THREE.BufferAttribute(this.C.slice(0, this.n * 4), 4, true));
    g.setIndex(new THREE.BufferAttribute(this.n < 65536 ? new Uint16Array(this.I.subarray(0, this.m)) : this.I.slice(0, this.m), 1)); return g; }
}
export const enc = (c, kind = 0) => [Math.sqrt(c.r) * 255, Math.sqrt(c.g) * 255, Math.sqrt(c.b) * 255, kind].map(Math.round);
const mat = it => {                                                     // = view.js mat
  const [, p, yaw, e0] = it, e = e0 || {}, sc = e.sc || 1, sy = sc * (e.sy || 1), sz = sc * (e.sz || 1); let X = e.ax, Z = e.az; if (!X) { const r = yaw * Math.PI / 180; X = [Math.cos(r), Math.sin(r), 0]; Z = [0, 0, 1]; }
  const Y = [Z[1] * X[2] - Z[2] * X[1], Z[2] * X[0] - Z[0] * X[2], Z[0] * X[1] - Z[1] * X[0]];
  return new THREE.Matrix4().set(X[0] * sc, Z[0] * sz, Y[0] * sy, p[0] / 100, X[2] * sc, Z[2] * sz, Y[2] * sy, p[2] / 100, X[1] * sc, Z[1] * sz, Y[1] * sy, p[1] / 100, 0, 0, 0, 1);
};
const fetch2 = (f, n = 3) => fetch(f).catch(e => n ? new Promise(r => setTimeout(r, 400)).then(() => fetch2(f, n - 1)) : Promise.reject(e));   // a lost connection is tried again
export const makeKit = async (shapeGeo, D0, low = false) => {
  const js = f => fetch2(D0 + f).then(r => { if (!r.ok) throw Error('missing ' + f); return r.json(); }), [PAL, style, FAR] = await Promise.all(['palette.json', 'style.json', 'far.json'].map(js)), C = {};
  for (const k in PAL) if (k !== '_') C[k] = new THREE.Color('#' + PAL[k][1]);
  const kindOf = (name, part) => name === 'sage' || name === 'wall' ? K.tint : /^brick/.test(name) && /^ZvKomin/.test(part) ? K.brick : name === 'green' && /^Zv(Vyklad|Vchod|Napis)/.test(part) ? K.shop : K.plain;   // shop: green or red, by the colour of the house
  const hs = k => k[3] === K.tint ? [0, 0, 0, K.tint] : k;               // colour of the house
  const M = {}, parts = new Set(style.parts);
  // a model file -> {P, N, C, I} with the same vertex layout as Buf
  const load = (dir, n) => M[dir + n] || (M[dir + n] = fetch2(D0 + dir + n + '.bin').then(r => { if (!r.ok) throw Error('missing ' + dir + n); return r.arrayBuffer(); }).then(b => {
    const hl = new DataView(b).getUint32(0, true), H = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, hl))), o0 = 4 + hl, B0 = new Buf(); B0.lv = {};
    for (const s of H.s) { const B = (s.l || 1) === 1 ? B0 : B0.lv[s.l] || (B0.lv[s.l] = new Buf()); const p = new Int16Array(b, o0 + s.o[0], s.n * 3), q = new Int8Array(b, o0 + s.o[1], s.n * 3), ix = new Uint8Array(b, o0 + s.o[2], s.n), I = s.w === 2 ? new Uint16Array(b, o0 + s.o[3], s.i) : new Uint32Array(b, o0 + s.o[3], s.i), v0 = B.n; B.need(s.n, s.i);
      const gl = /glass|flame/.test(s.m), cols = H.pal.map(k => gl ? (/Lampa/.test(n) ? enc(C.lamp, K.lamp) : [0, 0, 0, K.glass]) : hs(enc(C[k], kindOf(k, n))));
      for (let i = 0; i < s.n; i++) B.v(p[i * 3] / 32767 * s.r + s.c[0], p[i * 3 + 1] / 32767 * s.r + s.c[1], p[i * 3 + 2] / 32767 * s.r + s.c[2], q[i * 3], q[i * 3 + 1], q[i * 3 + 2], cols[ix[i]]);
      for (let i = 0; i < s.i; i++) B.I[B.m++] = v0 + I[i]; }
    B0.bb = H.bb; return B0; }));
  // painted tree, d = detail 3 (near) .. 0. The random numbers are the same for every detail, so all four are the same tree: far ones only have simpler leaves
  const trees = {}, tree = (n, d) => trees[n + '_' + d] || (trees[n + '_' + d] = (() => {
    const h = n === 1 ? 10 : 12.8, B = new Buf(); let s = n * 911 + 7; const r = () => (s = s * 48271 % 2147483647) / 2147483647, rr = (a, b) => a + (b - a) * r(), sunv = new V3(-.45, .8, .4).normalize(), T = [C.leaf_dark, C.leaf, C.leaf_light].map(c => enc(c, K.leaf)), bark = enc(C.bark);
    const put = (g, col, nrm) => { const q = g.index ? g.toNonIndexed() : g, p = q.attributes.position, m = q.attributes.normal, a = new V3(), c = new V3(); B.need(p.count, p.count); for (let i = 0; i < p.count; i += 3) { c.set(0, 0, 0); for (let j = 0; j < 3; j++) c.add(a.fromBufferAttribute(p, i + j)); const k = typeof col === 'function' ? col(c.divideScalar(3)) : col, v0 = B.n; for (let j = 0; j < 3; j++) { const v = new V3().fromBufferAttribute(p, i + j), w = nrm ? nrm(v) : new V3().fromBufferAttribute(m, i + j); B.v(v.x, v.y, v.z, w.x, w.y, w.z, k); } B.tri(v0, v0 + 1, v0 + 2); } };
    const limb = (a, b, r0, r1) => { const e = b.clone().sub(a), g = new THREE.CylinderGeometry(r1, r0, e.length(), d > 1 ? 7 : 3, 1, true); g.translate(0, e.length() / 2, 0); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new V3(0, 1, 0), e.normalize())); g.translate(a.x, a.y, a.z); put(g, bark); };
    const top = new V3(rr(-.2, .2), h * .42, rr(-.2, .2)), cc = new V3(0, h * .66, 0), balls = [[0, h * .82, 0, h * .19]]; limb(new V3(0, -.12, 0), top, h * .026, h * .017);
    for (let i = 0; i < 6; i++) { const a = i / 6 * 6.283 + rr(-.3, .3), e = h * rr(.15, .2), y = h * rr(.52, .68); balls.push([Math.cos(a) * e, y, Math.sin(a) * e, h * rr(.13, .17)]); const f = rr(.82, 1); limb(top.clone().multiplyScalar(f), new V3(Math.cos(a) * e * .8, y - h * .03, Math.sin(a) * e * .8), h * .012, h * .005); }
    // dark mass of the crown + bunches: green ones break its outline, light ones lie on the sunny side
    const lit = (c, o) => c.clone().sub(o).normalize().dot(sunv) * .5 + c.clone().sub(cc).normalize().dot(sunv) * .6;
    for (const [x, y, z, q] of balls) { const o = new V3(x, y, z), g = new THREE.IcosahedronGeometry(1, [0, 1, 2, 2][d]), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const v = new V3().fromBufferAttribute(p, i), k = q * .93 * (1 + .1 * Math.sin(v.x * 7 + x) * Math.sin(v.y * 6 + y) + .06 * Math.sin(v.z * 13 + z)); p.setXYZ(i, x + v.x * k, y + v.y * k * .82, z + v.z * k); }
      put(g, c => T[lit(c, o) > .45 ? 1 : 0], v => v.clone().sub(o).normalize());
      const nb = 32; for (let i = 0; i < nb; i++) { const yy = 1 - 1.75 * (i + .5) / nb, a = i * 2.39996 + x, e = new V3(Math.cos(a) * Math.sqrt(1 - yy * yy), yy, Math.sin(a) * Math.sqrt(1 - yy * yy)), c = o.clone().add(new V3(e.x, e.y * .82, e.z).multiplyScalar(q * rr(.92, 1.06))), l = lit(c, o) + rr(-.16, .16), hi = l > .05 && r() < .42 || l > .95, w = q * (hi ? rr(.27, .4) : rr(.36, .5)), k = T[hi ? 2 : l > -.05 ? 1 : 0], P = bunch(w, r, [1, 2, 4, 6][d]), g2 = hi ? .16 : 0; if (!hi && d === 0) continue; B.need(P.length, P.length * 3); const v0 = B.n, c1 = P.length - 1; P.forEach(([a1, b1], j) => { const n = B.v(c.x + e.x * q * g2, c.y + e.y * q * g2, c.z + e.z * q * g2, 0, 1, 0, k); B.N[n * 4] = a1 / 2 * 127; B.N[n * 4 + 1] = b1 / 2 * 127; B.N[n * 4 + 2] = 0; B.N[n * 4 + 3] = 127; if (j) B.tri(v0, n, v0 + 1 + j % c1); }); } }
    return B; })());
  const v = new V3(), w = new V3();
  // copy of a mesh under a matrix; glass takes the hash h of its window
  const put = (B, S, m, h = 0, only) => { const e = m.elements, sx = e[0] ** 2 + e[1] ** 2 + e[2] ** 2, sy = e[4] ** 2 + e[5] ** 2 + e[6] ** 2, sz = e[8] ** 2 + e[9] ** 2 + e[10] ** 2, sl = Math.sqrt(sy), v0 = B.n, k = [0, 0, 0, 0]; B.need(S.n, S.m);
    for (let i = 0; i < S.n; i++) { v.fromArray(S.P, i * 3).applyMatrix4(m); const a = S.N[i * 4] / sx, b = S.N[i * 4 + 1] / sy, c = S.N[i * 4 + 2] / sz; for (let j = 0; j < 4; j++) k[j] = S.C[i * 4 + j]; if (k[3] === K.glass) k[0] = h * 255; const nn = B.v(v.x, v.y, v.z, e[0] * a + e[4] * b + e[8] * c, e[1] * a + e[5] * b + e[9] * c, e[2] * a + e[6] * b + e[10] * c, k); if (S.N[i * 4 + 3]) { for (let j = 0; j < 2; j++) B.N[nn * 4 + j] = Math.max(-127, Math.min(127, S.N[i * 4 + j] * sl)); B.N[nn * 4 + 2] = 0; B.N[nn * 4 + 3] = 127; } }   // bunches of leaves: the normal holds the place in the bunch, so it takes the size of the tree
    for (let i = 0; i < S.m; i++) B.I[B.m++] = v0 + S.I[i]; };
  const quad = (B, p, n, k) => { B.need(4, 6); const a = p.map(q => B.v(q.x, q.y, q.z, n.x, n.y, n.z, k)), f = new V3().crossVectors(new V3().subVectors(p[1], p[0]), new V3().subVectors(p[2], p[0])).dot(n) > 0; if (f) { B.tri(a[0], a[1], a[2]); B.tri(a[0], a[2], a[3]); } else { B.tri(a[0], a[2], a[1]); B.tri(a[0], a[3], a[2]); } };
  // a box or a cut box; faces smaller than "area" or thinner than "edge" (metres) are left out
  const box = (B, g, m, k, area, edge, ground) => {
    if (g) { const G = shapeGeo(g), p = G.attributes.position, q = G.attributes.normal, e = m.elements, s = [0, 4, 8].map(i => e[i] ** 2 + e[i + 1] ** 2 + e[i + 2] ** 2); B.need(p.count, p.count);
      for (let i = 0; i < p.count; i += 3) { const T = [0, 1, 2].map(j => new V3().fromBufferAttribute(p, i + j).applyMatrix4(m)), ar = new V3().crossVectors(T[1].clone().sub(T[0]), T[2].clone().sub(T[0])).length() / 2; if (ar < area * .5) continue; const v0 = B.n; for (let j = 0; j < 3; j++) { const a = q.getX(i + j) / s[0], b = q.getY(i + j) / s[1], c = q.getZ(i + j) / s[2]; B.v(T[j].x, T[j].y, T[j].z, e[0] * a + e[4] * b + e[8] * c, e[1] * a + e[5] * b + e[9] * c, e[2] * a + e[6] * b + e[10] * c, k); } B.tri(v0, v0 + 1, v0 + 2); } return; }
    const c = new V3().setFromMatrixPosition(m), A = [0, 1, 2].map(i => new V3().setFromMatrixColumn(m, i).multiplyScalar(.5)), L = A.map(a => a.length() * 2);
    for (let i = 0; i < 3; i++) { const a = A[(i + 1) % 3], b = A[(i + 2) % 3], l1 = L[(i + 1) % 3], l2 = L[(i + 2) % 3]; if (l1 * l2 < area || Math.min(l1, l2) < edge) continue;
      for (const s of [1, -1]) { const n = A[i].clone().multiplyScalar(s), o = c.clone().add(n); n.normalize(); if (n.y < -.9 && (o.y < .12 || area)) continue; quad(B, [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([x, y]) => o.clone().addScaledVector(a, x).addScaledVector(b, y)), n, k); } } };
  const rects = (B, part, R, m, h) => { const pal = FAR._pal[part]; for (const [x, y0, y1, z0, z1, c, gl, d] of R) { const k = gl ? [h * 255, 0, 0, K.glass] : hs(enc(C[pal[c]], kindOf(pal[c], part))), T = (y, z) => (d === 1 ? new V3(-z, y, x) : d === 2 ? new V3(z, y, -x) : new V3(x, y, z)).applyMatrix4(m); n0.set(d ? 0 : 1, 0, d === 1 ? 1 : d === 2 ? -1 : 0).transformDirection(m); quad(B, [T(y0, z0), T(y0, z1), T(y1, z1), T(y1, z0)], n0, k); } }, n0 = new V3();
  const bbox = (B, bb, m, k, ins, area) => { const q = new THREE.Matrix4().makeTranslation((bb[0] + bb[1]) / 2, (bb[2] + bb[3]) / 2, (bb[4] + bb[5]) / 2).multiply(new THREE.Matrix4().makeScale(Math.max(.02, bb[1] - bb[0] - ins), Math.max(.02, bb[3] - bb[2] - ins), Math.max(.02, bb[5] - bb[4] - ins))); box(B, null, m.clone().multiply(q), k, area, 0); };
  // mirrored copy of a mesh (x -> -x) for the mirrored buildings of a street
  const flip = B => B.mir || (B.mir = (() => { const M = new Buf(); M.need(B.n, B.m); M.P.set(B.P.subarray(0, B.n * 3)); M.N.set(B.N.subarray(0, B.n * 4)); M.C.set(B.C.subarray(0, B.n * 4)); M.n = B.n; M.m = B.m; for (let i = 0; i < B.n; i++) { M.P[i * 3] *= -1; M.N[i * 4] *= -1; } for (let i = 0; i < B.m; i += 3) { M.I[i] = B.I[i]; M.I[i + 1] = B.I[i + 2]; M.I[i + 2] = B.I[i + 1]; } return M; })()), MX = new THREE.Matrix4().makeScale(-1, 1, 1);
  const TN = {}, tint = t => TN[t] || (TN[t] = (() => { const c = new THREE.Color('#' + t.slice(0, 6)), h = {}; c.getHSL(h, THREE.SRGBColorSpace); return c.setHSL(h.h, Math.min(1, h.s * 1.35), Math.min(.93, h.l * .82 + .2), THREE.SRGBColorSpace); })());   // = view_mat.js tint
  // trees belong to "boxes": the same mesh near and mid, so nothing changes on the way to a tree
  // one building -> list of houses (one per piece of the building, the parts go to the nearest piece): {X meshes, near parts, box, tri}
  const build = async (pv, mir) => {
    const PC = pv.pcs && pv.pcs.length ? pv.pcs : [[0, 0, 0, 0, 0, 100, 100, 600]], O = PC.map(q => ({ X: { boxes: new Buf(), mid: new Buf(), far: new Buf(), dot: new Buf(), cast: new Buf() }, near: {}, foot: [], sol: [], n: 0, box: { x: q[2] / 100 * (mir ? -1 : 1), z: q[3] / 100, y: Math.max(0, (q[4] - q[7] / 2) / 100), hx: q[5] / 200, hz: q[6] / 200, h: (q[4] + q[7] / 2) / 100 } })), IT = [], names = new Set();
    const home = p => { let b = 0, bd = 1e18; for (let i = 0; i < PC.length; i++) { const q = PC[i], dx = Math.max(0, Math.abs(p[0] - q[2]) - q[5] / 2), dy = Math.max(0, Math.abs(p[1] - q[3]) - q[6] / 2), dz = Math.max(0, Math.abs(p[2] - q[4]) - q[7] / 2) * .3, d = dx * dx + dy * dy + dz * dz; if (d < bd) { bd = d; b = i; } } return O[b]; };
    for (const it of pv.items) { const n = it[0].split('/').pop(); if (/^(SM_)?Ok(?!no)/.test(n)) continue; IT.push([n, it, mat(it), home(it[1])]); if (!n.startsWith('SM_Zn_') && !/BgStrom/.test(n)) names.add(n.replace(/^SM_/, '')); }
    const S = {}; await Promise.all([...names].map(async n => { if (!parts.has(n)) { console.warn('no model', n); return; } S[n] = [await load('m/', n), await load('l1/', n)]; }));
    let tt = performance.now();
    for (const [n, it, m, H] of IT) { if (performance.now() - tt > 40) { await new Promise(r => setTimeout(r)); tt = performance.now(); }
      const X = H.X, near = H.near; H.n++; H.box.h = Math.max(H.box.h, it[1][2] / 100);
      if (n.startsWith('SM_Zn_')) {
        const t = (/^SM_Zn_[A-Za-z]+_([A-Za-z]+)/.exec(n) || [])[1], fl = FLAT[n], kd = fl === 'glass' ? K.glass : fl ? 0 : BK[t] || (t === 'Zem' ? K.paving : t === 'Cesta' ? K.road : 0), tn = it[3] && it[3].tn, h = hash01(...it[1]), k = enc(tn ? tint(tn) : C[fl || BOX[t] || 'stone'], kd === K.slate ? 16 + Math.floor(h * 239) : kd), g = (style.box[n] || {}).geo;
        if (kd === K.glass) k[0] = Math.floor(h * 255); if (!tn && (kd === K.boards || kd === K.shingle)) k[0] = k[1] = k[2] = 0;   // 0 = the colour of the house (instance)
        { const e = m.elements; if (e[13] - (Math.abs(e[1]) + Math.abs(e[5]) + Math.abs(e[9])) / 2 < .4) { const c = [0, 4, 8].map(i => [e[i] / 2, e[i + 2] / 2, Math.abs(e[i + 1])]).sort((p, q) => p[2] - q[2]), f = mir ? -1 : 1; H.foot.push([f * e[12], e[14], f * c[0][0], c[0][1], f * c[1][0], c[1][1]]); } }   // what stands on the ground: no grass there
        box(X.boxes, g, m, k, 0, 0); box(X.far, g, m, k, .03, .05); box(X.dot, g, m, k, .3, .2); box(X.cast, g, m, k, .01, .02); continue; }
      if (/BgStrom/.test(n)) { const q = +n.slice(-1); const D = low ? [2, 1, 0] : [3, 3, 1]; put(X.boxes, tree(q, D[0]), m); put(X.far, tree(q, D[1]), m); put(X.dot, tree(q, D[2]), m); put(X.cast, tree(q, low ? 0 : 2), m); continue; }
      const p = n.replace(/^SM_/, ''); if (!S[p]) continue; const gv = (it[3] || {}).gl || 0, h = gv > 1.5 ? hash01(gv, gv * 7, 3) : hash01(...it[1]), F = FAR[p];
      (near[p] = near[p] || { B: S[p][0], L: [] }).L.push([m, h]);
      if (/^ZvDlazba/.test(p)) { const b = S[p][0].bb, c = S[p][0].C; bbox(X.mid, [b[0][0], b[1][0], b[0][1], b[1][1], b[0][2], b[1][2]], m, [c[0], c[1], c[2], 0], .02, 0); bbox(X.far, [b[0][0], b[1][0], b[0][1], b[1][1], b[0][2], b[1][2]], m, [c[0], c[1], c[2], 0], .1, 0); }
      else put(X.mid, S[p][1], m, h);
      const lv = S[p][1].lv;
      if (F && F.box) { const k = enc(C[FAR._pal[p][F.box[6]]], /^ZvKomin/.test(p) ? K.brick : 0); if (lv[2]) put(X.far, lv[2], m, h); else bbox(X.far, F.box, m, k, 0, 0); bbox(X.dot, F.box, m, k, 0, .1); bbox(X.cast, F.box, m, k, .02, 0); }
      else if (F) { put(X.far, lv[2], m, h); rects(X.dot, p, F['3'], m, h); }   // railings
      else if (lv[2] && !/LampaUlica/.test(p)) { put(X.far, lv[2], m, h); if (lv[3]) put(X.dot, lv[3], m, h); if (/Ok(no)|Dvere|Vyklad|Vchod|Pub/.test(p)) { const b = S[p][0].bb; bbox(X.cast, [b[0][0], b[0][0] + .03, b[0][1], b[1][1], b[0][2], b[1][2]], m, [0, 0, 0, 0], 0, 0); }   // closes the hole in the wall behind the glass
        if (/^Zv(Arkier|Vikier)/.test(p)) { const b = S[p][0].bb; bbox(X.cast, [b[0][0], b[1][0], b[0][1], b[1][1], b[0][2], b[1][2]], m, [0, 0, 0, 0], .24, 0); } }
      else if (/^ZvLista/.test(p)) { const b = S[p][0].bb, c = S[p][0].C; bbox(X.far, [b[0][0], b[1][0], b[0][1], b[1][1], b[0][2], b[1][2]], m, [c[0], c[1], c[2], c[3]], .03, 0); }
      else if (/LampaUlica/.test(p)) { const b = S[p][0].bb; put(X.far, lv[2], m, 0); bbox(X.cast, [-.05, .05, b[0][1], b[1][1] - .7, -.05, .05], m, enc(C.iron), 0, 0); }
    }
    // sol = everything a walker meets below 1.9 m: middle x z, two half sides (x z each), bottom, top[, radius of a post]; hero.js
    const solid = (H, m, b) => { const e = m.elements, f = mir ? -1 : 1, q = [0, 1, 2].map(i => (b[1][i] - b[0][i]) / 2), o = v.set((b[0][0] + b[1][0]) / 2, (b[0][1] + b[1][1]) / 2, (b[0][2] + b[1][2]) / 2).applyMatrix4(m), hy = Math.abs(e[1]) * q[0] + Math.abs(e[5]) * q[1] + Math.abs(e[9]) * q[2], y0 = o.y - hy, y1 = o.y + hy; if (y0 > 1.9 || y1 < .03) return; const c = [0, 4, 8].map((i, k) => [e[i] * q[k], e[i + 2] * q[k], Math.abs(e[i + 1]) / Math.hypot(e[i], e[i + 1], e[i + 2])]).sort((p, r) => p[2] - r[2]); H.sol.push([f * o.x, o.z, f * c[0][0], c[0][1], f * c[1][0], c[1][1], y0, y1]); }, CUBE = [[-.5, -.5, -.5], [.5, .5, .5]];
    for (const [n, it, m, H] of IT) { const e = m.elements, p = n.replace(/^SM_/, ''), post = r => H.sol.push([(mir ? -1 : 1) * e[12], e[14], 0, 0, 0, 0, e[13], e[13] + 4, r]); if (/BgStrom/.test(n)) post(.034 * (+n.slice(-1) === 1 ? 10 : 12.8) * Math.hypot(e[4], e[5], e[6])); else if (/LampaUlica/.test(p)) post(.14); else if (n.startsWith('SM_Zn_')) solid(H, m, CUBE); else if (S[p]) solid(H, m, S[p][0].bb); }
    const t = B => B.m / 3; for (const H of O) { if (mir) { for (const k in H.X) H.X[k] = flip(H.X[k]); const q = H.near; H.near = {}; for (const k in q) H.near[k + '#m'] = { B: flip(q[k].B), L: q[k].L.map(([m, h]) => [MX.clone().multiply(m).multiply(MX), h]) }; }
      H.tri = { near: Object.values(H.near).reduce((a, q) => a + t(q.B) * q.L.length, 0) + t(H.X.boxes), mid: t(H.X.boxes) + t(H.X.mid), far: t(H.X.far), dot: t(H.X.dot) }; }
    return O.filter(H => H.n);
  };
  return { C, build, Buf, enc, quad, tree };
};
