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
  // the girl (hero.js) is the only thing that moves: her pixels have alpha 0. her = {on, mov = she moved since the last picture, feet = places under her shoes, cur / prev = where her chest is now and was}
  const her = { on: uniform(0), mov: uniform(0), feet: T.uniformArray([new THREE.Vector4(), new THREE.Vector4()], 'vec4'), cur: new THREE.Matrix4(), prev: new THREE.Matrix4() }, cw = uniform(new THREE.Matrix4()), hw = uniform(1);   // hw = width of her outline in pixels at 1 m: it belongs to her body, so it gets thinner (under one pixel paler) with the distance
  const g4 = Fn(([u]) => { const t = nd.sample(u).toVar(), d = t.z.add(t.w); return select(d.lessThan(.05), vec4(0, 0, 1, 1 / 1500), vec4(t.xy, sqrt(max(0, float(1).sub(dot(t.xy, t.xy)))), float(1).div(max(d, .05)))); });
  // x = outline of a shape (only on the nearer side, so it stays thin), y = inner edge (corners, frames): that one is only a darker tone of the surface
  const pr = Fn(([a, l, r]) => { const m = max(a.w, max(l.w, r.w)), dist = float(1).div(m), s = max(a.w.mul(2).sub(l.w).sub(r.w), 0).div(m), g = max(float(1).sub(dot(a.xyz, l.xyz)), float(1).sub(dot(a.xyz, r.xyz)));
    return vec2(smoothstep(.03, .12, s).mul(smoothstep(330, 60, dist)), max(smoothstep(.004, .012, s), smoothstep(.2, .55, g).mul(.8)).mul(smoothstep(80, 20, dist))); });
  const out = Fn(() => { const a = g4(uv).toVar(), s0 = c.sample(uv).toVar(), q = s0.rgb.toVar(), w = hw.mul(a.w).mul(mix(1, 1.25, smoothstep(.3, .55, a.w))), o = select(s0.a.lessThan(.5), T.clamp(w, 1, 2.6), thick.mul(mix(1.1, .7, smoothstep(10, 90, float(1).div(a.w))))).toVar(), x = vec2(px.x.mul(o), 0), y = vec2(0, px.y.mul(o));
    const near = u => { const t = g4(u).toVar(); If(her.on.greaterThan(.5), () => { t.assign(select(s0.a.greaterThan(.5).and(c.sample(u).a.lessThan(.5)), a, t)); }); return t; };   // what stands behind her gets no line because of her: her own is enough
    const e = max(pr(a, near(uv.sub(x)), near(uv.add(x))), pr(a, near(uv.sub(y)), near(uv.add(y)))).toVar(); e.mulAssign(select(s0.a.lessThan(.5), T.clamp(w, 0, 1), 1));
    If(her.on.greaterThan(.5), () => { const p = cw.mul(vec4(vec3(uv.x.mul(2).sub(1).mul(ray.x), float(1).sub(uv.y.mul(2)).mul(ray.y), -1).div(a.w), 1)).xyz.toVar(), k = i => { const f = her.feet.element(i); return float(1).sub(smoothstep(.07, .21, T.length(p.sub(f.xyz).mul(vec3(1, 2.5, 1))))).mul(f.w); }; q.mulAssign(float(1).sub(max(k(0), k(1)).mul(.42).mul(s0.a))); });   // darker right under the shoes
    q.assign(mix(q, q.mul(vec3(.34, .33, .38)), e.y.mul(.75).mul(on))); return vec4(mix(q, q.mul(q).mul(.2).add(vec3(.010, .009, .012)), e.x.mul(.85).mul(on)), s0.a); });
  // Smoothing over time. Parts thinner than a pixel (shutters, window bars, outlines) blink when the camera turns, so every picture is moved by a part of a pixel
  // and mixed into the previous one, which is first shifted to where the camera looks now. Nothing in the city moves, so depth and the two cameras are enough.
  const rt = () => { const t = new THREE.RenderTarget(1, 1, { type: THREE.HalfFloatType, depthBuffer: false }); t.texture.generateMipmaps = false; return t; }, A = rt(), HI = [rt(), rt()], pipe = n => { const P = new THREE.RenderPipeline(R); P.outputColorTransform = false; P.outputNode = n; return P; };
  const re = uniform(new THREE.Matrix4()), ray = uniform(new THREE.Vector2(1, 1)), mixK = uniform(1), loose = uniform(0), gam = uniform(1.5), box = uniform(1), tune = { mix: .1, gam, box, her: .0045 }, hpx = uniform(new THREE.Vector2(1, 1)), cy = uniform(new THREE.Vector4()), wet = uniform(-1e6), nf = uniform(new THREE.Vector2(.5, 2600)), dep = pass.getTextureNode('depth'), cur = T.texture(A.texture), reH = uniform(new THREE.Matrix4()), ALL = [[-1, -1], [0, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [0, 1], [1, 1]];
  const resolve = old => { const hist = T.texture(old.texture); return Fn(() => {
    const c4 = cur.sample(uv).toVar(), c0 = c4.rgb.toVar(), some = c4.a.toVar(), all = c4.a.toVar(), mk = c4.a.toVar(), lo = c0.toVar(), hi = c0.toVar(), m1 = c0.toVar(), m2 = c0.mul(c0).toVar(), z = dep.sample(uv).r.toVar();
    for (const [x, y] of ALL) { const q = uv.add(px.mul(vec2(x, y))), k4 = cur.sample(q).toVar(), k = k4.rgb.toVar(); some.assign(min(some, k4.a)); all.assign(max(all, k4.a)); lo.assign(min(lo, k)); hi.assign(max(hi, k)); m1.addAssign(k); m2.addAssign(k.mul(k)); if (x && y) { const dq = dep.sample(q).r.toVar(); mk.assign(select(dq.lessThan(z), k4.a, mk)); z.assign(min(z, dq)); } }
    const d = T.perspectiveDepthToViewZ(z, nf.x, nf.y).negate(), v = vec3(uv.x.mul(2).sub(1).mul(ray.x), float(1).sub(uv.y.mul(2)).mul(ray.y), -1).mul(d), p = select(mk.lessThan(.5), reH.mul(vec4(v, 1)), re.mul(vec4(v, 1))).toVar(), u = vec2(p.x.div(p.w).mul(.5).add(.5), float(.5).sub(p.y.div(p.w).mul(.5))).toVar();
    // sharp (Catmull-Rom) reading of the previous picture, otherwise it gets softer with every turn
    const s = u.div(hpx), b = floor(s.sub(.5)).add(.5).toVar(), f = s.sub(b).toVar(), w0 = f.mul(f.mul(f.mul(-.5).add(1)).sub(.5)), w1 = f.mul(f).mul(f.mul(1.5).sub(2.5)).add(1), w2 = f.mul(f.mul(f.mul(-1.5).add(2)).add(.5)), w3 = f.mul(f).mul(f.mul(.5).sub(.5)), w12 = w1.add(w2).toVar();
    const a = b.sub(1).mul(hpx).toVar(), c = b.add(w2.div(w12)).mul(hpx).toVar(), e = b.add(2).mul(hpx).toVar(), W0 = w0.toVar(), W3 = w3.toVar(), h4 = hist.sample(c).toVar(), h = h4.rgb.mul(w12.x.mul(w12.y)).toVar(), sum = w12.x.mul(w12.y).toVar();
    for (const [q, w] of [[vec2(c.x, a.y), w12.x.mul(W0.y)], [vec2(a.x, c.y), W0.x.mul(w12.y)], [vec2(e.x, c.y), W3.x.mul(w12.y)], [vec2(c.x, e.y), w12.x.mul(W3.y)]]) { h.addAssign(hist.sample(q).rgb.mul(w)); sum.addAssign(w); }
    h.assign(max(h.div(sum), 0)); const mean = m1.div(9), sd = sqrt(max(m2.div(9).sub(mean.mul(mean)), 0)).mul(gam), hc = T.clamp(h, mix(mean.sub(sd), max(lo, mean.sub(sd)), box), mix(mean.add(sd), min(hi, mean.add(sd)), box));   // a colour that is nowhere around is old: something else was here
    // she moved away from here, or came here: the old picture shows something else
    const gone = her.on.mul(max(step(.5, some).mul(step(h4.a, .5)), step(all, .5).mul(step(.5, h4.a)))), dry = step(wet, dot(cy, vec4(v, 1))).mul(mix(1, some, her.mov)).toVar();
    const out1 = u.x.lessThan(0).or(u.y.lessThan(0)).or(u.x.greaterThan(1)).or(u.y.greaterThan(1)).or(p.w.lessThanEqual(0));
    return vec4(mix(mix(hc, h, loose.mul(dry)), c0, select(out1, 1, max(gone, max(mixK, float(1).sub(dry).mul(.22))))), some); })(); };
  const PI = pipe(out()), PR = HI.map(resolve).map(pipe), PO = HI.map(t => pipe(T.renderOutput(vec4(T.texture(t.texture).sample(uv).rgb, 1)))), MH = new THREE.Matrix4(), MI = new THREE.Matrix4(), VP = new THREE.Matrix4(), M = new THREE.Matrix4(), hal = (i, b) => { let f = 1, r = 0; while (i) { f /= b; r += f * (i % b); i = Math.floor(i / b); } return r; }; let n = 0, k = 0, seen = false;
  // still = how many pictures the camera has not moved: then the pictures are simply averaged
  const render = (w, h, still, dpr) => { thick.value = dpr; n = n % 16 + 1; const jx = hal(n, 2) - .5, jy = hal(n, 3) - .5, old = HI[k], now = HI[1 - k]; cam.clearViewOffset(); cam.updateMatrixWorld(); M.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse); re.value.multiplyMatrices(VP, cam.matrixWorld); MH.copy(her.prev).multiply(MI.copy(her.cur).invert()).multiply(cam.matrixWorld); reH.value.multiplyMatrices(VP, MH); her.prev.copy(her.cur); cw.value.copy(cam.matrixWorld); VP.copy(M); { const e = cam.matrixWorld.elements; cy.value.set(e[1], e[5], e[9], e[13]); }
    ray.value.set(Math.tan(cam.fov * Math.PI / 360) * cam.aspect, Math.tan(cam.fov * Math.PI / 360)); hw.value = tune.her * h / 2 / ray.value.y; nf.value.set(cam.near, cam.far); px.value.set(1 / w, 1 / h); hpx.value.set(1 / old.width, 1 / old.height); A.setSize(w, h); now.setSize(w, h); mixK.value = seen ? Math.max(1 / 32, still > 8 ? 1 / (still - 3) : still ? Math.max(tune.mix, .15) : tune.mix) : 1; loose.value = still > 8 ? 1 : 0;
    cam.setViewOffset(w, h, jx, jy, w, h); R.setRenderTarget(A); PI.render(); cam.clearViewOffset(); R.setRenderTarget(now); PR[k].render(); R.setRenderTarget(null); PO[1 - k].render(); k = 1 - k; seen = true; };
  return { px, on, pass, tune, wet, her, render, reset: () => { seen = false; } };
};
// ---- the walking girl (hero.js). Her shadow: she is drawn from below, against the sun, into a small picture (r = she is here, g = how far along the sun her far side is).
// Whatever reads the shadow map of the houses reads this picture too, so her shadow lies on roads, kerbs, walls and grass and never twice; the big shadow map stays as it is.
export const heroShadow = (sun, sx, sy, res) => { const rt = new THREE.RenderTarget(res, res, { samples: 4 }), at = uniform(new THREE.Vector4()), sunny = uniform(1), own = uniform(0).onObjectUpdate(({ object }) => object.userData.her ? 1 : 0), Z = 2.8, cam = new THREE.OrthographicCamera(-Z / 2, Z / 2, Z / 2, -Z / 2, .1, 8), v = a => vec3(a.x, a.y, a.z), along = p => dot(p.sub(at.xyz), v(sun)).div(Z).add(.5); rt.texture.generateMipmaps = false; cam.up.copy(sy);
  const filter = ({ depthTexture, shadowCoord, shadow, depthLayer }) => { const s = T.PCFShadowFilter({ depthTexture, shadowCoord, shadow, depthLayer }).toVar(); If(at.w.sub(own).greaterThan(.5), () => {   // not on herself
       const p = T.positionWorld, q = p.sub(at.xyz), t = T.texture(rt.texture, vec2(float(.5).sub(dot(q, v(sx)).div(Z)), float(.5).sub(dot(q, v(sy)).div(Z)))).level(0).toVar(); s.mulAssign(select(along(p).lessThan(t.y.div(max(t.x, .01)).sub(.012)), float(1).sub(smoothstep(.2, .8, t.x)), 1)); }); return s; }; filter.id = 1;
  return { rt, cam, filter, along, sunny, aim: (x, y, z) => { at.value.set(x, y, z, 1); cam.position.set(x, y, z).addScaledVector(sun, -4); cam.lookAt(x, y, z); cam.updateMatrixWorld(); } }; };
// two flat tones: her colour in the sun, the drawn shade on the other side. sunny = 0 when she stands in the shadow of a house: then all of her gets cooler and darker, slowly and without an edge
class HeroLight extends THREE.LightingModel {
  constructor(a, b, f, sunny) { super(); Object.assign(this, { a, b, f, sunny }); }
  direct({ lightDirection, lightColor, reflectedLight }) { const d = dot(T.normalView, lightDirection).toVar(), w = T.clamp(fwidth(d), .004, .05), k = smoothstep(w.negate(), w, d.sub(.08)).mul(this.f).toVar(), up = smoothstep(.05, .12, T.normalWorld.y.sub(.25)).mul(this.f);
    reflectedLight.directDiffuse.addAssign(mix(mix(this.b, this.a, up.mul(.45).mul(float(1).sub(this.sunny))).mul(mix(vec3(.76, .77, .94), vec3(1), this.sunny)), this.a, k.mul(smoothstep(.32, .68, lightColor.r.div(.845 * Math.PI))))); }
}
class HeroToon extends THREE.MeshToonNodeMaterial { setupLightingModel() { return new HeroLight(this.cl, this.cs, float(T.frontFacing), this.sunny); } }
export const heroMaterials = (bones, hs) => {
  const rows = T.uniformArray([...Array(bones * 3)].map(() => new THREE.Vector4()), 'vec4'), vN = T.varyingProperty('vec3', 'vHN'), skin = () => Fn(() => { const j = attribute('joint', 'vec4').mul(255).add(.5).toInt().mul(3).toVar(), w = attribute('weight', 'vec4').toVar(), row = k => rows.element(j.x.add(k)).mul(w.x).add(rows.element(j.y.add(k)).mul(w.y)).add(rows.element(j.z.add(k)).mul(w.z)).add(rows.element(j.w.add(k)).mul(w.w)).toVar(), a = row(0), b = row(1), c = row(2), p = vec4(T.positionGeometry, 1), n = attribute('normal', 'vec4').xyz; vN.assign(vec3(dot(a.xyz, n), dot(b.xyz, n), dot(c.xyz, n))); return vec3(dot(a, p), dot(b, p), dot(c, p)); })();
  const mat = new HeroToon(), mask = new THREE.MeshBasicNodeMaterial({ side: THREE.DoubleSide, fog: false }), cv = (k, n) => { const c = varying(attribute(k, 'vec4'), n).rgb; return c.mul(c); }, d = T.positionView.z.negate(), q = floor(d.mul(8)).div(8), n = normalize(T.cameraViewMatrix.mul(vec4(vN, 0)).xyz);
  mat.side = THREE.DoubleSide; mat.cl = cv('cl', 'vHL'); mat.cs = cv('cs', 'vHS'); mat.sunny = hs.sunny; mat.positionNode = skin(); mat.normalNode = select(T.frontFacing, n, n.negate()); mat.colorNode = vec3(1); mat.outputNode = vec4(T.output.rgb, 0); mat.mrtNode = T.mrt({ nd: vec4(0, 0, q, d.sub(q)) });
  mask.positionNode = skin(); mask.colorNode = vec4(1, hs.along(T.positionWorld), 0, 1); return { mat, mask, rows }; };
// clouds of nature.js: painted from the back to the front, no depth, so they stay behind everything
export const clouds = sun => { const m = new THREE.Mesh(Nature.clouds(1800, sun), new THREE.MeshBasicNodeMaterial({ vertexColors: true, side: THREE.DoubleSide, fog: false, depthWrite: false })); m.frustumCulled = false; m.renderOrder = -1; return m; };
// ---- the meadow: ground and plants. fog = the uniforms of city.js {c, a, b}; the grass takes less haze, it stays green up to the horizon
const vn = Fn(([p]) => { const i = floor(p).toVar(), f = fract(p).toVar(), u = f.mul(f).mul(f.mul(-2).add(3)); return mix(mix(h21(i), h21(i.add(vec2(1, 0))), u.x), mix(h21(i.add(vec2(0, 1))), h21(i.add(vec2(1, 1))), u.x), u.y); });
const NC = k => { const c = new THREE.Color('#' + Nature.COL[k]); return vec3(c.r, c.g, c.b); };
const IC = h => { const c = new THREE.Color('#' + h); return vec3(c.r, c.g, c.b); };
// colour of the meadow at a place: long stripes along the wind with a toothed edge (tips of grass) + shadows of clouds; px = metres per pixel
const meadow = Fn(([p, px]) => { const a = p.x.mul(Nature.WIND[0]).add(p.y.mul(Nature.WIND[1])), b = p.y.mul(Nature.WIND[0]).sub(p.x.mul(Nature.WIND[1])), near = float(1).sub(smoothstep(.03, .16, px)), k = b.mul(3.1).add(vn(p.mul(.9)).mul(1.3)), tooth = abs(fract(k).sub(.5)).mul(2).mul(h21(vec2(floor(k.sub(.5)), 3)).mul(.6).add(.4)).sub(.4).mul(near);
  const n = vn(vec2(a.div(30), b.div(11))).mul(.58).add(vn(vec2(a.div(10), b.div(3.6)).add(9)).mul(.28)).add(vn(vec2(a.div(3), b.div(1.2)).add(31)).mul(.14)).add(tooth.mul(.03)).toVar(), s = vn(vec2(a.div(75), b.div(30)).add(77)).mul(.72).add(vn(vec2(a.div(15), b.div(6)).add(5)).mul(.28)).add(tooth.mul(.016)).toVar(), w = max(px.mul(.02), .003);
  const c = mix(NC('g1'), NC('g2'), smoothstep(w.negate(), w, n.sub(.44))).toVar(); c.assign(mix(c, NC('lime'), smoothstep(w.negate(), w, n.sub(.555)))); c.assign(mix(c, NC('dark'), smoothstep(w.negate(), w, s.sub(.66)).mul(.96))); return mix(c, mix(NC('g2'), NC('lime'), .3), smoothstep(.15, 1.6, px).mul(.72)); });   // calm far away
// grass has its own light: full sun = its colour, shadow = one blue-green tone (the plain light would make lime grass olive in the shade)
class GrassLight extends THREE.LightingModel {
  shade() { return mix(T.diffuseColor.rgb.mul(.3), NC('shade'), .72); }
  direct({ lightColor, reflectedLight }) { reflectedLight.directDiffuse.addAssign(T.diffuseColor.rgb.sub(this.shade()).mul(smoothstep(.32, .68, lightColor.r.div(.845 * Math.PI)))); }
  indirect(builder) { builder.context.reflectedLight.indirectDiffuse.addAssign(this.shade()); }
}
class GrassToon extends THREE.MeshToonNodeMaterial { setupLightingModel() { return new GrassLight(); } }
const meadowMat = (m, fog, d) => { m.fog = false; const f = smoothstep(fog.a, fog.b, d); m.outputNode = vec4(mix(T.output.rgb, fog.c, f.mul(f).mul(.3)), 1); return m; };
export const groundMaterial = fog => { const m = new GrassToon(), W = T.positionWorld, d = T.positionView.z.negate(), q = floor(d.mul(8)).div(8), px = max(fwidth(W.x), fwidth(W.z)); m.side = THREE.DoubleSide; m.colorNode = mix(meadow(W.xz, px), IC(Island.COL.root), varying(attribute('dk', 'float'), 'vDk')); m.mrtNode = T.mrt({ nd: vec4(normalize(T.cameraViewMatrix.mul(vec4(0, 1, 0, 0)).xyz).xy, q, d.sub(q)) }); return meadowMat(m, fog, d); };
// ---- the coast (island.js). Rock: cream in the sun, one clear blue in the shade, whatever the stone; haze only far away
class RockLight extends THREE.LightingModel {
  shade() { const c = T.diffuseColor.rgb; return select(c.b.greaterThan(c.r.mul(1.5)), c.mul(.9), c.mul(vec3(.125, .33, 1.02))); }   // what is already painted blue only gets a little darker
  direct({ lightDirection, lightColor, reflectedLight }) { const d = dot(T.normalView, lightDirection).toVar(), w = T.clamp(fwidth(d), .004, .03); reflectedLight.directDiffuse.addAssign(T.diffuseColor.rgb.sub(this.shade()).mul(smoothstep(w.negate(), w, d.sub(.06))).mul(mix(.93, 1, smoothstep(w.negate(), w, d.sub(.5)))).mul(smoothstep(.32, .68, lightColor.r.div(.845 * Math.PI)))); }
  indirect(builder) { builder.context.reflectedLight.indirectDiffuse.addAssign(this.shade()); }
}
class RockToon extends THREE.MeshToonNodeMaterial { setupLightingModel() { return new RockLight(); } }
export const rockMaterial = haze => { const m = new RockToon(), d = T.positionView.z.negate(), q = floor(d.mul(8)).div(8); m.vertexColors = true; m.fog = false; m.outputNode = vec4(mix(T.output.rgb, haze, smoothstep(250, 1900, d).mul(.7)), 1); m.mrtNode = T.mrt({ nd: vec4(T.normalView.xy, q, d.sub(q)) }); return m; };
// Sea: turquoise at the shore to deep blue, flat streaks, lace of foam at the rocks, crests of waves along the shore, glitter towards the sun. It stands still like the rest.  isl = uniformArray of small islands (x, z, radius)
export const seaMaterial = (isl, sun) => { const m = new THREE.MeshBasicNodeMaterial(), sd0 = varying(attribute('sd', 'float'), 'vSd'), su = varying(attribute('su', 'float'), 'vSu'), per = uniform(1000), tm = uniform(0), S = Island.COL, d = T.positionView.z.negate(), q = floor(d.mul(8)).div(8); m.fog = false; m.per = per; m.time = tm;
  m.colorNode = Fn(() => { const W = T.positionWorld, p = W.xz.toVar(), px = max(fwidth(p.x), fwidth(p.y)).toVar(), sd = sd0.toVar(), aa = k => max(px.mul(k), .004); T.Loop(8, ({ i }) => { const c = isl.element(i); sd.assign(min(sd, distance(p, c.xy).sub(c.z))); });
    const a = p.x.mul(.94).add(p.y.mul(.34)), b = p.y.mul(.94).sub(p.x.mul(.34)), n1 = vn(vec2(a.div(46), b.div(9))).toVar(), n2 = vn(vec2(a.div(15).add(tm.mul(.035)), b.div(2.6).add(tm.mul(.11))).add(17)).toVar(), s = sd.mul(n1.mul(.5).add(.78)).add(n2.mul(7)).toVar(); sd.addAssign(T.sin(tm.mul(.75).add(n1.mul(9))).mul(1.1));   // the water comes to the rocks and goes back
    const c = mix(IC(S.t1), IC(S.t2), smoothstep(9, 38, s)).toVar(); c.assign(mix(c, IC(S.t3), smoothstep(42, 120, s))); c.assign(mix(c, IC(S.t4), smoothstep(120, 420, s)));
    const f = n2.mul(.6).add(n1.mul(.4)).toVar(), fade = float(1).sub(smoothstep(.5, 4, px)).toVar(), w = aa(.12); c.mulAssign(mix(float(1), float(.9), smoothstep(w.negate(), w, f.sub(.57)).mul(fade))); c.mulAssign(mix(float(1), float(1.17), smoothstep(w.negate(), w, float(.36).sub(f)).mul(fade)));
    const l1 = vn(p.div(5.5).add(vn(p.div(2.4).add(tm.mul(.16))).mul(.8)).add(vec2(tm.mul(.05), tm.mul(-.03)))).toVar(), l2 = vn(p.div(2.7).add(vn(p.div(1.6).sub(tm.mul(.2))).mul(.5)).add(50)).toVar(), wl = aa(.16), foam = smoothstep(w.negate(), w, float(1.2).add(l1.mul(4.4)).sub(sd).mul(.2)).toVar();
    const lace = (n, t) => smoothstep(wl.negate(), wl, t.sub(abs(n.sub(.5)))); foam.assign(max(foam, lace(l1, float(.075).mul(float(1).sub(smoothstep(3, 17, sd)))).mul(step(.001, float(17).sub(sd))))); foam.assign(max(foam, lace(l2, float(.05).mul(float(1).sub(smoothstep(2, 9, sd)))).mul(step(.001, float(9).sub(sd)))));
    // crests: broken lines along the shore, thick in the middle and pointed at the ends, the side to the shore is bumpy
    const wob = vn(vec2(su.mul(per).div(70), 3)).sub(.5).mul(12), k = sd0.add(wob).add(tm.mul(1.7)).div(29), i = floor(k).mod(64).toVar(), y = fract(k).toVar(), x = su.mul(per).add(i.mul(41)), on = smoothstep(.52, .8, vn(vec2(x.div(40), i.mul(5.3).add(9)))).mul(smoothstep(0, .012, su)).mul(float(1).sub(smoothstep(.988, 1, su))).mul(smoothstep(13, 34, sd0)).mul(float(1).sub(smoothstep(190, 250, sd0))).toVar(), th = on.mul(.032), bump = abs(vn(vec2(x.div(3.2), i)).sub(.5)).mul(on).mul(.075), wy = aa(.03);
    foam.assign(max(foam, smoothstep(wy.negate(), wy, min(y.sub(float(.5).sub(bump)), float(.5).add(th).sub(y))).mul(step(.001, on)).mul(float(1).sub(smoothstep(1.2, 5, px))))); c.assign(mix(c, IC(S.foam), foam));
    const v = p.sub(T.cameraPosition.xz).toVar(), dd = T.length(v).toVar(), al = dot(v.div(dd), vec2(sun[0], sun[2]).div(Math.hypot(sun[0], sun[2]))), row = T.log2(dd).mul(15), ri = floor(row), lat = v.x.mul(-sun[2]).add(v.y.mul(sun[0])).div(dd).mul(34).add(h21(vec2(ri, 4)).mul(9)), li = floor(lat), g = fract(h21(vec2(li, ri)).add(tm.mul(.22))), ly = abs(fract(row).sub(.5)), lx = abs(fract(lat).sub(.5)).mul(2);
    c.assign(mix(c, IC('dff6ff'), step(g, smoothstep(.93, 1, al).mul(.5)).mul(step(ly, float(.1).mul(float(1).sub(lx)))).mul(smoothstep(90, 260, dd)))); return mix(c, IC(S.far), smoothstep(700, 2300, d)); })();
  m.mrtNode = T.mrt({ nd: vec4(normalize(T.cameraViewMatrix.mul(vec4(0, 1, 0, 0)).xyz).xy, q, d.sub(q)) }); return m; };
export const plantMaterial = (fog, range) => { const m = new GrassToon(); m.side = THREE.DoubleSide; const g = attribute('gi', 'vec4'), ca = attribute('ca', 'vec2'), cc = varying(attribute('cc', 'vec4'), 'vCC'), p = T.positionGeometry, cp = T.cameraPosition, root = vec3(g.x, -.02, g.y), CV = T.cameraViewMatrix, right = vec3(CV.element(0).element(0), CV.element(1).element(0), CV.element(2).element(0)), up = vec3(CV.element(0).element(1), CV.element(1).element(1), CV.element(2).element(1));
  const s = g.w.mul(float(1).sub(smoothstep(range.mul(.55), range, distance(root, cp).mul(fract(g.w.mul(37)).mul(.35).add(.82))))), c = T.cos(g.z), n = T.sin(g.z), W = varying(root.add(vec3(p.x.mul(c).sub(p.z.mul(n)), p.y, p.x.mul(n).add(p.z.mul(c))).add(right.mul(ca.x)).add(up.mul(ca.y)).mul(s)), 'vGW'), base = varying(meadow(g.xy, float(.02)), 'vGB');
  m.positionNode = W; m.normalNode = normalize(CV.mul(vec4(0, 1, 0, 0)).xyz); const t = cc.w, dim = float(1).sub(fract(cc.x.mul(7)).mul(.14)); m.colorNode = select(t.greaterThan(1.5), cc.rgb, mix(mix(base, mix(base, NC('root'), .75).mul(dim), smoothstep(.08, .42, t)), mix(base, NC('tip'), .8), smoothstep(.3, .8, t).mul(smoothstep(.15, .7, cc.x))));
  // for the outlines a plant is only a part of the ground behind it, so it gets none
  const d = T.positionView.z.negate(), k = cp.y.add(.02).div(max(cp.y.sub(W.y), .001)), nu = normalize(CV.mul(vec4(0, 1, 0, 0)).xyz), e = select(cp.y.sub(W.y).lessThan(.01), 1400, min(d.mul(k), 1400)), q = floor(e.mul(8)).div(8); m.mrtNode = T.mrt({ nd: vec4(nu.xy, q, e.sub(q)) }); return meadowMat(m, fog, d); };
export const skyNode = () => Fn(() => { const y = normalize(T.positionWorldDirection).y, c = mix(vec3(.56, .82, .94), vec3(.34, .71, .94), smoothstep(0, .13, y)).toVar(); c.assign(mix(c, vec3(.14, .56, .86), smoothstep(.10, .45, y))); c.assign(mix(c, vec3(.08, .43, .76), smoothstep(.4, 1, y))); return select(y.lessThan(0), IC(Island.COL.far), c.pow(vec3(2.2))); })();   // under the horizon: the end of the sea
