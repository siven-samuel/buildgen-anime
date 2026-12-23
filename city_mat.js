// city_mat.js - the one material of the city (TSL, runs on WebGPU and on the WebGL2 fallback) and the ink pass. Same look as view_mat.js / view.js.
import * as THREE from 'three';
import * as T from 'three/tsl';
const { Fn, If, attribute, vec2, vec3, vec4, float, varying, fract, floor, mix, step, smoothstep, max, min, abs, dot, normalize, sqrt, fwidth, select, uniform, distance } = T;
// light in three flat steps instead of a gradient
class Steps extends THREE.LightingModel {
  direct({ lightDirection, lightColor, reflectedLight }) {
    const d = dot(T.normalView, lightDirection).toVar(), w = T.clamp(fwidth(d), .004, .03), k = mix(mix(.04, .90, smoothstep(w.negate(), w, d)), 1, smoothstep(float(.42).sub(w), float(.42).add(w), d));
    const sh = smoothstep(.32, .68, lightColor.r.div(.845 * Math.PI));   // lightColor = sun x shadow; the soft rim of the shadow becomes a clean edge
    reflectedLight.directDiffuse.addAssign(vec3(.845, .74, .43).mul(Math.PI).mul(sh).mul(k).mul(T.BRDF_Lambert({ diffuseColor: T.diffuseColor.rgb })));
  }
  indirect(builder) { const { irradiance, reflectedLight } = builder.context; reflectedLight.indirectDiffuse.addAssign(irradiance.mul(T.BRDF_Lambert({ diffuseColor: T.diffuseColor.rgb }))); }
}
class Toon extends THREE.MeshToonNodeMaterial { setupLightingModel() { return new Steps(); } }
const h21 = Fn(([p]) => { const q = fract(vec3(p.x, p.y, p.x).mul(vec3(.1031, .1030, .0973))).toVar(); q.addAssign(dot(q, q.yzx.add(33.33))); return fract(q.x.add(q.y).mul(q.z)); });
const ln = (d, w, f) => float(1).sub(smoothstep(w.sub(f.mul(.5)), w.add(f.mul(.5)).add(.0001), d));
// instance = three rows of a matrix + (tint, seed); the same layout for houses and for single parts
export const cityMaterial = C => {
  const m = new Toon(), r0 = attribute('i0', 'vec4'), r1 = attribute('i1', 'vec4'), r2 = attribute('i2', 'vec4'), ii = attribute('i3', 'vec4'), p4 = vec4(T.positionGeometry, 1), wp0 = vec3(dot(r0, p4), dot(r1, p4), dot(r2, p4)), n4 = attribute('normal', 'vec4'), CV = T.cameraViewMatrix, row = i => vec3(CV.element(0).element(i), CV.element(1).element(i), CV.element(2).element(i)), sc2 = T.length(vec3(r0.y, r1.y, r2.y)).mul(2),
    wp = wp0.add(row(0).mul(n4.x).add(row(1).mul(n4.y)).add(row(2).mul(.2)).mul(sc2).mul(step(.5, n4.w)));   // bunches of leaves face the camera (in the shadow map: the sun)
  const c0 = vec3(r0.x, r1.x, r2.x), c1 = vec3(r0.y, r1.y, r2.y), c2 = vec3(r0.z, r1.z, r2.z), ng = attribute('normal', 'vec4').xyz, wn1 = normalize(c0.mul(ng.x.div(dot(c0, c0))).add(c1.mul(ng.y.div(dot(c1, c1)))).add(c2.mul(ng.z.div(dot(c2, c2)))));
  const wn = select(n4.w.greaterThan(.5), vec3(-.57, .64, .51), wn1); m.positionNode = wp;  const W = varying(wp, 'vW'), NW = varying(wn, 'vNW'), col = varying(attribute('col', 'vec4'), 'vCol'), inst = varying(ii, 'vInst'); m.normalNode = normalize(T.cameraViewMatrix.mul(vec4(NW, 0)).xyz);
  const kind = floor(col.w.mul(255).add(.5)), lit = uniform(.15), cu = k => vec3(C[k].r, C[k].g, C[k].b);
  const full = Fn(() => {
    const base = col.rgb.mul(col.rgb).toVar(), n = normalize(NW), t = normalize(vec3(n.z.negate(), .0001, n.x)), u = dot(W, t), v = W.y, tint = select(col.x.add(col.y).add(col.z).greaterThan(0), base, inst.rgb.mul(select(kind.greaterThan(7.5), .85, select(kind.greaterThan(2.5), .8, 1)))).toVar(), glow = float(0).toVar();
    // cell size of the drawing by kind; the pixel size must be taken outside the branches
    const z = select(kind.lessThan(1.5), vec2(.24, .085), select(kind.lessThan(2.5), vec2(2.6, .17), select(kind.lessThan(3.5), vec2(.19, .17), select(kind.lessThan(8.5), vec2(.30, 1), select(kind.lessThan(9.5), vec2(1.15, 1.15), select(kind.lessThan(10.5), vec2(.52, .26), vec2(.30, 1))))))).toVar(), flat = kind.greaterThan(8.5).and(kind.lessThan(10.5)), uv = select(flat, W.xz, vec2(u, v)).toVar(), fw = max(fwidth(uv), vec2(.0001)).toVar(), P = uv.div(z).toVar(), px = max(fw.x, fw.y).toVar();
    const side = abs(n.y).lessThan(.5), row = floor(P.y).toVar(), tone = k => select(k.lessThan(.16), .955, select(k.greaterThan(.86), 1.035, 1));
    If(kind.greaterThan(15.5), () => {                                    // roof slates
        If(n.y.greaterThan(.2), () => { const sd = kind.sub(16).div(239), x = P.x.add(sd.mul(61)), c = floor(x), f = x.sub(c).mul(z.x), near = float(1).sub(smoothstep(.05, .14, fw.x)); base.mulAssign(mix(float(1), tone(h21(vec2(c, kind).add(7))), near)); base.mulAssign(float(1).sub(ln(min(f, z.x.sub(f)), float(.006), fw.x).mul(near).mul(.38))); }); })
      .ElseIf(kind.greaterThan(10.5), () => { base.assign(select(inst.r.greaterThan(max(inst.g, inst.b)), base, cu('red'))); })   // shop front: green under warm walls, red under green and blue ones
      .ElseIf(kind.greaterThan(8.5), () => { If(side.not(), () => {           // paving stones / cobbles of the road
        const rd = kind.greaterThan(9.5), x = P.x.add(select(rd, row.mod(2).mul(.5), 0)), c = floor(x), f = vec2(x.sub(c), P.y.sub(row)).mul(z), near = float(1).sub(smoothstep(.06, .2, px.div(z.y).mul(.5))), l = max(ln(min(f.x, z.x.sub(f.x)), float(.006), px), ln(min(f.y, z.y.sub(f.y)), float(.006), px));
        base.mulAssign(mix(float(1), select(h21(vec2(c, row)).lessThan(.2), .965, 1), near)); base.mulAssign(float(1).sub(l.mul(near).mul(select(rd, .26, .36)))); }); })
      .ElseIf(kind.greaterThan(7.5), () => { base.assign(tint); })
      .ElseIf(kind.greaterThan(6.5), () => {})
      .ElseIf(kind.greaterThan(5.5), () => { glow.assign(1); })
      .ElseIf(kind.greaterThan(4.5), () => {                              // painted window
        // the street across is mirrored in it: dark roofs below, blue sky above; warm light in shop windows
        const h = fract(col.x.add(inst.w)), on = step(h, select(v.lessThan(3.7), .75, lit)), y = select(v.lessThan(3.7), v.sub(.6).div(3), fract(v.sub(4.2).div(3.2))), tri = k => abs(fract(k).sub(.5)).mul(2), r = tri(u.mul(.31).add(h.mul(3))).mul(.34).add(tri(u.mul(1.13).add(h)).mul(.1)).add(.3), up = smoothstep(-.004, .004, y.sub(r));
        base.assign(mix(cu('glass'), mix(cu('glass_hi'), cu('glass_lit'), on), up)); glow.assign(up.mul(on).mul(.12)); })
      .ElseIf(kind.greaterThan(2.5), () => {                              // round shingles
        base.assign(tint); If(side, () => { const o = row.mod(2).mul(.5).toVar(), c = vec2(floor(P.x.add(o)), row).toVar(), f = P.add(vec2(o, 0)).sub(c).mul(z).toVar(), r = z.x.mul(.5), a = f.x.sub(r), e = r.sub(sqrt(max(0, r.mul(r).sub(a.mul(a))))).mul(.8).toVar(), l = float(0).toVar();
          If(f.y.lessThan(e), () => { l.assign(ln(e.sub(f.y), float(.013), px)); row.subAssign(1); o.assign(row.mod(2).mul(.5)); c.assign(vec2(floor(P.x.add(o)), row)); }).Else(() => { l.assign(ln(min(f.x, z.x.sub(f.x)), float(.003), px)); });
          const near = float(1).sub(smoothstep(.05, .14, px)); base.mulAssign(mix(float(1), tone(h21(c.add(7))), near)); base.mulAssign(float(1).sub(l.mul(near).mul(.34))); }); })
      .ElseIf(kind.greaterThan(1.5), () => {                              // boards
        base.assign(tint); If(side, () => { const x = P.x.add(h21(vec2(row, 3)).mul(7)), c = floor(x), f = vec2(x.sub(c), P.y.sub(row)).mul(z), l = max(ln(min(f.x, z.x.sub(f.x)), float(.003), px).mul(.3), ln(f.y, float(.011), px)), near = float(1).sub(smoothstep(.04, .13, px)); base.mulAssign(mix(float(1), tone(h21(vec2(c, row).add(7))), near)); base.mulAssign(vec3(1).sub(vec3(.42, .5, .5).mul(l.mul(near)))); }); })
      .ElseIf(kind.greaterThan(.5), () => {                               // bricks
        If(side, () => { const x = P.x.add(row.mod(2).mul(.5)), c = floor(x), f = vec2(x.sub(c), P.y.sub(row)).mul(z), l = max(ln(min(f.x, z.x.sub(f.x)), float(.005), px), ln(min(f.y, z.y.sub(f.y)), float(.005), px)), near = float(1).sub(smoothstep(.028, .08, px)), b0 = base.toVar(); base.mulAssign(mix(float(1), tone(h21(vec2(c, row).add(7))), near)); base.assign(mix(base, mix(b0, vec3(.80, .66, .50), .42), l.mul(near))); }); });
    return vec4(base, glow); });
  const F = full().toVar(); m.colorNode = F.rgb; m.emissiveNode = F.rgb.mul(F.w); m.fog = true;
  // second output for the ink: view normal and distance; leaves are written empty, so they get only their own outer line
  const d = T.positionView.z.negate(), q = floor(d.mul(8)).div(8), nv = T.normalView;
  m.mrtNode = T.mrt({ nd: select(kind.greaterThan(6.5).and(kind.lessThan(7.5)), vec4(0), vec4(nv.xy, q, d.sub(q))) });
  m.userData.lit = lit; return m;
};
export const inkPipeline = (R, scene, cam, o) => {
  const pass = T.pass(scene, cam, { samples: o.samples }), px = uniform(new THREE.Vector2(1, 1)), on = uniform(1), thick = uniform(1); pass.setMRT(T.mrt({ output: T.output, nd: vec4(0) }));
  const c = pass.getTextureNode('output'), nd = pass.getTextureNode('nd'), uv = T.uv();
  const g4 = Fn(([u]) => { const t = nd.sample(u).toVar(), d = t.z.add(t.w); return select(d.lessThan(.05), vec4(0, 0, 1, 1 / 1500), vec4(t.xy, sqrt(max(0, float(1).sub(dot(t.xy, t.xy)))), float(1).div(max(d, .05)))); });
  // x = outline of a shape (only on the nearer side, so it stays thin), y = inner edge (corners, frames): that one is only a darker tone of the surface
  const pr = Fn(([a, l, r]) => { const m = max(a.w, max(l.w, r.w)), dist = float(1).div(m), s = max(a.w.mul(2).sub(l.w).sub(r.w), 0).div(m), g = max(float(1).sub(dot(a.xyz, l.xyz)), float(1).sub(dot(a.xyz, r.xyz)));
    return vec2(smoothstep(.03, .12, s).mul(smoothstep(330, 60, dist)), max(smoothstep(.004, .012, s), smoothstep(.2, .55, g).mul(.8)).mul(smoothstep(80, 20, dist))); });
  const out = Fn(() => { const a = g4(uv).toVar(), o = thick.mul(mix(1.1, .7, smoothstep(10, 90, float(1).div(a.w)))).toVar(), x = vec2(px.x.mul(o), 0), y = vec2(0, px.y.mul(o)), e = max(pr(a, g4(uv.sub(x)), g4(uv.add(x))), pr(a, g4(uv.sub(y)), g4(uv.add(y)))).toVar(), q = c.sample(uv).rgb.toVar();
    q.assign(mix(q, q.mul(vec3(.34, .33, .38)), e.y.mul(.75).mul(on))); return vec4(mix(q, q.mul(q).mul(.2).add(vec3(.010, .009, .012)), e.x.mul(.85).mul(on)), 1); });
  // Smoothing over time. Parts thinner than a pixel (shutters, window bars, outlines) blink when the camera turns, so every picture is moved by a part of a pixel
  // and mixed into the previous one, which is first shifted to where the camera looks now. Nothing in the city moves, so depth and the two cameras are enough.
  const rt = () => { const t = new THREE.RenderTarget(1, 1, { type: THREE.HalfFloatType, depthBuffer: false }); t.texture.generateMipmaps = false; return t; }, A = rt(), HI = [rt(), rt()], pipe = n => { const P = new THREE.RenderPipeline(R); P.outputColorTransform = false; P.outputNode = n; return P; };
  const re = uniform(new THREE.Matrix4()), ray = uniform(new THREE.Vector2(1, 1)), mixK = uniform(1), loose = uniform(0), gam = uniform(1.5), box = uniform(1), tune = { mix: .1, gam, box }, hpx = uniform(new THREE.Vector2(1, 1)), nf = uniform(new THREE.Vector2(.5, 2600)), dep = pass.getTextureNode('depth'), cur = T.texture(A.texture), ALL = [[-1, -1], [0, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [0, 1], [1, 1]];
  const resolve = old => { const hist = T.texture(old.texture); return Fn(() => {
    const c0 = cur.sample(uv).rgb.toVar(), lo = c0.toVar(), hi = c0.toVar(), m1 = c0.toVar(), m2 = c0.mul(c0).toVar(), z = dep.sample(uv).r.toVar();
    for (const [x, y] of ALL) { const q = uv.add(px.mul(vec2(x, y))), k = cur.sample(q).rgb.toVar(); lo.assign(min(lo, k)); hi.assign(max(hi, k)); m1.addAssign(k); m2.addAssign(k.mul(k)); if (x && y) z.assign(min(z, dep.sample(q).r)); }
    const d = T.perspectiveDepthToViewZ(z, nf.x, nf.y).negate(), v = vec3(uv.x.mul(2).sub(1).mul(ray.x), float(1).sub(uv.y.mul(2)).mul(ray.y), -1).mul(d), p = re.mul(vec4(v, 1)).toVar(), u = vec2(p.x.div(p.w).mul(.5).add(.5), float(.5).sub(p.y.div(p.w).mul(.5))).toVar();
    // sharp (Catmull-Rom) reading of the previous picture, otherwise it gets softer with every turn
    const s = u.div(hpx), b = floor(s.sub(.5)).add(.5).toVar(), f = s.sub(b).toVar(), w0 = f.mul(f.mul(f.mul(-.5).add(1)).sub(.5)), w1 = f.mul(f).mul(f.mul(1.5).sub(2.5)).add(1), w2 = f.mul(f.mul(f.mul(-1.5).add(2)).add(.5)), w3 = f.mul(f).mul(f.mul(.5).sub(.5)), w12 = w1.add(w2).toVar();
    const a = b.sub(1).mul(hpx).toVar(), c = b.add(w2.div(w12)).mul(hpx).toVar(), e = b.add(2).mul(hpx).toVar(), W0 = w0.toVar(), W3 = w3.toVar(), h = hist.sample(c).rgb.mul(w12.x.mul(w12.y)).toVar(), sum = w12.x.mul(w12.y).toVar();
    for (const [q, w] of [[vec2(c.x, a.y), w12.x.mul(W0.y)], [vec2(a.x, c.y), W0.x.mul(w12.y)], [vec2(e.x, c.y), W3.x.mul(w12.y)], [vec2(c.x, e.y), w12.x.mul(W3.y)]]) { h.addAssign(hist.sample(q).rgb.mul(w)); sum.addAssign(w); }
    h.assign(max(h.div(sum), 0)); const mean = m1.div(9), sd = sqrt(max(m2.div(9).sub(mean.mul(mean)), 0)).mul(gam), hc = T.clamp(h, mix(mean.sub(sd), max(lo, mean.sub(sd)), box), mix(mean.add(sd), min(hi, mean.add(sd)), box));   // a colour that is nowhere around is old: something else was here
    const out1 = u.x.lessThan(0).or(u.y.lessThan(0)).or(u.x.greaterThan(1)).or(u.y.greaterThan(1)).or(p.w.lessThanEqual(0));
    return vec4(mix(mix(hc, h, loose), c0, select(out1, 1, mixK)), 1); })(); };
  const PI = pipe(out()), PR = HI.map(resolve).map(pipe), PO = HI.map(t => pipe(T.renderOutput(T.texture(t.texture).sample(uv)))), VP = new THREE.Matrix4(), M = new THREE.Matrix4(), hal = (i, b) => { let f = 1, r = 0; while (i) { f /= b; r += f * (i % b); i = Math.floor(i / b); } return r; }; let n = 0, k = 0, seen = false;
  // still = how many pictures the camera has not moved: then the pictures are simply averaged
  const render = (w, h, still, dpr) => { thick.value = dpr; n = n % 16 + 1; const jx = hal(n, 2) - .5, jy = hal(n, 3) - .5, old = HI[k], now = HI[1 - k]; cam.clearViewOffset(); cam.updateMatrixWorld(); M.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse); re.value.multiplyMatrices(VP, cam.matrixWorld); VP.copy(M);
    ray.value.set(Math.tan(cam.fov * Math.PI / 360) * cam.aspect, Math.tan(cam.fov * Math.PI / 360)); nf.value.set(cam.near, cam.far); px.value.set(1 / w, 1 / h); hpx.value.set(1 / old.width, 1 / old.height); A.setSize(w, h); now.setSize(w, h); mixK.value = seen ? Math.max(1 / 32, still > 8 ? 1 / (still - 3) : still ? Math.max(tune.mix, .15) : tune.mix) : 1; loose.value = still > 8 ? 1 : 0;
    cam.setViewOffset(w, h, jx, jy, w, h); R.setRenderTarget(A); PI.render(); cam.clearViewOffset(); R.setRenderTarget(now); PR[k].render(); R.setRenderTarget(null); PO[1 - k].render(); k = 1 - k; seen = true; };
  return { px, on, pass, tune, render, reset: () => { seen = false; } };
};
// heaps of flat discs far away (view.js clouds), one draw
export const clouds = () => {
  let s = 5; const r = () => (s = s * 48271 % 2147483647) / 2147483647, P = [], K = [], cols = ['b4d3ec', 'd9e9f5', 'fbfaf2'].map(c => new THREE.Color('#' + c));
  for (let i = 0; i < 15; i++) { const a = i / 15 * 6.283 + r() * .25, el = .05 + r() * .16, w = 14 + r() * 16, puffs = []; for (let j = 0; j < 13; j++) { const u = r() * 2 - 1, k = 1 - u * u; puffs.push([u * w, r() * k * w * .42, w * (.12 + .2 * k * r() + .06)]); }
    cols.forEach((c, l) => puffs.forEach(([x, y, q]) => { const R0 = 182 - l * 1.5, q2 = q * [1, .93, .74][l], x2 = x - l * w * .012, y2 = y + [-.07, 0, .09][l] * w, N = 14, pt = (px, py) => { const b = a + px / R0; return [Math.cos(b) * R0, el * R0 + py, Math.sin(b) * R0]; };
      for (let j = 0; j < N; j++) { const t = j / N * 6.2832, v = (j + 1) / N * 6.2832; P.push(...pt(x2, y2), ...pt(x2 + Math.cos(t) * q2, y2 + Math.sin(t) * q2), ...pt(x2 + Math.cos(v) * q2, y2 + Math.sin(v) * q2)); for (let e = 0; e < 3; e++) K.push(c.r, c.g, c.b); } })); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(K, 3)); g.scale(8, 8, 8);
  const m = new THREE.Mesh(g, new THREE.MeshBasicNodeMaterial({ vertexColors: true, side: THREE.DoubleSide, fog: false })); m.frustumCulled = false; return m; };
export const skyNode = () => Fn(() => { const y = normalize(T.positionWorldDirection).y, c = mix(vec3(.72, .89, .95), vec3(.42, .74, .93), smoothstep(0, .16, y)).toVar(); c.assign(mix(c, vec3(.14, .50, .83), smoothstep(.12, .6, y))); c.assign(mix(c, vec3(.07, .36, .70), smoothstep(.5, 1, y))); return c.pow(vec3(2.2)); })();
