// street.js - the Streets tab of the plugin panel on the web: what BuildGenStreet.cpp does in UE (docs/web.md "Ulice na webe").
// Copies of buildings (template = the building from the WebAssembly core without its /Ulica/ parts), roads with sidewalks and kerbs in a street
// style, lamps and trees along them, paving under each building, and "Auto road" (a road in front of the buildings, new 18. 12. 2026).
// State in the panel's format (window.__bg.streetState, like UE). Coordinates: UE cm (X, Y, Z up); three (m): x = X, y = Z, z = Y.
(() => {
const A = BgApp, S = BgView, V = THREE.Vector3, $ = i => document.getElementById(i);
let KEY = World.key(World.cur().id);   // the city that is open here (world.js): the first one keeps the old name in the storage
const pan = () => { try { return $('p').contentWindow.__bg; } catch (e) { return null; } }, b64 = o => btoa(unescape(encodeURIComponent(JSON.stringify(o))));
// anime version: only Victorian
const STY = { 21: 'viktoriansky' }, NAMES = { 21: 'Victorian' };
const ST = {}, load = () => { for (const k in ST) delete ST[k]; Object.assign(ST, { cp: [], rd: [], def: [800, 300, 0, 1, 1, 40, 0xFFE8CE, 21], auto: 1, n: 1 }); try { const s = JSON.parse(localStorage.getItem(KEY)); if (s && s.cp) Object.assign(ST, s); } catch (e) {} }; load();   // always the same object: street_geo.js holds it
let sel = new Set(), draw = 0, drawing = '', placing = null, undo = [], redo = [], fresh = !localStorage.getItem(KEY);
const TPL = {}, RES = {}, PEND = {};   // RES / PEND: answers of the core (Web Worker, bg.js) per building and doc version
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(ST)); } catch (e) {} };
const keep = () => JSON.stringify({ cp: ST.cp, rd: ST.rd, tr: ST.tr || '', wt: ST.wt || [], fo: ST.fo || '' });   // tr = painted ground (terrain.js), wt = planted trees [x, y, size], fo = the painted wood: density 1..10 of squares (forest.js)
const snap = () => { undo.push(keep()); if (undo.length > 60) undo.shift(); redo = []; };

// ---------------------------------------------------------------- templates: a building once, its copies are matrices
// The core runs in the worker: tpl() returns null until its answer is in (then a rebuild that is not already running takes it); tplA() waits for it.
const core = (id, d, v) => {
  const r = RES[id]; if (r && r.v === v) return r;
  if (!PEND[id] || PEND[id].v !== v) { const p = Bg.convert(d).catch(e => { A.err.push('street convert ' + e.message); return null; })
      .then(o => { if (!PEND[id] || PEND[id].p !== p) return; RES[id] = { v, o }; delete PEND[id]; if (!busy) rebuild(); }); PEND[id] = { v, p }; }   // a stale answer (doc changed meanwhile) is dropped
  return null;
};
const tplA = async id => { for (;;) { const t = tpl(id); if (t || !PEND[id]) return t; await PEND[id].p; } };
const tpl = id => {
  const d = docOf(A.D, id); if (!d || !(d.pieces || []).length) return null;
  const v = (A.ver || {})[id.split('#')[0]] || 0; let t = TPL[id]; if (t && t.v === v) return t;
  const r = core(id, d, v); if (!r) return null; const q = tplOf(id, v, r.o, d); if (q) TPL[id] = q; return q;
};
const { F, cuM, corners, front, bands, inside, segD, roads, ways, autoRoads, tplOf, fillCity, docOf, partsOf } = BgStreetGeo(THREE, ST, TPL);

// ---------------------------------------------------------------- state for the panel (= UBuildGenStreetLib::State)
const state = () => {
  const cnt = {}; for (const c of ST.cp) cnt[c.t] = (cnt[c.t] || 0) + 1;
  // test: 1 = the opened building always stands in the 3D view outside the Streets tab; without it the panel acts as in a city map and a click in the building list does not reach the view (liveOpen)
  return { map: 'Web', test: 1, ms: 0, bk: [], lcfg: [200, 1024, 0], ysl: Object.keys(STY).map(k => [+k, NAMES[k]]), def: ST.def[8] ? [ST.def[10] || 450, 0, ...ST.def.slice(2)] : ST.def, dirt: ST.def[8] ? 1 : 0, draw, drawing, auto: ST.auto,
    placing: placing ? placing.name : '', place_id: placing ? placing.id : '', place_at: placing ? [...placing.at, placing.yaw] : null,
    tpl: Object.values(TPL).map(t => ({ id: t.id, size: t.size, org: t.org })),
    bld: Object.entries(A.D || {}).map(([id, d]) => ({ id, name: d.name || id, pieces: (d.pieces || []).length, tpl: !!TPL[id], stale: false, size: TPL[id] ? TPL[id].size : null, copies: cnt[id] || 0, updated: d.updated || '', saved: d.updated || '', org: TPL[id] ? TPL[id].org : null, th: A.thumbs && A.thumbs[id] ? 1 : 0 })),
    cp: ST.cp.map(c => Object.assign({}, c, { sel: sel.has(c.n) })), rd: ST.rd.map(r => Object.assign({}, r, { sel: sel.has(r.n), a: r.p[0] || [0, 0, 0] })) };
};
const push = () => { const p = pan(); if (p && p.streetState) try { p.streetState(b64(state())); } catch (e) {} };
let busy = false, again = false, tPush = 0;
const changed = (geo = true) => { save(); if (geo) rebuild(); else { ov(); } clearTimeout(tPush); tPush = setTimeout(push, 0); };
// the picture of the street is drawn by the big city page (city.html, WebGPU, distance versions of the houses) under this transparent canvas; here stay the outlines and the mouse
let CW = null, CP = null;
const city = () => CP || (CP = new Promise((res, rej) => { const f = document.createElement('iframe'); f.id = 'city'; f.title = 'City'; f.src = 'city.html?embed=1'; $('view').prepend(f); let n = 0; const w = () => { const c = f.contentWindow && f.contentWindow.City; if (c && c.ready) { CW = c; res(c); } else if (c && c.err.length || ++n > 600) { CP = null; f.remove(); rej(Error('city: ' + (c && c.err[0] || 'no answer'))); } else setTimeout(w, 50); }; w(); }));
S.follow = () => { if (CW && S.over) CW.follow(S.cam.position.toArray(), A.C.target.toArray(), S.cam.fov, S.ink); };
const rebuild = async () => {
  if (A.mode !== 'street') return; if (busy) { again = true; return; } busy = true;
  try { const c = await city(); do { again = false; const t0 = performance.now(), at = KEY;
    for (const id of new Set(ST.cp.map(c => c.t))) await tplA(id);   // new templates: the core works in the worker, the page keeps drawing
    if (ST.auto) { autoRoads(); save(); }
    const n = await c.setStreet(TPL, ST.cp, roads(), ST.tr, ST.wt, ST.bs, { roads, ways }, ST.fo, [ST, TPL]); if (KEY !== at) { again = true; continue; } if (c.base && JSON.stringify(c.base) !== JSON.stringify(ST.bs)) { ST.bs = c.base; save(); } if (again) continue;
    if (A.mode === 'street') { S.over = 1; $('city').style.display = ''; }
    A.ms = performance.now() - t0; if (!homed && (ST.cp.length || ST.rd.length)) { homed = true; home(); } ov(); S.dirty = true;
    $('msg').textContent = `${ST.cp.length} ${ST.cp.length === 1 ? 'building' : 'buildings'}, ${ST.rd.length} ${ST.rd.length === 1 ? 'road' : 'roads'} · ${n} houses, ${Math.round(A.ms)} ms` + (c.steep > .005 ? ` · steepest road ${Math.round(c.steep * 100)} %${c.steep > .3 ? ' – draw it longer or with bends' : ''}` : '');
  } while (again); } catch (e) { A.err.push('street ' + e.stack); $('msg').textContent = 'The street could not be drawn'; }
  busy = false; push();
};
let homed = false;
const home = all => { const b = new THREE.Box3(), tw = Terrain.town(ST.cp.map(c => [c.x / 100, c.y / 100])); for (const [i, c] of ST.cp.entries()) { if (!tw.has(i)) continue; const t = TPL[c.t]; if (t) for (const q of corners(c, t)) b.expandByPoint(new V(q[0] / 100, t.size[2] / 100, q[1] / 100)), b.expandByPoint(new V(q[0] / 100, 0, q[1] / 100)); }
  if (all || b.isEmpty()) for (const r of ST.rd) for (const q of r.p) b.expandByPoint(new V(q[0] / 100, 0, q[1] / 100)); if (b.isEmpty()) return;
  const c = b.getCenter(new V()), r = Math.min(240, Math.max(25, b.getSize(new V()).length() * .62)); A.C.target.copy(c).setY(Math.min(c.y, 6));
  let fx = 0, fz = 0; for (const q of ST.cp) { const f = front(q); fx += f[0]; fz += f[1]; } const l = Math.hypot(fx, fz) || 1; fx /= l; fz /= l; if (!ST.cp.length) { fx = -1; fz = 0; }   // from the front of the buildings, a bit from the side
  S.cam.position.copy(A.C.target).add(new V(fx - fz * .55, .6, fz + fx * .55).normalize().multiplyScalar(r)); A.C.update(); S.dirty = true; };

// ---------------------------------------------------------------- the 3D view in Streets: select, drag, place, draw roads, keys
const ray = e => { const r = $('c').getBoundingClientRect(), rc = new THREE.Raycaster(); rc.setFromCamera({ x: (e.clientX - r.left) / r.width * 2 - 1, y: -(e.clientY - r.top) / r.height * 2 + 1 }, S.cam); return rc.ray; };
const lf = (x, y) => CW && CW.lift ? CW.lift(x / 100, y / 100) : 0;   // height of the houses and roads at a place
const top = (x, y) => Math.max(lf(x, y), CW && CW.hgt ? Math.max(0, CW.hgt(x / 100, y / 100)) : 0);
// the height a building stands at: on a hill its own one (terrain.js plan); one that is only held over the ground gets about the height it will have there
const seat = (c, t, held) => { if (!ST.tr || !CW) return 0; const h = held || !CW.level ? null : CW.level(ST.cp.indexOf(c)); if (h != null) return h; if (!held) return lf(c.x, c.y); let lo = 1e9, hi = -1e9; for (const p of [[c.x, c.y], ...corners(c, t)]) { const v = top(p[0], p[1]); lo = Math.min(lo, v); hi = Math.max(hi, v); } return hi - lo < .3 ? hi : lo + (hi - lo) * .6; };
// a place for a house or a road has to be on the land or up to 60 m from it (a click on the sea at a low angle ends kilometres away); the brush may go 250 m out to make new islands
const okAt = p => { const I = CW && CW.isl; if (!I) return true; const x = p[0] / 100, z = p[1] / 100, o = I.o; if (TE.on) return Math.abs(x - o.cx) < o.a + o.m + 250 && Math.abs(z - o.cz) < o.b + o.m + 250; return [.5, -20, -40, -60].some(e => I.inside(x, z, e)); };
const ground = e => { const p = ground0(e); return p && okAt(p) ? p : null; }, FAR = 'Click on the land or close to the shore';
const ground0 = e => { const R = ray(e); if (ST.tr && CW && CW.hgt) { const o = R.origin, d = R.direction, end = d.y < -1e-4 ? (o.y + 24) / -d.y : 500; let t0 = d.y < 0 && o.y > 45 ? (o.y - 45) / -d.y : 0; for (let t = t0, st = 1; t < Math.min(end, 3000); t += st) { const x = o.x + d.x * t, y = o.y + d.y * t, z = o.z + d.z * t; let h = CW.hgt(x, z); if (h < -23.9) h = 0; if (y <= h) return [x * 100, z * 100]; st = Math.max(.4, t / 400); } }
  if (R.direction.y > -1e-4) return null; const t = -R.origin.y / R.direction.y; const p = R.at(t, new V()); return [p.x * 100, p.z * 100]; };
const pick = e => {
  const R = ray(e); let best = null, bt = 1e18;
  for (const c of ST.cp) { const t = TPL[c.t]; if (!t) continue; const h0 = seat(c, t), M = new THREE.Matrix4().multiplyMatrices(F, cuM(Object.assign({}, c, { z: h0 * 100 }))), I = M.clone().invert(), r = R.clone().applyMatrix4(I);
    const h = r.intersectBox(new THREE.Box3(new V(-t.size[0] / 2, -t.size[1] / 2, h0 ? -100 : 0), new V(t.size[0] / 2, t.size[1] / 2, Math.max(300, t.size[2]))), new V()); if (!h) continue;
    const d = h.applyMatrix4(M).distanceTo(R.origin); if (d < bt) { bt = d; best = c.n; } }
  const g = ground(e); if (g) { const d = Math.hypot(g[0] / 100 - R.origin.x, g[1] / 100 - R.origin.z, R.origin.y - (ST.tr ? top(g[0], g[1]) : 0)); if (d < bt) for (const r of ST.rd) { const b = bands(r); if (b && b.full.some(x => inside(g, x.poly))) { best = r.n; break; } } }
  return best;
};
const byN = n => ST.cp.find(c => c.n === n) || ST.rd.find(r => r.n === n);
const ovMat = c => new THREE.LineBasicMaterial({ color: c, depthTest: false, transparent: true, opacity: .95, toneMapped: false });
const OM = { sel: ovMat(0xff8a1a), hov: ovMat(0xffffff), gh: ovMat(0x3f99ff), dr: ovMat(0xffd23f) };
let hover = null, drag = null, tip = null;
const ov = () => {                                                       // outlines: selected (orange), under the mouse (white), placing (blue), road being drawn (yellow)
  const g = new THREE.Group(); g.userData.noAO = 1;
  const box = (c, t, m, off, held = !!off) => { const c1 = off ? Object.assign({}, c, { x: c.x + off[0], y: c.y + off[1] }) : c, P = corners(c1, t), h0 = seat(c1, t, held), h = h0 + Math.max(3, t.size[2]) / 100, L = [];
    for (let i = 0; i < 4; i++) { const a = P[i], b = P[(i + 1) % 4]; for (const y of [h0 + .05, h]) L.push(a[0] / 100, y, a[1] / 100, b[0] / 100, y, b[1] / 100); const g0 = ST.tr ? Math.min(h0, top(a[0], a[1])) : 0; L.push(a[0] / 100, g0 + .05, a[1] / 100, a[0] / 100, h, a[1] / 100); }   // on a hill the corners go down to the ground: the base of stone
    const G = new THREE.BufferGeometry(); G.setAttribute('position', new THREE.Float32BufferAttribute(L, 3)); const l = new THREE.LineSegments(G, m); l.renderOrder = 10; l.userData.noAO = 1; g.add(l); };
  const line = (P, m, y = .3, f = lf) => { if (ST.tr) P = P.flatMap((q, i) => { const p = P[i - 1]; if (!p) return [q]; const n = Math.ceil(Math.hypot(q[0] - p[0], q[1] - p[1]) / 200) || 1; return Array.from({ length: n }, (_, k) => [p[0] + (q[0] - p[0]) * (k + 1) / n, p[1] + (q[1] - p[1]) * (k + 1) / n]); });   // follows the hills
    const G = new THREE.BufferGeometry().setFromPoints(P.map(q => new V(q[0] / 100, y + f(q[0], q[1]), q[1] / 100))); const l = new THREE.Line(G, m); l.renderOrder = 10; l.userData.noAO = 1; g.add(l); };
  const road = (r, m, off) => { const b = bands(off ? Object.assign({}, r, { p: r.p.map(q => [q[0] + off[0], q[1] + off[1], 0]) }) : r); if (!b) { if (r.p[0]) line([r.p[0], [r.p[0][0] + 1, r.p[0][1]]], m); return; }
    const n = b.P.length, hw = r.w / 2 + r.s; line(b.P.map((p, i) => [p[0] + b.N[i][0] * hw, p[1] + b.N[i][1] * hw]), m); line(b.P.map((p, i) => [p[0] - b.N[i][0] * hw, p[1] - b.N[i][1] * hw]), m); };
  for (const c of ST.cp) { const t = TPL[c.t]; if (!t) continue; const s = sel.has(c.n); if (s || hover === c.n) box(c, t, s ? OM.sel : OM.hov, s && drag && drag.d ? drag.d : null); }
  for (const r of ST.rd) { const s = sel.has(r.n); if (s || hover === r.n) road(r, s ? OM.sel : OM.hov, s && drag && drag.d ? drag.d : null); }
  if (placing && placing.vis) { const t = TPL[placing.id]; if (t) { box({ x: placing.at[0], y: placing.at[1], z: 0, yaw: placing.yaw }, t, OM.gh, null, true); const f = front({ yaw: placing.yaw }); line([[placing.at[0], placing.at[1]], [placing.at[0] + f[0] * (t.size[0] / 2 + 400), placing.at[1] + f[1] * (t.size[0] / 2 + 400)]], OM.gh, .3, top); } }
  if (draw) { const r = ST.rd.find(q => q.n === drawing); const P = r ? r.p.slice() : []; if (tip) P.push(tip.p); if (P.length) line(P, OM.dr, .4, top);
    if (tip && tip.snap) { const m = new THREE.Mesh(new THREE.SphereGeometry(.6, 12, 8), new THREE.MeshBasicMaterial({ color: 0xffd23f, depthTest: false, toneMapped: false })); m.position.set(tip.p[0] / 100, .4 + top(tip.p[0], tip.p[1]), tip.p[1] / 100); m.renderOrder = 11; m.userData.noAO = 1; g.add(m); } }
  if (TE.on) { const W = CW && CW.hgt ? (x, z) => Math.max(0, CW.hgt(x, z)) : () => 0, up = TE.tool === 'add' ? TE.h : 0;
    if (TE.cells.size) { const p = [], s = Terrain.S; for (const k of TE.cells) { const [i, j] = Terrain.un(k), x = i * s, z = j * s, y = (TE.tool === 'add' ? up : W(x + 2, z + 2)) + .3; p.push(x, y, z, x, y, z + s, x + s, y, z, x + s, y, z, x, y, z + s, x + s, y, z + s); } const G = new THREE.BufferGeometry(); G.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); const m = new THREE.Mesh(G, TE.tool === 'add' ? TM.add : TE.tool === 'tree' ? TM.wood : TM.cut); m.renderOrder = 9; m.userData.noAO = 1; g.add(m); }
    if (TE.fresh.length) line2(g, TE.fresh.flatMap(t => { const x = t[0] / 100, z = t[1] / 100, y = W(x, z), h = t[2] * 12.8; return [x, y, z, x, y + h, z, x - h * .3, y + h * .6, z, x + h * .3, y + h * .6, z, x, y + h * .6, z - h * .3, x, y + h * .6, z + h * .3]; }), OM.hov);
    if (TE.at) { const [x, z] = TE.at, L = [], n = 48, at = (i, y) => [x + Math.cos(i / n * 6.2832) * TE.r, y, z + Math.sin(i / n * 6.2832) * TE.r]; for (let i = 0; i < n; i++) { const a = at(i, 0), b = at(i + 1, 0); L.push(a[0], W(a[0], a[2]) + .4, a[2], b[0], W(b[0], b[2]) + .4, b[2]); if (up) { L.push(...at(i, up + .3), ...at(i + 1, up + .3)); if (i % 12 === 0) L.push(...at(i, .3), ...at(i, up + .3)); } } line2(g, L, TE.tool === 'cut' || TE.tool === 'chop' ? TM.red : OM.dr); } }
  S.extra('ov', g);
};
// snapping a road point: a point of another road (4 m), the axis of another road (anywhere on it, sidewalks too; near its end the end itself), the own first point (loop), else a 1 m grid
const snapPt = g => {
  let best = null, bd = 400;
  for (const r of ST.rd) { if (r.n === drawing) { if (r.p.length > 2) { const d = Math.hypot(g[0] - r.p[0][0], g[1] - r.p[0][1]); if (d < bd) { bd = d; best = { p: r.p[0].slice(0, 2), snap: 'loop' }; } } continue; }
    for (const q of r.p) { const d = Math.hypot(g[0] - q[0], g[1] - q[1]); if (d < bd) { bd = d; best = { p: [q[0], q[1]], snap: r.n }; } } }
  if (!best) { let k = 1; for (const r of ST.rd) { if (r.n === drawing) continue; const b = bands(r); if (!b) continue; const w = r.w / 2 + r.s, m = Math.max(400, w), E = b.cl ? [] : [b.P[0], b.P[b.P.length - 1]];
    for (let i = 0; i + 1 < b.P.length; i++) { const [d, q] = segD(g, b.P[i], b.P[i + 1]); if (d / m < k) { k = d / m; const e = E.find(p => Math.hypot(p[0] - q[0], p[1] - q[1]) < w); best = { p: (e || q).map(Math.round), snap: r.n }; } } } }
  return best || { p: [Math.round(g[0] / 100) * 100, Math.round(g[1] / 100) * 100], snap: '' };
};
const drawClick = (g, dbl) => {
  const s = snapPt(g); let r = ST.rd.find(q => q.n === drawing);
  if (!r) { snap(); const d = ST.def; r = { n: 'road' + ST.n++, l: 'Road ' + (ST.rd.filter(q => !q.auto).length + 1), p: [], w: d[8] ? d[10] || 450 : d[0], s: d[8] ? 0 : d[1], c: d[2], lm: d[3], tr: d[4], li: d[5], lk: d[6], ys: d[7] || 0, ...(d[8] ? { dt: 1 } : {}) }; ST.rd.push(r); drawing = r.n; sel = new Set([r.n]); }
  const last = r.p[r.p.length - 1];
  if (last && Math.hypot(s.p[0] - last[0], s.p[1] - last[1]) < 50) { endRoad(); return; }
  r.p.push([s.p[0], s.p[1], 0]);
  if (dbl || s.snap === 'loop' || (s.snap && r.p.length > 1)) endRoad(); else changed(r.p.length > 1);
};
const endRoad = () => { const r = ST.rd.find(q => q.n === drawing); drawing = ''; if (r && r.p.length < 2) ST.rd = ST.rd.filter(q => q !== r); tip = null; changed(true); };
const place = (keep) => { if (!placing) return; snap(); const t = TPL[placing.id], d = A.D[placing.id], k = ST.cp.filter(c => c.t === placing.id).length + 1;
  if (!ST.cp.length && !ST.rd.length && t) ST.def[7] = +Object.keys(STY).find(x => STY[x] === t.sty) || 0;     // the first building gives the street its style
  const c = { n: 'cp' + ST.n++, l: (d && d.name || 'Building') + ' ' + k, t: placing.id, x: placing.at[0], y: placing.at[1], z: 0, yaw: placing.yaw, m: 0 }; ST.cp.push(c); sel = new Set([c.n]);
  if (!keep) placing = null; changed(true); };
const moveSel = (dx, dy, copy) => {
  snap(); if (copy) { const add = []; for (const c of ST.cp) if (sel.has(c.n)) add.push(Object.assign({}, c, { n: 'cp' + ST.n++, l: c.l.replace(/ \d+$/, '') + ' ' + (ST.cp.filter(q => q.t === c.t).length + add.length + 1), x: c.x + dx, y: c.y + dy }));
    ST.cp.push(...add); sel = new Set(add.map(c => c.n)); changed(true); return; }
  for (const c of ST.cp) if (sel.has(c.n)) { c.x += dx; c.y += dy; }
  for (const r of ST.rd) if (sel.has(r.n)) { r.p = r.p.map(q => [q[0] + dx, q[1] + dy, q[2] || 0]); r.auto = 0; }
  changed(true);
};
const rotSel = deg => { snap(); for (const c of ST.cp) if (sel.has(c.n)) c.yaw = ((((c.yaw || 0) + deg) % 360) + 540) % 360 - 180;
  for (const r of ST.rd) if (sel.has(r.n)) { const P = r.p, cx = P.reduce((a, q) => a + q[0], 0) / P.length, cy = P.reduce((a, q) => a + q[1], 0) / P.length, a = deg * Math.PI / 180, ca = Math.cos(a), sa = Math.sin(a);
    r.p = P.map(q => [Math.round(cx + (q[0] - cx) * ca - (q[1] - cy) * sa), Math.round(cy + (q[0] - cx) * sa + (q[1] - cy) * ca), 0]); r.auto = 0; }
  changed(true); };
const delSel = () => { if (!sel.size) return; snap(); ST.cp = ST.cp.filter(c => !sel.has(c.n)); ST.rd = ST.rd.filter(r => !sel.has(r.n)); sel = new Set(); changed(true); };
const camDir = k => { const f = new V(); S.cam.getWorldDirection(f); f.y = 0; f.normalize(); const ax = Math.abs(f.x) >= Math.abs(f.z) ? [Math.sign(f.x), 0] : [0, Math.sign(f.z)], rt = [-ax[1], ax[0]];
  return { fwd: ax, back: [-ax[0], -ax[1]], right: rt, left: [-rt[0], -rt[1]] }[k]; };
const on = () => A.mode === 'street';
// ---------------------------------------------------------------- Terrain: a brush that adds land of a chosen height, takes it away, plants trees or removes them. Left button = brush, right button = turn the camera
const TE = { on: false, tool: 'add', r: 14, h: 0, d: 6, soft: false, at: null, last: null, cells: new Set(), fresh: [], pts: new Set() }, TM = { wood: new THREE.MeshBasicMaterial({ color: 0x1f8a4c, transparent: true, opacity: .5, depthTest: false, side: THREE.DoubleSide, toneMapped: false }), add: new THREE.MeshBasicMaterial({ color: 0x8fdc3c, transparent: true, opacity: .55, depthTest: false, side: THREE.DoubleSide, toneMapped: false }), cut: new THREE.MeshBasicMaterial({ color: 0xff5a3c, transparent: true, opacity: .5, depthTest: false, side: THREE.DoubleSide, toneMapped: false }), red: ovMat(0xff5a3c) };
const line2 = (g, L, m) => { const G = new THREE.BufferGeometry(); G.setAttribute('position', new THREE.Float32BufferAttribute(L, 3)); const l = new THREE.LineSegments(G, m); l.renderOrder = 10; l.userData.noAO = 1; g.add(l); };
const bar = () => { const b = $('ter'); b.hidden = !TE.on; $('terL').classList.toggle('on', TE.on); for (const q of b.querySelectorAll('[data-t]')) q.setAttribute('aria-pressed', q.dataset.t === TE.tool); $('terR').value = TE.r; $('terRv').textContent = TE.r * 2 + ' m'; $('terH').value = TE.h; $('terHv').textContent = TE.h > 0 ? '+' + TE.h + ' m' : TE.h + ' m'; $('terHl').hidden = $('terSl').hidden = TE.tool !== 'add'; $('terS').checked = TE.soft; $('terDl').hidden = TE.tool !== 'tree'; $('terN').value = TE.d; $('terNv').textContent = TE.d ? TE.d * 10 + ' % · ' + (TE.d < 4 ? 'grove' : TE.d < 8 ? 'forest' : 'deep forest') : 'single trees'; };
const terrain = v => { TE.on = v && on(); TE.at = null; TE.last = null; TE.cells.clear(); TE.fresh = []; TE.pts.clear(); if (TE.on) { placing = null; draw = 0; drawing = ''; sel = new Set(); hover = null; } const B = A.C && A.C.mouseButtons; if (B) { B.LEFT = TE.on ? -1 : THREE.MOUSE.ROTATE; B.RIGHT = TE.on ? THREE.MOUSE.ROTATE : THREE.MOUSE.PAN; B.MIDDLE = TE.on ? THREE.MOUSE.PAN : THREE.MOUSE.DOLLY; } if (A.C && A.C.touches) A.C.touches.ONE = TE.on ? -1 : THREE.TOUCH.ROTATE; $('c').style.cursor = TE.on ? 'crosshair' : ''; bar(); if (on()) changed(false); };
const stroke = g => { const p = [g[0] / 100, g[1] / 100], a = TE.last || p; TE.last = p; TE.at = p;
  if (TE.tool === 'add' || TE.tool === 'cut') Terrain.brush(a, p, TE.r, k => TE.cells.add(k));
  else if (TE.tool === 'chop' || TE.d) { ST.wt = (ST.wt || []).filter(t => Math.hypot(t[0] / 100 - p[0], t[1] / 100 - p[1]) > TE.r); Terrain.brush(a, p, TE.r, k => TE.cells.add(k)); }   // a wood takes the place of single trees
  else { const near = (x, z) => [...(ST.wt || []), ...TE.fresh].some(t => Math.hypot(t[0] / 100 - x, t[1] / 100 - z) < 5.5); for (let i = 0; i < Math.min(40, TE.r * TE.r / 12); i++) { const r = TE.r * Math.sqrt(Math.random()), f = Math.random() * 6.2832, x = p[0] + Math.cos(f) * r, z = p[1] + Math.sin(f) * r; if ((ST.wt || []).length + TE.fresh.length < 1500 && !near(x, z) && CW && CW.free(x, z)) TE.fresh.push([Math.round(x * 100), Math.round(z * 100), +(.36 + Math.random() * .26).toFixed(2)]); } }
  ov(); };
const wood = d => { if (!d && !ST.fo) return; const M = Terrain.read(ST.fo); for (const k of TE.cells) d ? M.set(k, d) : M.delete(k); ST.fo = Terrain.write(M); };
const strokeEnd = () => { if (TE.tool === 'add' || TE.tool === 'cut') { const M = Terrain.read(ST.tr); for (const k of TE.cells) M.set(k, TE.tool === 'add' ? TE.h + (TE.soft ? .5 : 0) : Terrain.SEA); ST.tr = Terrain.write(M); if (TE.tool === 'cut') wood(0); if (TE.tool === 'cut') ST.wt = (ST.wt || []).filter(t => !TE.cells.has(Terrain.key(Terrain.cell(t[0] / 100), Terrain.cell(t[1] / 100)))); } else if (TE.tool === 'chop' || TE.d) wood(TE.tool === 'chop' ? 0 : TE.d); else ST.wt = [...(ST.wt || []), ...TE.fresh]; TE.cells.clear(); TE.fresh = []; TE.last = null; changed(true); };
{ const b = $('ter'); for (const q of b.querySelectorAll('[data-t]')) q.onclick = () => { TE.tool = q.dataset.t; bar(); ov(); }; $('terR').oninput = e => { TE.r = +e.target.value; bar(); }; $('terH').oninput = e => { TE.h = +e.target.value; bar(); }; $('terN').oninput = e => { TE.d = +e.target.value; bar(); }; $('terS').onchange = e => { TE.soft = e.target.checked; bar(); }; $('terU').onclick = () => { const s = undo.pop(); if (s) { redo.push(keep()); Object.assign(ST, JSON.parse(s)); changed(true); } }; $('terX').onclick = () => { if (!ST.tr && !(ST.wt || []).length && !ST.fo) return; snap(); ST.tr = ST.fo = ''; ST.wt = []; changed(true); }; $('terD').onclick = () => terrain(false);
  $('view').addEventListener('contextmenu', e => { if (TE.on) e.preventDefault(); }); $('view').addEventListener('pointerleave', () => { if (TE.on && !TE.last) { TE.at = null; ov(); } }); }
A.terrain = terrain;
$('view').addEventListener('pointerdown', e => {
  if (TE.on && on() && e.target === $('c')) { TE.pts.add(e.pointerId); if (TE.pts.size > 1) { if (TE.last) { Object.assign(ST, JSON.parse(undo.pop())); TE.cells.clear(); TE.fresh = []; TE.last = null; ov(); } return; } if (e.button !== 0) return; const g = ground(e); if (!g) return; snap(); $('view').setPointerCapture(e.pointerId); stroke(g); return; }
  if (!on() || e.button !== 0) return;
  if (placing || draw) { drag = { x: e.clientX, y: e.clientY, tap: true }; return; }
  const n = pick(e); drag = { x: e.clientX, y: e.clientY, n, tap: true };
  if (n && sel.has(n)) { const g = ground(e); if (!g) return; drag.g0 = g; drag.alt = e.altKey; A.C.enabled = false; $('view').setPointerCapture(e.pointerId); }
}, true);
$('view').addEventListener('pointermove', e => {
  if (!on()) return; if (TE.on) { if (TE.pts.size > 1 || e.buttons & 6) return; const g = ground(e); if (!g) return; if (TE.last) stroke(g); else { TE.at = [g[0] / 100, g[1] / 100]; ov(); } return; }
  if (drag && drag.g0) { const g = ground(e); if (!g) return; drag.d = [Math.round((g[0] - drag.g0[0]) / 50) * 50, Math.round((g[1] - drag.g0[1]) / 50) * 50]; if (Math.hypot(e.clientX - drag.x, e.clientY - drag.y) > 5) drag.tap = false; ov(); return; }
  if (e.buttons) return;
  if (placing) { const g = ground(e); if (g) { placing.at = [Math.round(g[0] / 100) * 100, Math.round(g[1] / 100) * 100, 0]; placing.vis = true; ov(); } else if (placing.vis) { placing.vis = false; ov(); } return; }
  if (draw) { const g = ground(e); tip = g ? snapPt(g) : null; ov(); return; }
  const n = pick(e); $('c').style.cursor = n && sel.has(n) ? 'move' : n ? 'pointer' : ''; if (n !== hover) { hover = n; ov(); }
});
for (const n of ['pointerup', 'pointercancel']) $('view').addEventListener(n, e => { if (!TE.on) return; TE.pts.delete(e.pointerId); if (TE.last) strokeEnd(); });
$('view').addEventListener('pointerup', e => {
  if (!on() || !drag) return; const D = drag; drag = null; A.C.enabled = true;
  if (D.g0 && D.d && (D.d[0] || D.d[1]) && !D.tap) { moveSel(D.d[0], D.d[1], D.alt); return; }
  if (D.g0) ov();
  if (Math.hypot(e.clientX - D.x, e.clientY - D.y) > 5) return;      // that was turning the camera
  if (placing) { const g = ground(e); if (g) { placing.at = [Math.round(g[0] / 100) * 100, Math.round(g[1] / 100) * 100, 0]; place(e.shiftKey); } else $('msg').textContent = FAR; return; }
  if (draw) { const g = ground(e); if (g) drawClick(g, false); return; }
  const n = D.n; if (!n) { if (!e.shiftKey && !e.ctrlKey) sel = new Set(); }
  else if (e.shiftKey || e.ctrlKey) { if (sel.has(n)) sel.delete(n); else sel.add(n); } else sel = new Set([n]);
  changed(false);
});
$('view').addEventListener('dblclick', e => { if (on() && draw && drawing) { e.preventDefault(); endRoad(); } });
addEventListener('keydown', e => {
  if (!on() || !$('view').matches(':hover')) return; const k = e.key;
  if ((e.ctrlKey || e.metaKey) && (k === 'z' || k === 'y' || k === 'Z')) { const redoK = k === 'y' || e.shiftKey, from = redoK ? redo : undo, to = redoK ? undo : redo; const s = from.pop(); if (s) { to.push(keep()); Object.assign(ST, JSON.parse(s)); sel = new Set(); drawing = ''; changed(true); } e.preventDefault(); return; }
  if (TE.on) { if (k === 'Escape') terrain(false); else if (k === '[' || k === ']') { TE.r = Math.max(6, Math.min(60, TE.r + (k === ']' ? 2 : -2))); bar(); ov(); } else return; e.preventDefault(); return; }
  if (e.ctrlKey || e.altKey || e.metaKey) return;
  if (placing) { if (k === 'Escape') { placing = null; changed(false); } else if (k === 'r' || k === 'R') { placing.yaw = ((placing.yaw + (e.shiftKey ? -90 : 90)) + 540) % 360 - 180; changed(false); } else return; e.preventDefault(); return; }
  if (draw) { if (k === 'Enter') endRoad(); else if (k === 'Escape') { if (drawing) endRoad(); else { draw = 0; changed(false); } } else if (k === 'Backspace') { const r = ST.rd.find(q => q.n === drawing); if (r) { r.p.pop(); if (!r.p.length) { ST.rd = ST.rd.filter(q => q !== r); drawing = ''; } changed(true); } } else return; e.preventDefault(); return; }
  if (k === 'Delete' || k === 'Backspace') { delSel(); e.preventDefault(); return; }
  if (k === 'Escape') { sel = new Set(); changed(false); return; }
  if (k === 'f' || k === 'F') { home(e.shiftKey); return; }
  if (k === 'r' || k === 'R') { if (sel.size) rotSel(e.shiftKey ? -90 : 90); return; }
  const dk = { ArrowUp: 'fwd', ArrowDown: 'back', ArrowLeft: 'left', ArrowRight: 'right' }[k]; if (!dk || !sel.size) return;
  const v = camDir(dk), st = e.shiftKey ? 10 : 100; moveSel(v[0] * st, v[1] * st); e.preventDefault();      // three x = UE X, three z = UE Y
});

// ---------------------------------------------------------------- the bridge calls of the panel (ue_web.js -> BgApp.st)
const openCity = () => { if (TE.on) terrain(false); KEY = World.key(World.cur().id); load(); fresh = false; sel = new Set(); draw = 0; drawing = ''; placing = null; hover = null; undo = []; redo = []; homed = false; ov();
  if (!ST.cp.length && !ST.rd.length) { A.C.target.set(0, 0, 0); S.cam.position.set(-95, 62, 78); A.C.update(); S.dirty = true; } $('msg').textContent = 'Opening ' + World.cur().name + '…'; rebuild(); push(); };
const R1 = v => Promise.resolve(typeof v === 'string' ? v : JSON.stringify(v));
const viewCenter = () => { const r = $('c').getBoundingClientRect(); return ground({ clientX: r.left + r.width / 2, clientY: r.top + r.height * .6 }) || [0, 0]; };
A.stSel = () => sel.size;
A.st = {
  list: () => R1(state()),
  place: async id => { if (TE.on) terrain(false); const t = await tplA(id); if (!t) return R1({ ok: 0, err: 'Empty building' }); draw = 0; drawing = ''; const g = viewCenter(); placing = { id, name: A.D[id].name || id, at: [Math.round(g[0] / 100) * 100, Math.round(g[1] / 100) * 100, 0], yaw: placing ? placing.yaw : 0, vis: true }; changed(false); return R1({ ok: 1 }); },
  placeRay: j => { const q = JSON.parse(j); if (!placing) return R1({ ok: 0 }); if (q.d[2] < -1e-4) { const t = -q.o[2] / q.d[2], far = !okAt([q.o[0] + q.d[0] * t, q.o[1] + q.d[1] * t]); if (far) { placing.vis = false; ov(); if (q.click) $('msg').textContent = FAR; return R1({ ok: 1, at: placing.at, yaw: placing.yaw, placing: 1 }); } placing.at = [Math.round((q.o[0] + q.d[0] * t) / 100) * 100, Math.round((q.o[1] + q.d[1] * t) / 100) * 100, 0]; placing.vis = true; }
    const r = { ok: 1, at: placing.at, yaw: placing.yaw, placing: 1 }; if (q.click) { place(!!q.keep); r.placing = placing ? 1 : 0; } else ov(); return R1(r); },
  placeCmd: c => { if (!placing) return R1('0'); if (!c) placing = null; else placing.yaw = ((placing.yaw + 90 * c) + 540) % 360 - 180; changed(false); return R1('1'); },
  select: (j, add) => { const L = JSON.parse(j || '[]'); sel = add ? new Set([...sel, ...L]) : new Set(L); changed(false); return R1('1'); },
  move: j => { const q = JSON.parse(j); if (q.fin) snap();
    for (const m of q.m) { const c = ST.cp.find(x => x.n === m.n); if (c) { c.x = m.x; c.y = m.y; c.z = Math.max(0, m.z || 0); continue; } const r = ST.rd.find(x => x.n === m.n); if (r && r.p[0]) { const dx = m.x - r.p[0][0], dy = m.y - r.p[0][1]; r.p = r.p.map(p => [p[0] + dx, p[1] + dy, 0]); r.auto = 0; } }
    changed(!!q.fin); if (!q.fin) ov(); return R1('1'); },
  del: () => { delSel(); return R1('1'); }, mirror: () => { snap(); for (const c of ST.cp) if (sel.has(c.n)) c.m = c.m ? 0 : 1; changed(true); return R1('1'); },
  rotate: d => { rotSel(+d || 90); return R1('1'); }, ground: () => { for (const c of ST.cp) if (sel.has(c.n)) c.z = 0; changed(true); return R1('1'); },
  draw: v => { if (TE.on) terrain(false); draw = +v ? 1 : 0; placing = null; if (!draw && drawing) endRoad(); else changed(false); return R1('1'); },
  roadSet: j => { const o = JSON.parse(j), K = { w: 'w', s: 's', c: 'c', l: 'lm', t: 'tr', i: 'li', k: 'lk', y: 'ys' }, D = { w: 0, s: 1, c: 2, l: 3, t: 4, i: 5, k: 6, y: 7 }, R = ST.rd.filter(r => sel.has(r.n));
    // e = earth: a dirt road without a sidewalk (def: 8 = new roads, 9 = roads made for the houses, 10 = its width); the paved size is kept for the way back
    if ('e' in o) { snap(); const e = +o.e ? 1 : 0; for (const r of R) if (!!r.dt !== !!e) { if (e) { r.pv = [r.w, r.s]; r.w = ST.def[10] || 450; r.s = 0; r.dt = 1; } else { [r.w, r.s] = r.pv || ST.def; delete r.dt; delete r.pv; } } if (!R.length || drawing) ST.def[8] = e; if (R.some(r => r.auto)) ST.def[9] = e; }
    if ('w' in o && (R.length ? R.every(r => r.dt) : ST.def[8])) { for (const r of R) r.w = o.w; ST.def[10] = o.w; delete o.w; } if ('s' in o) for (const r of R) if (r.dt) { r.pv = [r.pv ? r.pv[0] : ST.def[0], o.s]; delete o.s; break; }
    for (const k in o) { if (!(k in K)) continue; for (const r of R) r[K[k]] = o[k]; if (!R.length || R.some(r => r.auto)) ST.def[D[k]] = o[k]; }
    changed(true); return R1('1'); },
  auto: v => { ST.auto = +v ? 1 : 0; snap(); if (!ST.auto) ST.rd.forEach(r => { if (r.auto) { r.auto = 0; r.l = 'Road ' + r.n.replace(/\D/g, ''); } }); changed(true); return R1('1'); },
  floor: v => { for (const c of ST.cp) if (sel.has(c.n)) c.fl = +v; changed(true); return R1('1'); }, floorRoad: v => { for (const c of ST.cp) if (sel.has(c.n)) c.flr = +v; changed(false); return R1('1'); },
  save: id => { delete TPL[id]; delete RES[id]; delete PEND[id]; tpl(id); rebuild(); setTimeout(() => { const p = pan(); if (p && p.streetRefresh) p.streetRefresh(); }, 50); return R1('spustene'); },
  fill: () => R1({ ok: 0, err: 'Blocks are only in the Unreal plugin' }),
  // whole quarters from the visitor's buildings (o = {n, colours, seed}); a new fill replaces the last one, n = 0 only clears it
  fillMine: async o => { const at = KEY, strip = () => { ST.cp = ST.cp.filter(c => !c.g); ST.rd = ST.rd.filter(r => !r.g); }; placing = null; draw = 0; drawing = ''; sel = new Set();
    if (!o.n) { snap(); strip(); homed = false; changed(true); return { n: 0 }; }
    const ids = Object.keys(A.D || {}).filter(id => (A.D[id].pieces || []).length).flatMap(id => partsOf(A.D, id)).slice(0, 40); for (const [i, id] of ids.entries()) { $('msg').textContent = `Preparing house ${i + 1} of ${ids.length}…`; await tplA(id); } for (const c of ST.cp) await tplA(c.t); if (KEY !== at) return { n: 0, err: 'Another city was opened meanwhile' };
    snap(); strip(); if (ST.auto) autoRoads(); const q = fillCity(ids, o.n, o.seed || Math.floor(Math.random() * 4294967295), o.colours !== 0); if (!q) { rebuild(); return { n: 0, err: 'Build at least one building first' }; }
    const k = {}; for (const c of q.cp) { k[c.t] = (k[c.t] || 0) + 1; ST.cp.push(Object.assign({ n: 'cp' + ST.n++, l: (A.D[c.t.split('#')[0]].name || 'Building') + ' – city ' + k[c.t] }, c)); } q.rd.forEach((r, i) => ST.rd.push(Object.assign({ n: 'road' + ST.n++, l: 'City road ' + (i + 1) }, r)));
    homed = false; changed(true); return { n: q.cp.length, roads: q.rd.length }; },
  thumb: id => R1(A.thumbs && A.thumbs[id] || ''),
  retarget: (n, id) => { const c = ST.cp.find(x => x.n === n); if (c && A.D[id]) { c.t = id; save(); } },
  docChanged: id => { let hit = false; for (const k of new Set([...Object.keys(TPL), ...Object.keys(RES), ...Object.keys(PEND)])) if (k.split('#')[0] === id) { hit = hit || !!TPL[k]; delete RES[k]; delete PEND[k]; delete TPL[k]; } if (hit && ST.cp.some(c => c.t.split('#')[0] === id)) rebuild(); },
  enter: async () => { // the Streets tab: the first time a sample street (the sample buildings in a row, auto road in front of them)
    if (fresh && !ST.cp.length && !ST.rd.length) { fresh = false; let y = 0; for (const id of Object.keys(A.D || {})) { const t = await tplA(id); if (!t || ST.cp.length >= 4) continue; ST.cp.push({ n: 'cp' + ST.n++, l: (A.D[id].name || 'Building') + ' 1', t: id, x: Math.round(t.size[0] / 2 / 100) * 100, y: y + Math.round(t.size[1] / 2 / 100) * 100, z: 0, yaw: 0, m: 0 }); y += Math.ceil(t.size[1] / 100) * 100 + 300; } ST.def[7] = 21; save(); }                                            // the sample street is Victorian (its own lamps and trees)
    homed = false; if (ST.cp.length) $('msg').textContent = 'Building the street…'; rebuild(); push(); },
  // ---- the world: more cities, each on its island, neighbours in the list joined by a road over a bridge (world.js, cities.js)
  cities: () => { const w = World.read(); return { cur: World.cur().id, list: w.list.map(c => ({ id: c.id, name: c.name })) }; },
  city: id => { if (id !== World.cur().id) { World.pick(id); openCity(); } }, cityNew: name => { World.add(name); openCity(); }, cityName: (id, name) => World.rename(id, name),
  cityDel: id => { const own = id === World.cur().id; if (!World.remove(id)) return false; if (own) openCity(); else rebuild(); return true; },
  leave: () => { terrain(false); placing = null; hover = null; S.extra('ov', null); S.over = 0; if ($('city')) $('city').style.display = 'none'; S.dirty = true; },
  state
};
})();
