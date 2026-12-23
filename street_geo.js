// street_geo.js - the geometry of a street without a renderer: templates (a building without its own sidewalk), roads with sidewalks and kerbs, paving under
// the buildings, places of lamps and trees, "Auto road". Used by street.js (the Streets tab) and by city.js (the big city page), so both show the same street.
// ST = saved street {cp, rd, def, auto, n}, TPL = {id: template}. UE cm (X, Y, Z up); three (m): x = X, y = Z, z = Y. roads() -> {groups: {k: {g: {p, n, u}, t}}, items}
window.BgStreetGeo = (THREE, ST, TPL) => {
const V = THREE.Vector3, STY = { 21: 'viktoriansky' }, WT = () => ['T_Chodnik', 'T_Obrubnik'];
const SETBACK = 50, FLOOR = 200, WALK_H = 15, ROAD_H = 2;                 // cm: building 50 cm behind the sidewalk (BGS_SETBACK), paving 2 m around a building
// a building whose houses stand apart = several groups of touching pieces; the fill places every group by itself as "id#k"
const groupsOf = d => { const P = d && d.pieces || []; if (P.length < 2 || P.some(p => ![p.x, p.y, p.l, p.w].every(Number.isFinite))) return [P]; const par = P.map((_, i) => i), root = i => par[i] === i ? i : (par[i] = root(par[i])), e = .6, hx = p => p.turn ? p.w : p.l, hy = p => p.turn ? p.l : p.w;
  P.forEach((a, i) => P.forEach((b, k) => { if (k > i && a.x - e < b.x + hx(b) && b.x - e < a.x + hx(a) && a.y - e < b.y + hy(b) && b.y - e < a.y + hy(a)) par[root(k)] = root(i); })); const G = {}; P.forEach((p, i) => (G[root(i)] = G[root(i)] || []).push(p)); return Object.values(G); };
const docOf = (D, id) => { const [b, k] = id.split('#'), d = (D || {})[b]; if (!d || k == null) return d || null; const g = groupsOf(d)[+k]; return g && g.length ? Object.assign({}, d, { pieces: g, count: g.length }) : null; };
const partsOf = (D, id) => { const G = groupsOf(D[id]); return G.length < 2 ? [id] : G.map((g, k) => Math.max(...g.map(p => (+p.z || 0) + (+p.h || 0))) > 3 ? id + '#' + k : null).filter(Boolean); };   // lone platforms are no houses
const tplOf = (id, v, out, d) => {                                        // the answer of the core -> template
  const pv = out && out.bld && out.bld.pv; if (!pv) return null;
  const items = pv.items.filter(it => !/\/Ulica\//.test(it[0]) && !/OkCiara_Cesta/.test(it[0]));
  let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9, z1 = 0;
  for (const q of pv.pcs) { x0 = Math.min(x0, q[2] - q[5] / 2); x1 = Math.max(x1, q[2] + q[5] / 2); y0 = Math.min(y0, q[3] - q[6] / 2); y1 = Math.max(y1, q[3] + q[6] / 2); z1 = Math.max(z1, q[4] + q[7] / 2); }
  if (x0 > x1) return null;
  return { v, id, pv: { items, pcs: pv.pcs, wear: pv.wear }, org: [(x0 + x1) / 2, (y0 + y1) / 2, 0], size: [Math.round(x1 - x0), Math.round(y1 - y0), Math.round(z1)], sty: STY[d.stPl] || 'viktoriansky' };
};
const F = new THREE.Matrix4().set(.01, 0, 0, 0, 0, 0, .01, 0, 0, .01, 0, 0, 0, 0, 0, 1), FI = new THREE.Matrix4().set(100, 0, 0, 0, 0, 0, 100, 0, 0, 100, 0, 0, 0, 0, 0, 1);
const cuM = c => { const a = (c.yaw || 0) * Math.PI / 180, ca = Math.cos(a), sa = Math.sin(a), mx = c.m ? -1 : 1;     // template (cm, around the centre) -> UE world
  return new THREE.Matrix4().set(ca * mx, -sa, 0, c.x, sa * mx, ca, 0, c.y, 0, 0, 1, c.z || 0, 0, 0, 0, 1); };
const copyM = (c, t) => new THREE.Matrix4().multiplyMatrices(F, cuM(c)).multiply(new THREE.Matrix4().makeTranslation(-t.org[0], -t.org[1], -t.org[2])).multiply(FI);
const corners = (c, t, grow = 0) => { const a = (c.yaw || 0) * Math.PI / 180, ca = Math.cos(a), sa = Math.sin(a), hx = t.size[0] / 2 + grow, hy = t.size[1] / 2 + grow;
  return [[-hx, -hy], [hx, -hy], [hx, hy], [-hx, hy]].map(([x, y]) => [c.x + x * ca - y * sa, c.y + x * sa + y * ca]); };
const front = c => { const a = (c.yaw || 0) * Math.PI / 180, mx = c.m ? -1 : 1; return [-mx * Math.cos(a), -mx * Math.sin(a)]; };   // front = local -X of the template

// ---------------------------------------------------------------- 2D geometry (cm)
const cross = (a, b, p) => (b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]);
const area = P => { let s = 0; for (let i = 0; i < P.length; i++) { const a = P[i], b = P[(i + 1) % P.length]; s += a[0] * b[1] - b[0] * a[1]; } return s / 2; };
const ccw = P => area(P) < 0 ? P.slice().reverse() : P;
const half = (P, a, b) => {                                              // the part of convex P left of a -> b
  const O = []; for (let i = 0; i < P.length; i++) { const p = P[i], q = P[(i + 1) % P.length], cp = cross(a, b, p), cq = cross(a, b, q);
    if (cp >= 0) O.push(p); if ((cp >= 0) !== (cq >= 0)) { const t = cp / (cp - cq); O.push([p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]); } }
  return O;
};
const bb = P => { let x0 = 1e18, y0 = 1e18, x1 = -1e18, y1 = -1e18; for (const p of P) { x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); y0 = Math.min(y0, p[1]); y1 = Math.max(y1, p[1]); } return [x0, y0, x1, y1]; };
const over = (a, b) => a[0] < b[2] && b[0] < a[2] && a[1] < b[3] && b[1] < a[3];
const diff = (Ps, B) => {                                                // convex pieces Ps minus convex B (CCW) = convex pieces
  const bB = bb(B), O = [];
  for (const A0 of Ps) { if (!over(bb(A0), bB)) { O.push(A0); continue; } let cur = A0;
    for (let i = 0; i < B.length && cur.length >= 3; i++) { const a = B[i], b = B[(i + 1) % B.length], out = half(cur, b, a); if (out.length >= 3 && Math.abs(area(out)) > 4) O.push(out); cur = half(cur, a, b); } }
  return O;
};
const inside = (p, B) => { for (let i = 0; i < B.length; i++) if (cross(B[i], B[(i + 1) % B.length], p) < 0) return false; return true; };
const polyD = (p, P) => inside(p, P) ? 0 : Math.min(...P.map((v, k) => segD(p, v, P[(k + 1) % P.length])[0]));
const segD = (p, a, b) => { const dx = b[0] - a[0], dy = b[1] - a[1], l = dx * dx + dy * dy, t = l ? Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / l)) : 0; return [Math.hypot(p[0] - a[0] - dx * t, p[1] - a[1] - dy * t), [a[0] + dx * t, a[1] + dy * t]]; };

// a road: its axis (curved = Catmull-Rom), mitred normals, the band pieces (asphalt, sidewalks) with their uv frame
const axis = r => {
  let P = r.p.map(q => [q[0], q[1]]); const cl = P.length > 2 && Math.hypot(P[0][0] - P[P.length - 1][0], P[0][1] - P[P.length - 1][1]) < 5;
  if (r.c && P.length > 2) { const c = new THREE.CatmullRomCurve3((cl ? P.slice(0, -1) : P).map(q => new V(q[0], q[1], 0)), cl, 'centripetal'); P = c.getSpacedPoints(Math.max(8, Math.ceil(c.getLength() / 250))).map(v => [v.x, v.y]); }
  const Q = []; for (const p of P) if (!Q.length || Math.hypot(p[0] - Q[Q.length - 1][0], p[1] - Q[Q.length - 1][1]) > 1) Q.push(p);
  return { P: Q, cl };
};
const bands = r => {
  const { P, cl } = axis(r), n = P.length, D = [], N = [], L = [0]; if (n < 2) return null;
  for (let i = 0; i + 1 < n; i++) { const dx = P[i + 1][0] - P[i][0], dy = P[i + 1][1] - P[i][1], l = Math.hypot(dx, dy); D.push([dx / l, dy / l]); L.push(L[i] + l); }
  for (let i = 0; i < n; i++) { const a = D[i - 1] || (cl ? D[n - 2] : null), b = D[i] || (cl ? D[0] : null), na = a && [-a[1], a[0]], nb = b && [-b[1], b[0]];
    if (!na || !nb) { N.push(na || nb); continue; } let m = [na[0] + nb[0], na[1] + nb[1]]; const l = Math.hypot(m[0], m[1]) || 1; m = [m[0] / l, m[1] / l]; const k = 1 / Math.max(.4, m[0] * na[0] + m[1] * na[1]); N.push([m[0] * k, m[1] * k]); }
  const hw = r.w / 2, sw = r.s, band = (r1, r2) => { const O = []; for (let i = 0; i + 1 < n; i++) { const a = P[i], b = P[i + 1], na = N[i], nb = N[i + 1];
    O.push({ poly: ccw([[a[0] + na[0] * r1, a[1] + na[1] * r1], [b[0] + nb[0] * r1, b[1] + nb[1] * r1], [b[0] + nb[0] * r2, b[1] + nb[1] * r2], [a[0] + na[0] * r2, a[1] + na[1] * r2]]), a, d: D[i], l0: L[i] }); } return O; };
  return { P, D, N, L, cl, asph: band(-hw, hw), walk: sw > 0 ? [...band(hw, hw + sw), ...band(-hw - sw, -hw)] : [], full: band(-hw - sw, hw + sw) };
};

// ---------------------------------------------------------------- road model (three)
const G3 = () => ({ p: [], n: [], u: [] });
const putTri = (g, a, b, c, nrm, ua, ub, uc) => {                        // a, b, c three Vector3; turned so that the face looks along nrm
  const e = new V().subVectors(b, a).cross(new V().subVectors(c, a)); if (e.dot(nrm) < 0) { [b, c] = [c, b]; [ub, uc] = [uc, ub]; }
  for (const [p, u] of [[a, ua], [b, ub], [c, uc]]) { g.p.push(p.x, p.y, p.z); g.n.push(nrm.x, nrm.y, nrm.z); g.u.push(u[0], u[1]); }
};
const T3 = (p, h) => new V(p[0] / 100, h / 100, p[1] / 100), UP = new V(0, 1, 0);
const prism = (gTop, gSide, P, h, uvf, kt) => {                          // convex piece: top at h (cm) + sides down to the ground (= kerb / edge of the paving)
  const U = P.map(uvf); for (let i = 1; i + 1 < P.length; i++) putTri(gTop, T3(P[0], h), T3(P[i], h), T3(P[i + 1], h), UP, U[0], U[i], U[i + 1]);
  if (!gSide || h < 3) return;
  let s = 0; for (let i = 0; i < P.length; i++) { const a = P[i], b = P[(i + 1) % P.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (l < 1) continue;
    const nr = new V((b[1] - a[1]) / l, 0, -(b[0] - a[0]) / l); if (area(P) < 0) nr.negate();
    const A0 = T3(a, 0), A1 = T3(a, h), B0 = T3(b, 0), B1 = T3(b, h), u0 = s / kt, u1 = (s + l) / kt, v = h / kt; s += l;
    putTri(gSide, A0, B0, B1, nr, [u0, 0], [u1, 0], [u1, v]); putTri(gSide, A0, B1, A1, nr, [u0, 0], [u1, v], [u0, v]); }
};
const frameUV = (f, tile) => p => { const dx = p[0] - f.a[0], dy = p[1] - f.a[1]; return [(f.l0 + dx * f.d[0] + dy * f.d[1]) / tile, (-dx * f.d[1] + dy * f.d[0]) / tile]; };
const FURN = { lamp: ['SM_ZvLampaUlica_1', 'SM_ZvLampaUlica_2'], tree: [['SM_BgStrom_2', .48]], ram: 'SM_ZvStromRam_1' };
const h01 = (x, y) => { let h = (Math.imul(Math.round(x), 73856093) ^ Math.imul(Math.round(y), 19349663)) >>> 0; h = Math.imul(h ^ (h >>> 13), 0x5bd1e995) >>> 0; return ((h ^ (h >>> 15)) & 0xFFFF) / 65536; };

// everything along the roads: road surfaces, sidewalks with kerbs, paving under the buildings, lamps and trees (items for view.js)
const roads = () => {
  floorCp = ST.cp.filter(c => c.fl !== 0 && TPL[c.t]); floors = floorCp.map(c => ccw(corners(c, TPL[c.t], FLOOR)));
  const R = ST.rd.map(r => ({ r, b: bands(r) })).filter(x => x.b), items = [], groups = {}, gr = (k, t, sty) => groups[k] || (groups[k] = { g: G3(), t, sty });
  R.forEach(({ r, b }, j) => {
    const sty = STY[r.ys] || null, kt = 100;
    for (const f of b.asph) { let Ps = [f.poly]; for (let i = 0; i < j; i++) for (const o of R[i].b.asph) Ps = diff(Ps, o.poly);
      const g = gr('a' + (sty || ''), 'T_Cesta', sty).g; for (const P of Ps) prism(g, null, P, ROAD_H, frameUV(f, sty ? 400 : 300), kt); }
    for (const f of b.walk) { let Ps = [f.poly]; R.forEach((o, i) => { if (i !== j) for (const q of o.b.asph) Ps = diff(Ps, q.poly); if (i < j) for (const q of o.b.walk) Ps = diff(Ps, q.poly); });
      const gt = gr('w' + (sty || ''), WT(sty)[0], sty).g, gs = gr('k' + (sty || ''), WT(sty)[1], sty).g;
      for (const P of Ps) prism(gt, gs, P, WALK_H, frameUV(f, sty ? 240 : 200), kt); }
    if (!sty && r.w >= 600) for (const f of b.asph) {                   // Modern: dashed centre line (3 m dash, 9 m step), not across other roads
      const e = b.P[b.P.indexOf(f.a) + 1]; if (!e) continue; const L = Math.hypot(e[0] - f.a[0], e[1] - f.a[1]);
      for (let s = (900 - f.l0 % 900) % 900; s + 300 <= L; s += 900) { const p = [f.a[0] + f.d[0] * s, f.a[1] + f.d[1] * s], q = [f.a[0] + f.d[0] * (s + 300), f.a[1] + f.d[1] * (s + 300)], m = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2];
        if (R.some((o, i) => i !== j && o.b.asph.some(x => inside(m, x.poly)))) continue; const n = [-f.d[1] * 8, f.d[0] * 8];
        prism(gr('line', 'paint').g, null, [[p[0] - n[0], p[1] - n[1]], [q[0] - n[0], q[1] - n[1]], [q[0] + n[0], q[1] + n[1]], [p[0] + n[0], p[1] + n[1]]], ROAD_H + .5, () => [0, 0], kt); } }
    // lamps (60 cm from the kerb every 25 m, the other side shifted by 12.5 m) and trees (middle of the sidewalk, between the lamps); not near other roads or in buildings
    const fu = FURN, wide = r.s >= 150;
    if (!wide || (!fu.lamp && !fu.tree)) return;
    const L = b.L[b.L.length - 1], at = s => { let i = 0; while (i + 2 < b.L.length && b.L[i + 1] < s) i++; const t = (s - b.L[i]) / Math.max(1, b.L[i + 1] - b.L[i]), a = b.P[i], c = b.P[i + 1]; return { p: [a[0] + (c[0] - a[0]) * t, a[1] + (c[1] - a[1]) * t], d: b.D[i] }; };
    const blocked = q => floors.some(P => inside(q, P)) || R.some((o, i) => i !== j && (o.b.full.some(x => inside(q, x.poly)) || o.b.asph.some(x => polyD(q, x.poly) < 900)));
    for (const side of [1, -1]) for (let s = side > 0 ? 600 : 1850; s < L - 300; s += 1250) {
      const { p, d } = at(s), n = [-d[1] * side, d[0] * side], lamp = Math.round((s - (side > 0 ? 600 : 1850)) / 1250) % 2 === 0;
      const off = lamp ? r.w / 2 + 60 : r.w / 2 + Math.min(r.s / 2, 250), q = [p[0] + n[0] * off, p[1] + n[1] * off];
      if (blocked(q)) continue; const yaw = Math.atan2(-n[1], -n[0]) * 180 / Math.PI;
      if (lamp && r.lm !== 0) { items.push([fu.lamp[h01(q[0], q[1]) * fu.lamp.length | 0], [q[0], q[1], WALK_H], yaw, {}]); }
      if (!lamp && r.tr !== 0 && fu.tree) { const k = fu.tree[h01(q[1], q[0]) * fu.tree.length | 0], sc = k[1] * (r.s < 300 ? .75 : 1) * (.85 + .3 * h01(q[0] + 7, q[1])); items.push([k[0], [q[0], q[1], WALK_H], h01(q[0], q[1] + 3) * 360, { sc }]); if (fu.ram) items.push([fu.ram, [q[0], q[1], WALK_H], yaw, {}]); }
    }
  });
  // paving under each building (copies with fl != 0): its footprint + 2 m, cut by the roads
  for (const [i, P] of floors.entries()) { const c = floorCp[i], t = TPL[c.t]; let Ps = [P]; for (const { b } of R) for (const q of b.full) Ps = diff(Ps, q.poly); for (let k = 0; k < i; k++) Ps = diff(Ps, floors[k]);
    const sty = t.sty, a = (c.yaw || 0) * Math.PI / 180, f = { a: [c.x, c.y], d: [Math.cos(a), Math.sin(a)], l0: 0 };
    const gt = gr('w' + sty, WT(sty)[0], sty).g, gs = gr('k' + sty, WT(sty)[1], sty).g; for (const Q of Ps) prism(gt, gs, Q, WALK_H, frameUV(f, sty ? 240 : 200), 100); }
  return { groups, items };
};
let floors = [], floorCp = [];

// ---------------------------------------------------------------- auto road (user 18. 12. 2026: "a road in front of the buildings")
// copies that face the same way and stand in a row share one road in front of them; two rows facing each other share one road in the middle
const autoRoads = () => {
  ST.rd = ST.rd.filter(r => !r.auto); if (!ST.auto) return;
  const C = ST.cp.map(c => { const t = TPL[c.t]; if (!t || c.g) return null; const f = front(c), tg = [-f[1], f[0]], d = c.x * f[0] + c.y * f[1] + t.size[0] / 2, u = c.x * tg[0] + c.y * tg[1];
    return { c, f, tg, d, u0: u - t.size[1] / 2, u1: u + t.size[1] / 2 }; }).filter(Boolean);
  const par = C.map((_, i) => i), root = i => par[i] === i ? i : (par[i] = root(par[i]));
  for (let i = 0; i < C.length; i++) for (let k = i + 1; k < C.length; k++) { const a = C[i], b = C[k];
    if (a.f[0] * b.f[0] + a.f[1] * b.f[1] < .94) continue;              // same way, fronts within 6 m, gap along the row under 30 m
    if (Math.abs(b.d - a.d) < 600 && Math.max(a.u0, b.u0) - Math.min(a.u1, b.u1) < 3000) par[root(k)] = root(i); }
  const rows = {}; C.forEach((x, i) => (rows[root(i)] = rows[root(i)] || []).push(x));
  const W = ST.def[0], SW = ST.def[1], R = Object.values(rows).map(L => { const f = L[0].f, tg = [-f[1], f[0]]; let d = -1e18, u0 = 1e18, u1 = -1e18;
    for (const x of L) { d = Math.max(d, x.d); u0 = Math.min(u0, x.u0); u1 = Math.max(u1, x.u1); }
    return { f, tg, d, u0, u1, done: false }; });
  const mk = (f, tg, D, u0, u1, w, s) => { const e = Math.max(600, w / 2 + s); ST.rd.push({ n: 'auto' + ST.n++, l: 'Auto road', p: [[f[0] * D + tg[0] * (u0 - e), f[1] * D + tg[1] * (u0 - e), 0], [f[0] * D + tg[0] * (u1 + e), f[1] * D + tg[1] * (u1 + e), 0]].map(q => q.map(Math.round)),
    w, s, c: 0, lm: ST.def[3], tr: ST.def[4], li: ST.def[5], lk: ST.def[6], ys: ST.def[7] || 0, auto: 1 }); };
  for (const a of R) { if (a.done) continue; a.done = true;
    const b = R.find(o => !o.done && a.f[0] * o.f[0] + a.f[1] * o.f[1] < -.94 && (() => { const g = -o.d - a.d, ou0 = -o.u1, ou1 = -o.u0; return g > 600 && g < W + 2 * SW + 2 * SETBACK + 3000 && Math.min(a.u1, ou1) > Math.max(a.u0, ou0); })());
    if (b) { b.done = true; const g = -b.d - a.d, need = W + 2 * SW + 2 * SETBACK; let w = W, s = SW; if (g < need) { s = Math.max(0, Math.min(SW, (g - 2 * SETBACK - W) / 2)); w = Math.max(300, Math.min(W, g - 2 * SETBACK - 2 * s)); }
      mk(a.f, a.tg, (a.d + -b.d) / 2, Math.min(a.u0, -b.u1), Math.max(a.u1, -b.u0), w, s); }
    else mk(a.f, a.tg, a.d + SETBACK + SW + W / 2, a.u0, a.u1, W, SW);
  }
};
// ---------------------------------------------------------------- "Fill with my buildings": whole quarters laid out by themselves
// Blocks of two rows of buildings back to back, fronts to the roads; roads along the rows and across them. Every column of blocks takes buildings of a similar
// depth. The quarters stand beside what the visitor built by hand (x0 = right edge of it). Copies and roads get g: 1, so the next fill / Clear removes only them.
const fillCity = (ids, N, seed, colours) => {
  let s = seed >>> 0 || 1; const rnd = () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const T = ids.map(id => TPL[id]).filter(Boolean); if (!T.length) return null; const W = ST.def[0], SW = Math.max(200, ST.def[1]), HR = W / 2 + SW, F0 = HR + SETBACK, GAP = 250, YARD = 900, own = ST.cp.filter(c => !c.g && TPL[c.t]);
  let ox = 0, oy = 0; if (own.length || ST.rd.some(r => !r.g)) { let x1 = -1e18, y0 = 1e18, y1 = -1e18; const add = (x, y) => { x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }; for (const c of own) corners(c, TPL[c.t], FLOOR).forEach(p => add(...p)); for (const r of ST.rd) if (!r.g) r.p.forEach(p => add(p[0] + r.w / 2 + r.s, p[1])); ox = Math.ceil(x1 / 100) * 100 + HR + 1500; oy = (y0 + y1) / 2; }
  // columns are added until the city is about as long as wide and has N buildings
  const area1 = T.reduce((a, t) => a + (t.size[1] + GAP) * (t.size[0] + YARD / 2 + F0), 0) / T.length, side = Math.sqrt(area1 * N), BL = Math.max(9000, Math.max(...T.map(t => t.size[1])) + 800), rows = Math.max(1, Math.round(side / (BL + 2 * HR + 2 * FLOOR))), step = BL + 2 * HR + 2 * FLOOR, yA = oy - rows * step / 2, cp = [], cols = [ox];
  let x = ox, last = null; const pick = L => { const R = L.length > 1 ? L.filter(t => t !== last) : L; return last = R[Math.floor(rnd() * R.length)]; };
  for (let c = 0; c < 200 && cp.length + (c ? cp.length / c / 2 : 0) < N; c++) {   // whole columns only, so N is approximate
    const a = T[c < T.length ? c : Math.floor(rnd() * T.length)], L = T.filter(t => t.size[0] <= a.size[0] * 1.3 && t.size[0] >= a.size[0] * .6), D = Math.max(...L.map(t => t.size[0])), xn = x + 2 * F0 + 2 * D + YARD;
    for (let r = 0; r < rows; r++) for (const back of [0, 1]) {
      const R = []; let u = 0; for (let k = 0; k < 60; k++) { const t = pick(L); if (u + t.size[1] > BL) { const f = L.filter(q => u + q.size[1] <= BL); if (!f.length) break; const q = f[Math.floor(rnd() * f.length)]; R.push(q); u += q.size[1] + GAP; } else { R.push(t); u += t.size[1] + GAP; } }
      const ex = (BL - u + GAP) / (R.length + 1); let y = yA + r * step + HR + FLOOR + ex; for (const t of R) { cp.push({ t: t.id, x: Math.round(back ? xn - F0 - t.size[0] / 2 : x + F0 + t.size[0] / 2), y: Math.round(y + t.size[1] / 2), z: 0, yaw: back ? 180 : 0, m: 0, g: 1, col: colours ? 1 + Math.floor(rnd() * 10) : 0 }); y += t.size[1] + GAP + ex; } }
    x = xn; cols.push(x);
  }
  const E = HR + 300, base = { w: W, s: SW, c: 0, lm: 1, tr: 1, li: ST.def[5], lk: ST.def[6], ys: 21, g: 1 }, rd = [...cols.map(X => ({ p: [[X, Math.round(yA - E), 0], [X, Math.round(yA + rows * step + E), 0]] })), ...Array.from({ length: rows + 1 }, (_, r) => ({ p: [[ox - E, Math.round(yA + r * step), 0], [x + E, Math.round(yA + r * step), 0]] }))].map(r => Object.assign({}, base, r));
  return { cp, rd };
};
return { fillCity, docOf, partsOf, tplOf, F, FI, cuM, copyM, corners, front, bands, inside, segD, roads, autoRoads };
};
