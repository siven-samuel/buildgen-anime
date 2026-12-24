// cyclists.js - people on bicycles among the steam cars. How they drive is in cars.js (the same rules as the cars, only at the right edge of the road and slower), who they are in folk.js, the bicycle in bike.js.
// Here: the pictures of the bicycles (one mesh for each of three details, a row of a picture for every bicycle) and how the riders sit and pedal.
import { crowdMaterials } from './city_mat.js';
import { cl, ease, wrap } from './hero_body.js';
import { shade } from './folk.js';
import { BIKE, PARTS, COLORS, shape, bonesOf } from './bike.js';
const { sin, hypot, atan2, abs, max, min, random, floor } = Math;
// measures like those of the cars: ax = front and back wheel, zf / zr = both ends; wide = how much place it needs to each side
export const BM = { ax: [BIKE.front[2], BIKE.rear[2]], zf: 1.10, zr: -.72, r: BIKE.R, wide: .36, chimney: [], seats: [] };
// colours of the frame and of the mudguards; the girl's green one stays hers
const PAINT = [['8f3b3f', 'efe2c4'], ['34507a', 'e9dcc0'], ['3d3a3f', 'c9a45a'], ['c9893a', 'f3e6c8'], ['5d7a46', 'efe2c4'], ['7c5a86', 'e9dcc0'], ['b9b2a2', '8c4a3c'], ['28666e', 'd9b06a']];
// clothes that do not go on a bicycle
const NOT = ['skirtlong', 'apron', 'bagw', 'bagm', 'basket'];
export const makeCyclists = (THREE, scene, HS, PPL, CAP) => {
  const NB = PARTS.length + 1, COL = NB * 3 + 4, rows = new Float32Array(COL * CAP * 4), tex = (a, w, h) => { const t = new THREE.DataTexture(a, w, h, THREE.RGBAFormat, THREE.FloatType); t.needsUpdate = true; return t; }, RT = tex(rows, COL, CAP), names = Object.keys(COLORS), nc = names.length, pal = new Float32Array(nc * 2 * PAINT.length * 4), lin = h => { const c = new THREE.Color('#' + h); return [c.r, c.g, c.b, 1]; };
  PAINT.forEach(([a, b], v) => names.forEach((n, i) => { const q = n === 'frame' ? [a, shade(a)] : n === 'line' ? [b, shade(b)] : COLORS[n]; for (const k of [0, 1]) pal.set(lin(q[k]), ((v * 2 + k) * nc + i) * 4); }));
  const M = crowdMaterials(NB, RT, tex(pal, nc, 2 * PAINT.length), HS.crowd), PART = [1, .55, .3].map((d, lod) => { const q = shape(THREE, d, true), n = q.P.length / 3, nor = new Int8Array(n * 4), W = new Uint8Array(n * 4), g = new THREE.InstancedBufferGeometry(), at = (k, a, m) => g.setAttribute(k, new THREE.BufferAttribute(a, m, m === 4)), who = new THREE.InstancedBufferAttribute(new Float32Array(CAP), 1); for (let i = 0; i < n; i++) { for (let k = 0; k < 3; k++) nor[i * 4 + k] = q.N[i * 4 + k]; nor[i * 4 + 3] = names.indexOf(q.K[i]); W[i * 4] = 255; }
    at('position', new Float32Array(q.P), 3); at('normal', nor, 4); at('joint', new Uint8Array(q.J), 4); at('weight', W, 4); g.setIndex(q.I); g.setAttribute('who', who); g.instanceCount = 0; const mesh = new THREE.Mesh(g, M.mat); mesh.frustumCulled = mesh.visible = false; mesh.receiveShadow = true; mesh.userData.her = true; scene.add(mesh); let mask = null; if (lod < 2) { mask = new THREE.Mesh(g, M.mask); mask.frustumCulled = mask.visible = false; PPL.only.add(mask); } return { g, who, mesh, mask, n: 0, tris: q.I.length / 3 }; });
  const bones = bonesOf(THREE), t = new THREE.Matrix4(), old = new THREE.Matrix4(), inv = new THREE.Matrix4(), q = new THREE.Matrix4(), none = new THREE.Matrix4().makeScale(0, 0, 0);
  const A = { PART, paints: PAINT.length };
  // a rider for the bicycle c: the saddle fits everybody, so the hips are always at the same height
  A.rider = () => { let k = floor(random() * PPL.LOOK.length); for (let n = 0; n < 60 && PPL.LOOK[k].parts.some(p => NOT.includes(p)); n++) k = (k + 1) % PPL.LOOK.length; const body = PPL.makeBody(PPL.LOOK[k]), s = { x: 0, y: 0, z: 0, yaw: 0, v: 0, w: 0, acc: 0, sl: 0, air: false, look: [0, 0], gy: () => 0, idle: 1, ride: { m: 1, stop: 0, crank: 0, v: 0, up: 0, steer: 0, lean: 0, pitch: 0, K: { ...BIKE, seat: BIKE.seat + .95 - body.B[0][1] } } };
    for (let n = 0; n < 20; n++) body.tick(.03, s); return { look: k, s, body, rows: body.rows, m: null, sun: 1, hot: false, cur: new THREE.Matrix4(), old: new THREE.Matrix4(), see: false, late: 0 }; };
  // leaning, pedalling, a foot on the ground when it waits; her = the player, people look at her when she is near
  A.move = (c, dt, her) => { const v = abs(c.v), stop = v < .35 ? 1 : 0, r = c.rider, up = sin(c.pitch || 0); c.stop += (stop - c.stop) * ease(stop ? 6 : 5, dt); c.bend += (cl(atan2((c.wv || 0) * v, 9.8) * .95, -.4, .4) + c.stop * .10 + sin(c.crank) * .012 * (1 - c.stop) - c.bend) * ease(6, dt); if (c.acc > -.6 && !(up < -.04)) c.crank += c.v * dt / .70;
    if (!r) return; r.late += dt; if (c.dist > 60 && r.late < .06) return; const R = r.s.ride, hx = her.x - c.x, hz = her.z - c.z, d = hypot(hx, hz), a = wrap(atan2(hx, hz) - c.yaw), ly = d < 8 && abs(a) < 1.6 ? cl(a, -1, 1) * .7 : cl(c.steer * .9, -.6, .6) + .22 * sin(c.t * .37 + c.i); r.s.look[0] += (ly - r.s.look[0]) * ease(4, r.late); R.stop = c.stop; R.crank = c.crank; R.v = v; R.up = up; R.steer = cl(c.steer, -.6, .6); r.body.tick(min(r.late, .1), r.s); r.late = 0; };
  // where it stands: g = 0..1 grown from the ground at the end of the sight
  A.place = (c, g) => { const r = c.root.makeTranslation(c.x, c.y, c.z).multiply(q.makeRotationY(c.yaw)).multiply(q.makeRotationX(-(c.pitch || 0))).multiply(q.makeRotationZ(-c.bend)); if (g < 1) r.multiply(q.makeScale(g, g, g)); return r; };
  // one picture: list = [{ ..., lod }] -> how many are drawn near (they need their shadow)
  A.draw = list => { let n = 0, near = 0; for (const p of PART) p.n = 0; for (const c of list) { if (n >= CAP) break; const o = n * COL * 4; bones({ steer: cl(c.steer, -.6, .6), roll: c.roll * BIKE.R, crank: c.crank, stand: 0 }).concat([null]).forEach((m, i) => { if (i === PARTS.length) t.copy(c.basket ? c.root : none); else if (m) t.copy(c.root).multiply(m); else t.copy(c.root); if (i === PARTS.length && c.basket) t.multiply(c.front); if (i === 1 && m) (c.front ||= new THREE.Matrix4()).copy(m); const e = t.elements; for (let r = 0; r < 3; r++) for (let k = 0; k < 4; k++) rows[o + (i * 3 + r) * 4 + k] = e[k * 4 + r]; });
      const u = o + NB * 12; rows[u] = c.paint; rows[u + 1] = c.sun; if (!c.hot) c.old.copy(c.root); old.copy(c.old).multiply(inv.copy(c.root).invert()); c.old.copy(c.root); c.hot = true; const m = old.elements; for (let r = 0; r < 3; r++) for (let k = 0; k < 4; k++) rows[u + 4 + r * 4 + k] = m[k * 4 + r]; const p = PART[c.lod]; p.who.array[p.n++] = n++; if (c.lod < 2) near++; }
    for (const p of PART) { p.g.instanceCount = p.n; p.mesh.visible = p.n > 0; if (p.mask) p.mask.visible = p.n > 0; if (p.n) p.who.needsUpdate = true; } if (n) RT.needsUpdate = true; return near; };
  return A;
};
