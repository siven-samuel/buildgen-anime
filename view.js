// view.js - draws what bg_core (WebAssembly) returns, three.js r147, flat anime look (view_mat.js). Forked from PcgGenerator/Generator/web/view.js.
// Frame: UE (cm, Z up) -> three (m): x = X, y = Z, z = Y.
(() => {
const V3 = THREE.Vector3, S = window.BgView = { inst: [], models: {}, stat: {}, dirty: true, todo: [], wait: 0, hold: 0, ink: 1 };
let R, scene, cam, sun, hemi, style, MT; const ST = S.styles = {}, SUN = new V3();
const D0 = 'data/';

// ---------------------------------------------------------------- loading
const fetch2 = (f, n = 2) => fetch(f).catch(e => n ? new Promise(r => setTimeout(r, 400)).then(() => fetch2(f, n - 1)) : Promise.reject(e));
// = city_geo.js: a bunch of leaves with a lobed edge, like cut from paper: fan of 7 lobes
const bunch = (w, r, m = 6) => { const P = [], L = 7 + Math.floor(r() * 3), n = L * m, ph = r() * 6.28, q = [...Array(L)].map(() => .72 + r() * .46), sq = .7 + r() * .22, pt = i => { i %= n; const a = i / n * 6.2832, k = w * (.6 + .42 * Math.sqrt(Math.abs(Math.sin(a * L / 2))) + (m > 5 && i % m === 2 ? .07 : m > 5 && i % m === 4 ? -.05 : 0)) * q[Math.floor(i / m)]; return [Math.cos(a + ph) * k * 1.22, Math.sin(a + ph) * k * sq]; }; for (let i = 0; i < n; i++) P.push([0, 0], pt(i), pt(i + 1)); return P; };   // points right / up; the shader turns the bunch to the camera
const get = f => fetch2(f).then(r => { if (!r.ok) throw Error('missing ' + f); return r.arrayBuffer(); });
const parseBin = b => {                                                  // anime/bake.py: positions int16, normals int8, palette index uint8, indices
  const hl = new DataView(b).getUint32(0, true), H = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, hl))), o0 = 4 + hl;
  return { bb: H.bb, s: H.s.map(s => {
    const g = new THREE.BufferGeometry(), p = new Int16Array(b, o0 + s.o[0], s.n * 3), P = new Float32Array(s.n * 3), ix = new Uint8Array(b, o0 + s.o[2], s.n), K = new Float32Array(s.n * 3);
    for (let i = 0; i < P.length; i++) P[i] = p[i] / 32767 * s.r + s.c[i % 3];
    for (let i = 0; i < s.n; i++) MT.C[H.pal[ix[i]]].toArray(K, i * 3);
    g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(new Int8Array(b, o0 + s.o[1], s.n * 3), 3, true)); g.setAttribute('color', new THREE.BufferAttribute(K, 3));
    g.setIndex(new THREE.BufferAttribute(s.w === 2 ? new Uint16Array(b, o0 + s.o[3], s.i) : new Uint32Array(b, o0 + s.o[3], s.i), 1)); return { m: s.m, g };
  }) };
};
// round painted tree: trunk, limbs and balls of leaves in three greens (light side, middle, shade); replaces the leaf-card trees of the original
const tree = (n, h) => {
  let s = n * 911 + 7; const r = () => (s = s * 48271 % 2147483647) / 2147483647, rr = (a, b) => a + (b - a) * r(), P = [], N = [], K = [], F = {}, sunv = new V3(-.45, .8, .4).normalize();
  const put = (g, col, nrm) => { const q = g.index ? g.toNonIndexed() : g, p = q.attributes.position, m = q.attributes.normal; for (let i = 0; i < p.count; i += 3) { const a = new V3().fromBufferAttribute(p, i), c = a.clone().add(new V3().fromBufferAttribute(p, i + 1)).add(new V3().fromBufferAttribute(p, i + 2)).divideScalar(3), k = typeof col === 'function' ? col(c) : col;
    for (let j = 0; j < 3; j++) { const v = new V3().fromBufferAttribute(p, i + j), w = nrm ? nrm(v) : new V3().fromBufferAttribute(m, i + j); P.push(v.x, v.y, v.z); N.push(w.x, w.y, w.z); K.push(k.r, k.g, k.b); } } };
  const limb = (a, b, r0, r1) => { const d = b.clone().sub(a), g = new THREE.CylinderGeometry(r1, r0, d.length(), 7); g.translate(0, d.length() / 2, 0); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new V3(0, 1, 0), d.normalize())); g.translate(a.x, a.y, a.z); put(g, MT.C.bark); };
  const top = new V3(rr(-.2, .2), h * .42, rr(-.2, .2)), cc = new V3(0, h * .66, 0), balls = [[0, h * .82, 0, h * .19]], T = [MT.C.leaf_dark, MT.C.leaf, MT.C.leaf_light];
  limb(new V3(0, -.12, 0), top, h * .026, h * .017); const nb = 6; for (let i = 0; i < nb; i++) { const a = i / nb * 6.283 + rr(-.3, .3), d = h * rr(.15, .2), y = h * rr(.52, .68); balls.push([Math.cos(a) * d, y, Math.sin(a) * d, h * rr(.13, .17)]); limb(top.clone().multiplyScalar(rr(.82, 1)), new V3(Math.cos(a) * d * .8, y - h * .03, Math.sin(a) * d * .8), h * .012, h * .005); }
  const lit = (c, o) => c.clone().sub(o).normalize().dot(sunv) * .5 + c.clone().sub(cc).normalize().dot(sunv) * .6;
  for (const [x, y, z, q] of balls) { const o = new V3(x, y, z), g = new THREE.IcosahedronGeometry(1, 2), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const v = new V3().fromBufferAttribute(p, i), k = q * .93 * (1 + .1 * Math.sin(v.x * 7 + x) * Math.sin(v.y * 6 + y) + .06 * Math.sin(v.z * 13 + z)); p.setXYZ(i, x + v.x * k, y + v.y * k * .82, z + v.z * k); }
    put(g, c => T[lit(c, o) > .45 ? 1 : 0], v => v.clone().sub(o).normalize());
    for (let i = 0; i < 32; i++) { const yy = 1 - 1.75 * (i + .5) / 32, a = i * 2.39996 + x, e = new V3(Math.cos(a) * Math.sqrt(1 - yy * yy), yy, Math.sin(a) * Math.sqrt(1 - yy * yy)), c = o.clone().add(new V3(e.x, e.y * .82, e.z).multiplyScalar(q * rr(.92, 1.06))), l = lit(c, o) + rr(-.16, .16), hi = l > .05 && r() < .42 || l > .95, w = q * (hi ? rr(.27, .4) : rr(.36, .5)), k = T[hi ? 2 : l > -.05 ? 1 : 0], g2 = hi ? .16 : 0; for (const [a1, b1] of bunch(w, r)) { P.push(c.x + e.x * q * g2, c.y + e.y * q * g2, c.z + e.z * q * g2); N.push(sunv.x, sunv.y, sunv.z); K.push(k.r, k.g, k.b); F[P.length / 3 - 1] = [a1, b1]; } } }
  const g = new THREE.BufferGeometry(); for (const [k, a] of [['position', P], ['normal', N], ['color', K]]) g.setAttribute(k, new THREE.Float32BufferAttribute(a, 3)); g.setIndex([...Array(P.length / 3).keys()]); const bn = new Float32Array(P.length); for (const i in F) { bn[i * 3] = F[i][0]; bn[i * 3 + 1] = F[i][1]; bn[i * 3 + 2] = 1; } g.setAttribute('bun', new THREE.BufferAttribute(bn, 3));
  return { bb: [[-h * .3, 0, -h * .3], [h * .3, h, h * .3]], s: [{ m: 'tree', g }] };
};
const model = n => S.models[n] || (S.models[n] = /^BgStrom/.test(n) ? Promise.resolve().then(() => tree(+n.slice(-1), n === 'BgStrom_1' ? 10 : 12.8)) : style.has.has(n) ? get(D0 + 'm/' + n + '.bin').then(parseBin) : Promise.reject(Error('no model ' + n)));
const once = (() => { const M = {}; return (k, f) => M[k] || (M[k] = f()); })();

// ---------------------------------------------------------------- instances
const cube = new THREE.BoxGeometry(1, 1, 1);
const mat = it => {                                                     // = Place.cpp [K] item transform, in the three frame
  const [, p, yaw, e0] = it, e = e0 || {}, sc = e.sc || 1, sy = sc * (e.sy || 1), sz = sc * (e.sz || 1); let X = e.ax, Z = e.az;
  if (!X) { const r = yaw * Math.PI / 180; X = [Math.cos(r), Math.sin(r), 0]; Z = [0, 0, 1]; }
  const Y = [Z[1] * X[2] - Z[2] * X[1], Z[2] * X[0] - Z[0] * X[2], Z[0] * X[1] - Z[1] * X[0]];
  return new THREE.Matrix4().set(X[0] * sc, Z[0] * sz, Y[0] * sy, p[0] / 100, X[2] * sc, Z[2] * sz, Y[2] * sy, p[2] / 100, X[1] * sc, Z[1] * sz, Y[1] * sy, p[1] / 100, 0, 0, 0, 1);
};
const hash01 = (x, y, z) => {                                           // = Place.cpp plc_win_hash01: which window is lit
  const r = v => Math.sign(v) * Math.round(Math.abs(v)), m = Math.imul; let h = (m(r(x), 73856093) ^ m(r(y), 19349663) ^ m(r(z), 83492791)) >>> 0;
  h = (h ^ (h >>> 13)) >>> 0; h = m(h, 0x5bd1e995) >>> 0; h = (h ^ (h >>> 15)) >>> 0; return (h & 0xFFFFFF) / 16777216;
};

const add = (g, m, L, o = {}) => {
  const x = new THREE.InstancedMesh(g, m, L.length); L.forEach((q, i) => x.setMatrixAt(i, q)); x.castShadow = !o.nosh; x.receiveShadow = true; x.frustumCulled = false;
  if (o.tn) o.tn.forEach((c, i) => x.setColorAt(i, c));
  if (o.mir) { x.matrixAutoUpdate = false; x.matrix.copy(MIR); x.matrixWorldNeedsUpdate = true; }   // mirrored copies: the mesh mirrors, three turns the faces
  if (o.noInk) x.userData.noInk = 1; if (o.soft) { x.userData.soft = 1; x.customDepthMaterial = MT.leafDepth; } if (o.own) x.userData.own = 1; if (o.ro) x.renderOrder = o.ro; scene.add(x); S.inst.push(x);
};
// dust, grass and pebbles along walls and the road (in UE the PCG graph PCG_Okraje; own random numbers, so not the same tufts)
const PR = { dust: [1.0, [-1, 4], [-1, 5], [.8, 1.25], .22, 'Prach', 2], grass: [4.5, [1, 12], [1, 8], [.6, 1.25], .55, 'Trava', 3], stalk: [1.4, [6, 45], [6, 50], [.7, 1.2], .4, 'Steblo', 2], pebbles: [2.4, [5, 34], [5, 42], [.6, 1.3], .3, 'Kamienky', 3] };
const edges = (L, G) => {
  let s = 7; const r = () => (s = s * 48271 % 2147483647) / 2147483647;
  for (const it of L) {
    const side = /Stena/.test(it[0]) ? 'wall' : 'road', X = it[3].ax, Y = [-X[1], X[0]], len = it[3].sy * 100;
    for (const d in (style.verges[side] || {})) {
      const k = style.verges[side][d], q = PR[d]; if (!k || !q || d === 'dust') continue;
      const st = 100 / (q[0] * Math.max(k, .5)), of = q[side === 'wall' ? 1 : 2], cut = Math.min(.9, Math.max(.05, q[4] + (1 - k) * .25)), ph = r() * 9;
      for (let t = -len / 2 + st * .3; t < len / 2; t += st) {
        const n = .5 + .5 * Math.sin(t / 60 + ph) * Math.sin(t / 137 + ph * 2); if (n * .6 + r() * .4 < cut) continue;
        const u = t + (r() - .5) * st * .9, v = of[0] + r() * (of[1] - of[0]), c = q[3][0] + r() * (q[3][1] - q[3][0]), a = d === 'dust' ? Math.atan2(X[1], X[0]) : r() * 6.283, ni = 'Ok' + q[5] + '_' + (1 + Math.floor(r() * q[6]));
        (G[ni] = G[ni] || []).push([ni, [it[1][0] + X[0] * v + Y[0] * u, it[1][1] + X[1] * v + Y[1] * u, it[1][2] + (d === 'dust' ? .3 : 0)], a * 57.29578, { sc: c }]);
      }
    }
  }
};
// items grouped by model; an item may carry a copy matrix (it[4], three frame, street.js) and "#m" in the key = mirrored copy (own mesh, see add)
const gather = pv => {
  const G = {}, E = [];
  for (const it of pv.items) { const n = it[0].split('/').pop(); if (/OkCiara/.test(n)) E.push(it); else if (!/^(SM_)?Ok(Prach|Mach|Listie)/.test(n)) (G[n] = G[n] || []).push(it); }
  edges(E, G);
  return G;
};
// the island under the building (island.js); its size goes in steps, so it stays the same while the building is edited
const island = b => {
  const e = b.isEmpty() ? [-6, 6, -6, 6] : [b.min.x, b.max.x, b.min.z, b.max.z], o = Island.fit(...e, 12, { m: 13, amp: 10, H: 16, k: .8, isles: 7, seed: 23, sun: [SUN.x, SUN.y, SUN.z] }), k = JSON.stringify(o); if (k === S.islKey) return; S.islKey = k; const I = S.isl = Island.make(o);
  [I.top, I.rock, I.sea].forEach((g, i) => { const x = S.land[i]; if (x.visible) x.geometry.dispose(); x.geometry = g; x.visible = true; }); const U = S.land[2].material.uniforms; U.per.value = I.per * 1.8; I.circles.forEach((c, i) => U.isl.value[i].set(...c)); };
// plants of the meadow around the building (nature.js), none where a part of the house touches the ground
const meadow = G => {
  const D = .3, T = new Set(), key = (x, z) => Math.floor(x / D) * 65536 + Math.floor(z / D), b = new THREE.Box3(), RA = S.phone ? 26 : 44;
  for (const n in G) if (n.startsWith('SM_Zn_')) for (const it of G[n]) { const e = mat(it).elements; if (e[13] - (Math.abs(e[1]) + Math.abs(e[5]) + Math.abs(e[9])) / 2 > .4) continue; b.expandByPoint(new V3(e[12], 0, e[14]));
    const [A, B] = [0, 4, 8].map(i => [e[i] / 2, e[i + 2] / 2, Math.abs(e[i + 1])]).sort((p, q) => p[2] - q[2]), n1 = Math.ceil(Math.hypot(A[0], A[1]) / D * 2) + 1, n2 = Math.ceil(Math.hypot(B[0], B[1]) / D * 2) + 1; for (let i = -n1; i <= n1; i++) for (let j = -n2; j <= n2; j++) T.add(key(e[12] + A[0] * i / n1 + B[0] * j / n2, e[14] + A[1] * i / n1 + B[1] * j / n2)); }
  island(b); const c = b.isEmpty() ? new V3() : b.getCenter(new V3()), hx = b.isEmpty() ? 0 : (b.max.x - b.min.x) / 2, hz = b.isEmpty() ? 0 : (b.max.z - b.min.z) / 2, O = Nature.place(Math.floor(c.x - RA), Math.floor(c.z - RA), RA * 2, (x, z) => S.isl.inside(x, z) && Math.hypot(Math.max(0, Math.abs(x - c.x) - hx), Math.max(0, Math.abs(z - c.z) - hz)) < RA * .8 && !T.has(key(x, z)), S.phone ? .6 : 1);
  if (!S.plants) { MT.RANGE.value = S.phone ? 60 : 80; S.plants = Nature.geos().map(g0 => { const g = new THREE.InstancedBufferGeometry(); for (const k in g0.attributes) g.setAttribute(k, g0.attributes[k]); const x = new THREE.Mesh(g, MT.plants()); x.frustumCulled = false; x.receiveShadow = true; x.userData.noInk = 1; scene.add(x); return x; }); }
  S.plants.forEach((x, i) => { x.geometry.dispose(); x.geometry.setAttribute('gi', new THREE.InstancedBufferAttribute(new Float32Array(O[i]), 4)); x.geometry.instanceCount = O[i].length / 4; x.visible = O[i].length > 0; });
};
const MIR = new THREE.Matrix4().makeScale(-1, 1, 1);
// scraps of dirt, moss and fallen leaves of the original are left out: flat colours have nothing to show there
const realize = async (G, wear, lit, opt) => {
  const J = [], miss = []; let tri = 0, calls = 0, items = 0;
  for (const key in G) {
    const L = G[key], n = key.replace(/#m$/, ''), mir = n !== key; items += L.length;
    const MM = L.map(q => { const m = mat(q); if (q[4]) m.premultiply(q[4]); if (mir) m.premultiply(MIR); return m; });
    const FL = { SM_Zn_Okno: 'glass', SM_Zn_Doplnok: 'wood', SM_Zn_Rastlina: 'leaf', SM_Zn_Dvere: 'door' }[n];
    if (FL || n.startsWith('SM_Zn_')) {                                  // boxes: colour per instance
      const g = MT.shapeGeo((style.box[n] || {}).geo), d = FL ? MT.C[FL] : MT.boxCol(n), tn = L.map(q => q[3] && q[3].tn ? MT.tint(q[3].tn) : d);
      J.push(() => { add(g, FL ? MT.white : MT.boxMat(n), MM, { tn, mir }); tri += (g.index ? g.index.count : g.attributes.position.count) / 3 * L.length; calls++; }); continue; }
    const k = n.replace(/^SM_/, '');
    J.push(model(k).then(md => { const X = [];
      for (const s of md.s) {
        let m = MT.solid, o = { mir }, g = s.g;
        if (s.m === 'tree') { m = MT.leaves(); o = { mir, soft: 1 }; }
        else if (/^ZvKomin/.test(k)) m = MT.drawn(5);
        else if (/^Ok(Trava|Steblo|Burina)/.test(k)) { m = MT.plant(); o = { nosh: 1, noInk: 1, mir }; }
        else if (/^OkKam/.test(k)) o = { nosh: 1, noInk: 1, mir };
        else if (/glass|flame/.test(s.m) && /Lampa/.test(k)) m = once('lamp', MT.lamp);
        else if (s.m === 'glass') { m = once('glass_' + k, () => MT.glass(md.bb)); g = s.g.clone(); o = { own: 1, mir };
          g.setAttribute('lit', new THREE.InstancedBufferAttribute(new Float32Array(L.map(it => { const gv = it[3].gl || 0; return (gv > 1.5 ? hash01(gv, gv * 7, 3) : hash01(...it[1])) * 100 < (/Vyklad|Pub|Vchod|Dvere/.test(k) ? Math.max(lit, 75) : lit) ? 1 : 0; })), 1)); }
        X.push([g, m, o]);
      }
      return () => X.forEach(([g, m, o]) => { add(g, m, MM, o); tri += g.index.count / 3 * L.length; calls++; });
    }).catch(e => { miss.push(k); return () => {}; }));
  }
  const done = await Promise.all(J); if (opt.stale && opt.stale()) return false;
  S.inst.forEach(x => { scene.remove(x); if (x.userData.own) x.geometry.dispose(); x.dispose(); }); S.inst = []; done.forEach(f => f()); if (opt.meadow) { const t = performance.now(); meadow(G); S.tMeadow = performance.now() - t; }
  S.stat = { items, tri, calls, miss }; if (miss.length) console.warn('no model: ' + miss.join(' ')); R.shadowMap.needsUpdate = true; S.dirty = true;
  const b = new THREE.Box3(), e = new THREE.Matrix4(); for (const key in G) if (key.startsWith('SM_Zn_')) for (const q of G[key]) { const p = new V3(q[1][0] / 100, q[1][2] / 100, q[1][1] / 100); if (q[4]) p.applyMatrix4(q[4]); b.expandByPoint(p); }
  if (opt.box) b.union(opt.box); S.box = b; S.shadow(b);
  return true;
};
S.shadow = b => {                                                       // the sun's shadow covers the box (a building or the whole street)
  if (b.isEmpty()) return; const r = Math.max(6, b.getSize(new V3()).length() / 2 + 2.5), c = sun.shadow.camera; b.getCenter(S.center); sun.shadow.normalBias = Math.max(0.012, r / 1000);
  Object.assign(c, { left: -r, right: r, top: r, bottom: -r, near: 1, far: 60 + 2 * r }); c.updateProjectionMatrix(); sun.position.copy(S.center).addScaledVector(SUN, 30 + r); sun.target.position.copy(S.center); sun.target.updateMatrixWorld(); R.shadowMap.needsUpdate = true;
};
S.build = (out, opt = {}) => { const pv = out.bld.pv; return realize(gather(pv), pv.wear, opt.lit == null ? 15 : opt.lit, Object.assign({ meadow: 1 }, opt)); };
// a street (street.js): T = [{pv, mats: [{M: Matrix4 template -> world (three frame), mir}], G (filled here, kept by the caller)}], extra = world items (lamps, trees)
S.buildStreet = (T, extra, opt = {}) => {
  const G = {}; let wear = null;
  for (const t of T) { const Gt = t.G || (t.G = gather(t.pv)); if (wear == null) wear = t.pv.wear;
    for (const c of t.mats) for (const n in Gt) { const k = c.mir ? n + '#m' : n, D = G[k] || (G[k] = []); for (const it of Gt[n]) D.push([it[0], it[1], it[2], it[3], c.M]); } }
  for (const it of extra) { const n = it[0].split('/').pop(); (G[n] = G[n] || []).push(it); }
  return realize(G, wear, opt.lit == null ? 15 : opt.lit, opt);
};
S.extra = (k, o) => { const P = S.ex || (S.ex = {}); if (P[k]) { scene.remove(P[k]); P[k].traverse(x => { if (x.geometry && !x.userData.keep) x.geometry.dispose(); }); delete P[k]; } if (o) { P[k] = o; scene.add(o); } R.shadowMap.needsUpdate = true; S.dirty = true; };
S.warmNew = async () => 0;

// ---------------------------------------------------------------- sky with cloud shapes, light, ink lines
const SKYF = `varying vec3 d; void main() { float y = normalize(d).y; vec3 c = mix(vec3(0.56, 0.82, 0.94), vec3(0.34, 0.71, 0.94), smoothstep(0.0, 0.13, y)); c = mix(c, vec3(0.14, 0.56, 0.86), smoothstep(0.10, 0.45, y)); c = mix(c, vec3(0.08, 0.43, 0.76), smoothstep(0.4, 1.0, y)); if (y < 0.0) c = pow(vec3(${new THREE.Color('#' + Island.COL.far).toArray().map(x => x.toFixed(4))}), vec3(1.0)); gl_FragColor = vec4(pow(c, vec3(2.2)), 1.0);
#include <encodings_fragment>
}`;
const clouds = () => { const m = new THREE.Mesh(Nature.clouds(182, [SUN.x, SUN.y, SUN.z]), new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide, depthWrite: false })); m.renderOrder = -1; return m; };   // nature.js, the same as in the city
// ink = the drawn outlines: normals and depth go to a small float target, the last pass darkens the picture where they jump. S.ink = 0 draws straight to the screen (phones)
const NM = new THREE.ShaderMaterial({ side: THREE.DoubleSide, blending: THREE.NoBlending,
  vertexShader: `varying vec3 n; varying float z; void main() { vec4 p = vec4(position, 1.0); vec3 m = normal;
#ifdef USE_INSTANCING
  p = instanceMatrix * p; m = mat3(instanceMatrix) * (m / vec3(dot(instanceMatrix[0].xyz, instanceMatrix[0].xyz), dot(instanceMatrix[1].xyz, instanceMatrix[1].xyz), dot(instanceMatrix[2].xyz, instanceMatrix[2].xyz)));
#endif
  p = modelViewMatrix * p; n = normalMatrix * m; z = -p.z; gl_Position = projectionMatrix * p; }`,
  fragmentShader: 'varying vec3 n; varying float z; void main() { float q = floor(z * 8.0) / 8.0; vec3 m = normalize(n); if (m.z < 0.0) m = -m; gl_FragColor = vec4(m.xy, q, z - q); }' });
const INK = new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, toneMapped: false, uniforms: { c: { value: null }, n: { value: null }, px: { value: new THREE.Vector2() }, k: { value: 1 }, on: { value: 1 } }, vertexShader: 'varying vec2 v; void main() { v = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
  fragmentShader: `uniform sampler2D c, n; uniform vec2 px; uniform float k, on; varying vec2 v;
vec4 g4(vec2 u) { vec4 t = texture2D(n, u); float d = t.z + t.w; return d < 0.05 ? vec4(0.0, 0.0, 1.0, 1.0 / 400.0) : vec4(t.xy, sqrt(max(0.0, 1.0 - dot(t.xy, t.xy))), 1.0 / d); }
vec2 pr(vec4 a, vec4 l, vec4 r) { float m = max(a.a, max(l.a, r.a)); if (m < 0.004) return vec2(0.0); float dist = 1.0 / m, s = max(2.0 * a.a - l.a - r.a, 0.0) / m, g = max(1.0 - dot(a.xyz, l.xyz), 1.0 - dot(a.xyz, r.xyz));
  return vec2(smoothstep(0.03, 0.12, s) * smoothstep(330.0, 60.0, dist), max(smoothstep(0.004, 0.012, s), smoothstep(0.2, 0.55, g) * 0.8) * smoothstep(110.0, 30.0, dist)); }   // x = outline (nearer side only), y = inner edge
void main() { vec4 a = g4(v); vec2 o = px * floor(max(1.0, k * mix(1.1, 0.7, smoothstep(10.0, 90.0, 1.0 / a.a))) + 0.5); vec2 e = max(pr(a, g4(v - vec2(o.x, 0.0)), g4(v + vec2(o.x, 0.0))), pr(a, g4(v - vec2(0.0, o.y)), g4(v + vec2(0.0, o.y))));
  vec3 q = texture2D(c, v).rgb; q = mix(q, q * vec3(0.34, 0.33, 0.38), e.y * 0.75 * on); q = mix(q, q * q * 0.2 + vec3(0.010, 0.009, 0.012), e.x * 0.85 * on); gl_FragColor = vec4(q, 1.0);
#include <encodings_fragment>
}` });
// Smoothing over time, the same as in the city (city_mat.js): every picture is moved by a part of a pixel and mixed into the previous one, shifted to the new camera.
const VS = 'varying vec2 v; void main() { v = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }', TAA = new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, toneMapped: false, vertexShader: VS,
  uniforms: { c: { value: null }, d: { value: null }, h: { value: null }, px: { value: new THREE.Vector2() }, hp: { value: new THREE.Vector2() }, ray: { value: new THREE.Vector2() }, nf: { value: new THREE.Vector2() }, re: { value: new THREE.Matrix4() }, k: { value: 1 }, loose: { value: 0 }, cy: { value: new THREE.Vector4() }, wet: { value: -1e6 } },
  fragmentShader: `uniform sampler2D c, d, h; uniform vec2 px, hp, ray, nf; uniform mat4 re; uniform float k, loose, wet; uniform vec4 cy; varying vec2 v;
void main() { vec3 c0 = texture2D(c, v).rgb, lo = c0, hi = c0, m1 = c0, m2 = c0 * c0; float z = texture2D(d, v).r;
  for (int y = -1; y < 2; y++) for (int x = -1; x < 2; x++) { if (x == 0 && y == 0) continue; vec2 q = v + px * vec2(x, y); vec3 t = texture2D(c, q).rgb; lo = min(lo, t); hi = max(hi, t); m1 += t; m2 += t * t; z = min(z, texture2D(d, q).r); }
  float D = nf.x * nf.y / (nf.y - z * (nf.y - nf.x)); vec4 p = re * vec4(vec3((v * 2.0 - 1.0) * ray, -1.0) * D, 1.0); vec2 u = p.xy / p.w * 0.5 + 0.5;
  vec2 s = u / hp, b = floor(s - 0.5) + 0.5, f = s - b, w0 = f * (f * (-0.5 * f + 1.0) - 0.5), w1 = f * f * (1.5 * f - 2.5) + 1.0, w2 = f * (f * (-1.5 * f + 2.0) + 0.5), w3 = f * f * (0.5 * f - 0.5), w = w1 + w2, A = (b - 1.0) * hp, C = (b + w2 / w) * hp, E = (b + 2.0) * hp;
  vec3 o = texture2D(h, C).rgb * w.x * w.y + texture2D(h, vec2(C.x, A.y)).rgb * w.x * w0.y + texture2D(h, vec2(A.x, C.y)).rgb * w0.x * w.y + texture2D(h, vec2(E.x, C.y)).rgb * w3.x * w.y + texture2D(h, vec2(C.x, E.y)).rgb * w.x * w3.y;
  o = max(o / (w.x * w.y + w.x * w0.y + w0.x * w.y + w3.x * w.y + w.x * w3.y), 0.0); vec3 m = m1 / 9.0, sd = sqrt(max(m2 / 9.0 - m * m, 0.0)) * 1.5; vec3 oc = clamp(o, max(lo, m - sd), min(hi, m + sd));
  float dry = step(wet, dot(cy, vec4(vec3((v * 2.0 - 1.0) * ray, -1.0) * D, 1.0)));
  bool out1 = p.w <= 0.0 || u.x < 0.0 || u.y < 0.0 || u.x > 1.0 || u.y > 1.0; gl_FragColor = vec4(mix(mix(oc, o, loose * dry), c0, out1 ? 1.0 : max(k, (1.0 - dry) * 0.22)), 1.0); }` });
const OUT = new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, toneMapped: false, uniforms: { c: { value: null } }, vertexShader: VS, fragmentShader: 'uniform sampler2D c; varying vec2 v; void main() { gl_FragColor = vec4(texture2D(c, v).rgb, 1.0);\n#include <encodings_fragment>\n}' });
const half = o => new THREE.WebGLRenderTarget(1, 1, Object.assign({ type: THREE.HalfFloatType, depthBuffer: false }, o)), hal = (i, b) => { let f = 1, r = 0; while (i) { f /= b; r += f * (i % b); i = Math.floor(i / b); } return r; };
let cRT, nRT, aRT, HI, hk = 0, hn = 0, seen = false, DPR = 1; const VP = new THREE.Matrix4(), VN = new THREE.Matrix4(); S.still = 0; const qs = new THREE.Scene(), qc = new THREE.Camera(), quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), INK); quad.frustumCulled = false; qs.add(quad); const full = (m, t) => { quad.material = m; R.setRenderTarget(t); R.render(qs, qc); };
S.init = async (canvas, o = {}) => {
  R = S.R = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' }); R.outputEncoding = THREE.sRGBEncoding; R.toneMapping = THREE.NoToneMapping;
  R.shadowMap.enabled = true; R.shadowMap.type = THREE.PCFSoftShadowMap; R.shadowMap.autoUpdate = false;
  scene = S.scene = new THREE.Scene(); cam = S.cam = new THREE.PerspectiveCamera(50, 1, 0.3, 2600); S.center = new V3(24.5, 3, -25); S.phone = !!o.phone; S.move = !!o.move;
  const [pal, st] = await Promise.all(['palette.json', 'style.json'].map(f => fetch2(D0 + f).then(r => r.json()))); MT = S.MT = BgMat(pal); style = S.style = Object.assign(st, { key: 'viktoriansky', has: new Set(st.parts) }); ST.viktoriansky = style;
  const p = (o.pitch || -40) * Math.PI / 180, y = (o.yaw == null ? -42 : o.yaw) * Math.PI / 180; SUN.set(-Math.cos(p) * Math.cos(y), -Math.sin(p), -Math.cos(p) * Math.sin(y));
  sun = S.light = new THREE.DirectionalLight(new THREE.Color(.845, .74, .43), 1); sun.castShadow = true; sun.shadow.mapSize.set(o.shadow || 4096, o.shadow || 4096); sun.shadow.bias = -0.0003; sun.shadow.radius = 1.5; hemi = new THREE.HemisphereLight(new THREE.Color(.155, .26, .57), new THREE.Color(.17, .26, .49), 1); scene.add(sun, sun.target, hemi);
  const dome = S.dome = new THREE.Group(), sk = new THREE.Mesh(new THREE.SphereGeometry(200, 32, 24), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, vertexShader: 'varying vec3 d; void main() { d = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }', fragmentShader: SKYF })); sk.renderOrder = -2;
  dome.add(sk, clouds()); dome.children.forEach(x => { x.frustumCulled = false; }); dome.userData.noInk = 1; scene.add(dome);
  const eg = new THREE.BufferGeometry(); S.land = [MT.ground(), MT.rock(), MT.sea([SUN.x, SUN.y, SUN.z])].map((m, i) => { const x = new THREE.Mesh(eg, m); x.frustumCulled = false; x.visible = false; x.receiveShadow = i < 1; scene.add(x); return x; }); S.ground = S.land[0]; S.shadow(new THREE.Box3(new V3(-10, 0, -10), new V3(10, 10, 10)));
};
S.size = (w, h, dpr = 1) => { R.setPixelRatio(dpr); R.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); const W = Math.floor(w * dpr), H = Math.floor(h * dpr); [cRT, nRT].forEach(t => { if (t) { if (t.depthTexture) t.depthTexture.dispose(); t.dispose(); } });
  cRT = new THREE.WebGLRenderTarget(W, H, { type: THREE.HalfFloatType, depthTexture: new THREE.DepthTexture(W, H, THREE.UnsignedIntType) }); nRT = new THREE.WebGLRenderTarget(W, H, { type: THREE.HalfFloatType, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
  if (!aRT) { aRT = half(); HI = [half(), half()]; } aRT.setSize(W, H); DPR = dpr; INK.uniforms.c.value = cRT.texture; INK.uniforms.n.value = nRT.texture; INK.uniforms.px.value.set(1 / W, 1 / H); INK.uniforms.k.value = dpr; S.dirty = true; };
S.pump = () => {};
S.sea = dt => { S.seaT = ((S.seaT || 0) + dt) % (64 * 29 / 1.7); S.land[2].material.uniforms.tm.value = S.seaT; };   // the sea moves (not on phones, app.js)
S.render = () => {
  if (S.over) {                                                          // Streets: only the outlines, on top of the city page (street.js)
    if (S.follow) S.follow(); cam.updateMatrixWorld(); const ks = scene.children, o = S.ex && S.ex.ov; scene.children = o ? [o] : []; R.setRenderTarget(null); R.setClearColor(0, 0); R.clear(); R.render(scene, cam); scene.children = ks; return; }
  cam.updateMatrixWorld(); S.dome.position.copy(cam.position);
  const W = cRT.width, H = cRT.height, old = HI[hk], now = HI[1 - hk], U = TAA.uniforms, st = S.still, tn = Math.tan(cam.fov * Math.PI / 360); hn = hn % 16 + 1; if (now.width !== W || now.height !== H) now.setSize(W, H);
  VN.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse); U.re.value.multiplyMatrices(VP, cam.matrixWorld); VP.copy(VN); U.ray.value.set(tn * cam.aspect, tn); U.nf.value.set(cam.near, cam.far); U.px.value.set(1 / W, 1 / H); U.hp.value.set(1 / old.width, 1 / old.height);
  U.c.value = aRT.texture; U.d.value = cRT.depthTexture; U.h.value = old.texture; U.k.value = seen ? Math.max(1 / 32, st > 8 ? 1 / (st - 3) : st ? .15 : .1) : 1; U.loose.value = st > 8 ? 1 : 0; { const e = cam.matrixWorld.elements; U.cy.value.set(e[1], e[5], e[9], e[13]); U.wet.value = S.move && S.isl ? .4 - S.isl.H : -1e6; } INK.uniforms.on.value = S.ink ? 1 : 0; cam.setViewOffset(W, H, hal(hn, 2) - .5, hal(hn, 3) - .5, W, H);
  R.setRenderTarget(cRT); R.render(scene, cam); const hid = [], soft = []; scene.traverse(x => { if (x.userData.soft) soft.push([x, x.material]); if (x.visible && (x.userData.noInk || x.userData.noAO || x.userData.soft)) { x.visible = false; hid.push(x); } });
  scene.overrideMaterial = NM; R.setRenderTarget(nRT); R.setClearColor(0, 0); R.clear(); R.render(scene, cam); scene.overrideMaterial = null;
  if (soft.length) { const ks = scene.children; scene.children = soft.map(x => x[0]); soft.forEach(x => { x[0].visible = true; x[0].material = MT.leafNone; }); R.autoClear = false; R.render(scene, cam); R.autoClear = true; soft.forEach(x => { x[0].material = x[1]; }); scene.children = ks; }
  hid.forEach(x => x.visible = true); cam.clearViewOffset(); full(INK, aRT); full(TAA, now); OUT.uniforms.c.value = now.texture; full(OUT, null); hk = 1 - hk; seen = true;
};
})();
