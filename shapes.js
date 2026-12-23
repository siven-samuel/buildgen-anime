// shapes.js - unit shapes of the cut wall / roof boxes (style.json box -> geo); taken over from view_mat.js of PcgGenerator
const BgShape = (() => {
const GEO = {};
const shapeGeo = g => GEO[g] || (GEO[g] = (() => {
  if (!g) return new THREE.BoxGeometry(1, 1, 1);
  const P = [], N = [], put = (p, n) => { P.push(p[0] / 100, p[2] / 100, p[1] / 100); N.push(n[0], n[2], n[1]); };
  const tri = (a, b, c, na, nb, nc, out) => {                            // winding from the outward direction "out" (UE frame)
    const e = [0, 1, 2].map(i => b[i] - a[i]), f = [0, 1, 2].map(i => c[i] - a[i]), x = [e[1] * f[2] - e[2] * f[1], e[2] * f[0] - e[0] * f[2], e[0] * f[1] - e[1] * f[0]];
    // the UE -> three frame swaps y and z (a mirror), so a triangle facing "out" in UE must be wound the other way round
    if (x[0] * out[0] + x[1] * out[1] + x[2] * out[2] > 0) { put(a, na); put(c, nc); put(b, nb); } else { put(a, na); put(b, nb); put(c, nc); }
  };
  const TV = { tri: [[-50, -50], [50, -50], [-50, 50]], face: [[-50, -50], [50, -50], [-50, 50]], trap: [[-50, -50], [50, -50], [0, 50], [-50, 50]], flat: [[-50, -50], [50, -50], [0, 50]] };
  if (TV[g]) {
    const pts = TV[g], cx = pts.reduce((s, p) => s + p[0], 0) / pts.length, cz = pts.reduce((s, p) => s + p[1], 0) / pts.length;
    for (const y of [-50, 50]) { const n = [0, Math.sign(y), 0]; for (let i = 1; i < pts.length - 1; i++) tri([pts[0][0], y, pts[0][1]], [pts[i][0], y, pts[i][1]], [pts[i + 1][0], y, pts[i + 1][1]], n, n, n, n); }
    for (let i = 0; i < pts.length; i++) {
      const [x0, z0] = pts[i], [x1, z1] = pts[(i + 1) % pts.length]; let n = [z1 - z0, 0, -(x1 - x0)]; const l = Math.hypot(n[0], n[2]); n = [n[0] / l, 0, n[2] / l];
      if (n[0] * ((x0 + x1) / 2 - cx) + n[2] * ((z0 + z1) / 2 - cz) < 0) n = n.map(v => -v);
      tri([x0, -50, z0], [x1, -50, z1], [x1, 50, z1], n, n, n, n); tri([x0, -50, z0], [x1, 50, z1], [x0, 50, z0], n, n, n, n);
    }
  } else {
    const C = Math.cos, S = Math.sin, pi = Math.PI, vl = a => 1 - 0.13 * S(pi * a) ** 2 * (0.5 + 0.5 * S(5 * a + 1)) - 0.04 * S(pi * a) ** 2 * (0.5 + 0.5 * S(17 * a));
    const D = { round: [(a, c) => [-50 + 100 * C(a * pi / 2), -50 + 100 * S(a * pi / 2), -50 + 100 * c], 12, 1, (a, c, p) => [p[0] + 50, p[1] + 50, 0]],
      top: [(a, c) => [-50 + 100 * a, -50 * C(c * pi), -50 + 100 * S(c * pi) * vl(a)], 18, 12, (a, c, p) => [0, p[1], p[2] + 50]],
      mound: [(a, c) => [50 * C(c * pi / 2) * C(a * 2 * pi), 50 * C(c * pi / 2) * S(a * 2 * pi), -50 + 100 * S(c * pi / 2)], 24, 8, (a, c, p) => [p[0], p[1], p[2] + 50]],
      vroh: [(a, c) => { const r = 50 + 50 * C(c * pi); return [-50 + r * C(a * pi / 2), -50 + r * S(a * pi / 2), -50 + 100 * S(c * pi)]; }, 10, 12, (a, c, p) => [p[0] + 50 - 50 * C(a * pi / 2), p[1] + 50 - 50 * S(a * pi / 2), p[2] + 50]] }[g];
    const [fn, nu, nv, out] = D, V = [], NN = [];
    for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) {
      const a = i / nu, c = j / nv, p = fn(a, c), e = 1e-3, A = fn(Math.min(a + e, 1), c).map((v, k) => v - fn(Math.max(a - e, 0), c)[k]), B = fn(a, Math.min(c + e, 1)).map((v, k) => v - fn(a, Math.max(c - e, 0))[k]);
      let n = [A[1] * B[2] - A[2] * B[1], A[2] * B[0] - A[0] * B[2], A[0] * B[1] - A[1] * B[0]]; const l = Math.hypot(...n); n = l < 1e-7 ? [0, 0, 1] : n.map(v => v / l);
      const o = out(a, c, p); if (n[0] * o[0] + n[1] * o[1] + n[2] * o[2] < 0) n = n.map(v => -v); V.push(p); NN.push(n);
    }
    for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) {
      const q = [i * (nv + 1) + j, (i + 1) * (nv + 1) + j, (i + 1) * (nv + 1) + j + 1, i * (nv + 1) + j + 1];
      for (const t of [[q[0], q[1], q[2]], [q[0], q[2], q[3]]]) { const o = [0, 1, 2].map(k => NN[t[0]][k] + NN[t[1]][k] + NN[t[2]][k]); tri(V[t[0]], V[t[1]], V[t[2]], NN[t[0]], NN[t[1]], NN[t[2]], o); }
    }
  }
  const G = new THREE.BufferGeometry(); G.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); G.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); return G;
})());
return shapeGeo; })();
