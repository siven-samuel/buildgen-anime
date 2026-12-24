// cull.js - what the camera cannot see is not sent to the card. The picture stays the same, a phone has a half of the work.
const TAU = Math.PI * 2, wrap = a => a - TAU * Math.round(a / TAU);

// a big mesh without an index (ground, cliffs) cut to squares of `cell` metres; three leaves out the squares outside of the view. set(geometry) = new shape
export const pieces = (THREE, mat, cell = 70, shadow = false) => {
  const G = new THREE.Group(); G.visible = false; G.tris = 0;
  G.set = g => { for (const m of [...G.children]) { G.remove(m); m.geometry.dispose(); } const p = g.attributes.position.array, n = p.length / 9, C = new Map();
    for (let t = 0; t < n; t++) { const i = t * 9, k = Math.floor((p[i] + p[i + 3] + p[i + 6]) / 3 / cell) * 4096 + Math.floor((p[i + 2] + p[i + 5] + p[i + 8]) / 3 / cell); let L = C.get(k); if (!L) C.set(k, L = []); L.push(t); }
    for (const L of C.values()) { const q = new THREE.BufferGeometry(); for (const k in g.attributes) { const a = g.attributes[k], w = a.itemSize * 3, O = new a.array.constructor(L.length * w); L.forEach((t, j) => { for (let c = 0; c < w; c++) O[j * w + c] = a.array[t * w + c]; }); q.setAttribute(k, new THREE.BufferAttribute(O, a.itemSize, a.normalized)); }
      q.computeBoundingSphere(); const m = new THREE.Mesh(q, mat); m.receiveShadow = shadow; m.tri = L.length; G.add(m); } G.visible = true; };
  G.seen = fr => { G.tris = 0; for (const m of G.children) if (fr.intersectsSphere(m.geometry.boundingSphere)) G.tris += m.tri; return G.tris; };
  return G; };

// clouds are painted from the back to the front around the camera: only the part of the circle in the view is drawn, in the same order
export const cloudView = (THREE, mesh) => {
  const SEC = 64, PAD = 3, g = mesh.geometry, p = g.attributes.position, n = p.count / 3, sec = new Uint8Array(n), I = new Uint32Array(n * 3), v = new THREE.Vector3(); let wide = 0, lo = 9, hi = -9, a0 = 0, a1 = -1;
  for (let t = 0; t < n; t++) { let x = 0, z = 0; const A = []; for (let k = 0; k < 3; k++) { v.fromBufferAttribute(p, t * 3 + k).normalize(); x += v.x; z += v.z; A.push(Math.atan2(v.z, v.x)); const e = Math.asin(v.y); lo = Math.min(lo, e); hi = Math.max(hi, e); } const c = Math.atan2(z, x); for (const a of A) wide = Math.max(wide, Math.abs(wrap(a - c))); sec[t] = Math.floor((c / TAU + 1) * SEC) % SEC; }
  const ix = new THREE.BufferAttribute(I, 1); g.setIndex(ix); wide = Math.ceil(wide / TAU * SEC);
  const fill = (f, t) => { const on = new Uint8Array(SEC); if (t - f + 1 >= SEC) { on.fill(1); f = 0; t = SEC * 9; } else for (let i = f; i <= t; i++) on[((i % SEC) + SEC) % SEC] = 1; let m = 0; for (let i = 0; i < n; i++) if (on[sec[i]]) { I[m++] = i * 3; I[m++] = i * 3 + 1; I[m++] = i * 3 + 2; } a0 = f; a1 = t; g.setDrawRange(0, m); ix.addUpdateRange(0, m); ix.needsUpdate = true; mesh.tris = m / 3; };
  // the view = 9 directions (corners, middles of the edges, the middle); straight up everything is around
  return cam => { const h = Math.tan(cam.fov * Math.PI / 360) * 1.03, w = h * cam.aspect, D = []; let top = -9; for (const y of [-1, 0, 1]) for (const x of [-1, 0, 1]) { v.set(x * w, y * h, -1).transformDirection(cam.matrixWorld); D.push(Math.atan2(v.z, v.x)); top = Math.max(top, Math.asin(Math.max(-1, Math.min(1, v.y)))); }
    mesh.visible = top > lo - .01; if (!mesh.visible) return 0; let c = D[4], half = Math.max(...D.map(a => Math.abs(wrap(a - c)))); if (top > 1.15 || half > 1.4) { if (a1 - a0 + 1 < SEC) fill(0, SEC); return mesh.tris; }
    let f = Math.floor((c - half) / TAU * SEC) - wide, t = Math.floor((c + half) / TAU * SEC) + wide; const s = Math.round(((a0 + a1) / 2 - (f + t) / 2) / SEC) * SEC; f += s; t += s; if (f < a0 || t > a1 || a1 - a0 > t - f + 4 * PAD) fill(f - PAD, t + PAD); return mesh.tris; }; };
