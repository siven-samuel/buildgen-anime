// city.js - big city: hundreds of houses, near ones from the full models, farther ones from simpler copies (city_geo.js).
//   city.html            the visitor's own street (buildings + roads of the Streets tab, saved in the browser), or the sample city when there is none
//   city.html?sample=1   the sample city: ?n=300 houses
//   city.html?embed=1    the picture under the Streets tab: street.js gives the street (setStreet) and the camera (follow)
//   city.html?walk=1     walk through it with the girl at once (hero.js; the button Walk)
// More: ?gl=1 WebGL2 instead of WebGPU  ?near= ?mid= ?far= distances in metres  ?ink=0 no outlines  ?dpr=1  ?view=sky|roof|street
import * as THREE from 'three';
import * as TSL from 'three/tsl';
import { OrbitControls } from './lib/r188/OrbitControls.js';
import { makeKit } from './city_geo.js';
import { cityMaterial, inkPipeline, skyNode, clouds, groundMaterial, plantMaterial, rockMaterial, seaMaterial, heroShadow } from './city_mat.js';
const { uniform, uniformArray } = TSL, Q = new URLSearchParams(location.search), num = (k, d) => Q.has(k) ? +Q.get(k) : d, $ = id => document.getElementById(id), say = t => { const e = $('load'); e.hidden = !t; e.textContent = t || ''; };
const TOUCH = matchMedia('(pointer: coarse)').matches, INKON = num('ink', 1), EMBED = !!num('embed', 0), CELL = 24, ROADW = 9, NEAR = 9, NEARF = 24, LV = ['mid', 'far', 'dot'], V3 = THREE.Vector3, UP = new V3(0, 1, 0);
const S = window.City = { err: [], stat: {}, lod: { near: num('near', TOUCH ? 12 : 18), mid: num('mid', TOUCH ? 38 : 60), far: num('far', TOUCH ? 110 : 190) }, ready: false, views: {} }; addEventListener('error', e => S.err.push(e.message)); addEventListener('unhandledrejection', e => { S.err.push(String(e.reason && e.reason.stack || e.reason)); say('Error: ' + e.reason); });
const WALLS = ['85aa62', 'fed556', '5ba3df', 'f7e3b8', 'e8836a', '62b09f', 'fbeed0', 'b39ad6', 'f2a950', '9fd0a8'].map(c => new THREE.Color('#' + c));
if (EMBED) document.body.classList.add('embed');

const main = async () => {
  const canvas = $('c'), R = S.R = new THREE.WebGPURenderer({ canvas, antialias: false, forceWebGL: !!num('gl', 0), powerPreference: 'high-performance' }); await R.init(); S.gpu = !!R.backend.isWebGPUBackend;
  R.toneMapping = THREE.NoToneMapping; R.shadowMap.enabled = true; R.shadowMap.type = THREE.PCFShadowMap;
  const scene = S.scene = new THREE.Scene(), cam = S.cam = new THREE.PerspectiveCamera(50, 1, .5, 2600), ctl = S.ctl = new OrbitControls(cam, canvas); ctl.maxPolarAngle = 1.54; ctl.minDistance = 3; ctl.maxDistance = 900; ctl.zoomToCursor = true; ctl.enabled = !EMBED; ctl.rotateSpeed = .35; let WK = null; if (!EMBED) window.Fly(cam, ctl, { near: true, free: () => !(WK && WK.on), min: p => !S.isl || S.isl.inside(p.x, p.z, -9) ? 1.2 : 2.5 - S.isl.H });   // arrow keys
  const SUN = new V3(-Math.cos(-.698) * Math.cos(-.733), Math.sin(.698), -Math.cos(-.698) * Math.sin(-.733)), sun = new THREE.DirectionalLight(new THREE.Color(.845, .74, .43), Math.PI), hemi = new THREE.HemisphereLight(new THREE.Color(.155, .26, .57), new THREE.Color(.17, .26, .49), Math.PI), SR = 130; scene.add(sun, sun.target, hemi);
  sun.castShadow = true; sun.shadow.mapSize.setScalar(TOUCH ? 2048 : 4096); Object.assign(sun.shadow.camera, { left: -SR, right: SR, top: SR, bottom: -SR, near: 1, far: 420 }); sun.shadow.camera.layers.set(1); sun.shadow.bias = -.0004; sun.shadow.normalBias = .06; sun.shadow.autoUpdate = false;
  const SX = new V3().crossVectors(UP, SUN).normalize(), SY = new V3().crossVectors(SUN, SX), HS = heroShadow(SUN, SX, SY, TOUCH ? 256 : 512); sun.shadow.filterNode = HS.filter;
  const CL = clouds([SUN.x, SUN.y, SUN.z]); scene.add(CL); scene.backgroundNode = skyNode(); scene.fog = new THREE.Fog(0xa4cbe0, 260, 1500);
  // the meadow (nature.js): one big ground + plants around the camera, which grow only where no road and no house is
  const FOG = { c: uniform(scene.fog.color), a: uniform(260), b: uniform(1500) }, RANGE = num('grass', TOUCH ? 18 : 42), CH = 8, range = uniform(RANGE), gnd = S.gnd = new THREE.Mesh(new THREE.BufferGeometry(), groundMaterial(FOG)); gnd.receiveShadow = true;
  // the island (island.js) fits the roads and houses with a free edge; built again only when its size changes
  const HAZE = new THREE.Color(0x8cc4e8), CIR = uniformArray([...Array(8)].map(() => new THREE.Vector3(1e6, 1e6, 0)), 'vec3'), rock = new THREE.Mesh(gnd.geometry, rockMaterial(uniform(HAZE))), sea = new THREE.Mesh(gnd.geometry, seaMaterial(CIR, [SUN.x, SUN.y, SUN.z])); for (const x of [gnd, rock, sea]) { x.frustumCulled = false; x.visible = false; scene.add(x); }
  // the sea moves on computers only (a phone would have to draw all the time); 1160 s = one round of the waves
  const MOVE = S.move = !!num('sea', TOUCH || matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 1); let seaT = 0;
  let IS = null, isKey = ''; const island = (x0, x1, z0, z1) => { const o = Island.fit(x0, x1, z0, z1, 24, { m: 24, amp: 22, H: 24, k: 1.25, isles: 8, seed: 11, sun: [SUN.x, SUN.y, SUN.z] }), k = JSON.stringify(o); if (k === isKey) return; isKey = k; IS = S.isl = Island.make(o); [[gnd, IS.top], [rock, IS.rock], [sea, IS.sea]].forEach(([x, g]) => { if (x.visible) x.geometry.dispose(); x.geometry = g; x.visible = true; }); IS.circles.forEach((c, i) => CIR.array[i].set(...c)); sea.material.per.value = IS.per; ink.wet.value = MOVE ? .4 - IS.H : -1e6;
    // a view along the sunny cliffs, from above the water
    const f0 = Math.atan2(SUN.z, SUN.x) + .85, pt = (t, d) => { const q = IS.shore(o.cx + Math.cos(t), o.cz + Math.sin(t)) + d; return [o.cx + Math.cos(t) * q, o.cz + Math.sin(t) * q]; }, c = pt(f0 + .15, 0), R0 = Math.hypot(c[0] - o.cx, c[1] - o.cz), a = pt(f0 + .15, 76), b = pt(f0 + .15 - 120 / R0, -4); S.coast = [[a[0], 5, a[1]], [b[0], -5, b[1]]]; };
  const pm = plantMaterial(FOG, range), PL = S.PL = Nature.geos().map((g0, i) => { const g = new THREE.InstancedBufferGeometry(), cap = Math.ceil(RANGE * RANGE * [2.6, 2.6, 2.2, .3, .3][i]) + 64; for (const k in g0.attributes) g.setAttribute(k, g0.attributes[k]); const b = new THREE.InstancedBufferAttribute(new Float32Array(cap * 4), 4); b.setUsage(THREE.DynamicDrawUsage); g.setAttribute('gi', b); g.instanceCount = 0; const x = new THREE.Mesh(g, pm); x.frustumCulled = false; x.receiveShadow = true; x.visible = false; scene.add(x); return { x, g, b, cap, tri: g0.attributes.position.count / 3 }; });
  let OC = null, plantAt = [1e9, 0], plantTri = 0; const chunks = new Map(), free = (x, z) => { if (IS && !IS.inside(x, z)) return false; if (!OC) return true; const i = Math.floor((x - OC.x) / OC.s), j = Math.floor((z - OC.z) / OC.s); return i < 0 || j < 0 || i >= OC.w || j >= OC.h || !OC.a[j * OC.w + i]; };
  const occupy = (B, houses) => {                                      // map of taken places: triangles of the roads and everything of a house that touches the ground
    chunks.clear(); plantAt = [1e9, 0]; const F = []; for (const h of houses) { const e = h.M.elements; for (const [x, z, ax, az, bx, bz] of h.src.foot) F.push([e[0] * x + e[8] * z + e[12], e[2] * x + e[10] * z + e[14], e[0] * ax + e[8] * az, e[2] * ax + e[10] * az, e[0] * bx + e[8] * bz, e[2] * bx + e[10] * bz]); }
    let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; const ext = (x, z) => { x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z); }, P = B.geo().attributes.position, I = B.geo().index; for (let i = 0; i < P.count; i++) ext(P.getX(i), P.getZ(i)); for (const f of F) { ext(f[0], f[1]); } if (x0 > x1) { OC = null; island(-40, 40, -40, 40); return; } island(x0, x1, z0, z1);
    x0 -= 20; z0 -= 20; x1 += 20; z1 += 20; const s = Math.max(.3, Math.sqrt((x1 - x0) * (z1 - z0) / 9e6)), w = Math.ceil((x1 - x0) / s), h = Math.ceil((z1 - z0) / s), a = new Uint8Array(w * h), y = new Uint8Array(w * h); OC = { x: x0, z: z0, s, w, h, a, y };   // y = height of the ground there in cm
    const dot = (x, z, c) => { const i = Math.floor((z - z0) / s) * w + Math.floor((x - x0) / s); a[i] = 1; if (c > y[i]) y[i] = c; };
    for (const h of houses) { const e = h.M.elements; for (const [x, z, ax, az, bx, bz, , t] of h.src.sol) if (t * h.sc <= .35) F.push([e[0] * x + e[8] * z + e[12], e[2] * x + e[10] * z + e[14], e[0] * ax + e[8] * az, e[2] * ax + e[10] * az, e[0] * bx + e[8] * bz, e[2] * bx + e[10] * bz, Math.round((t * h.sc + e[13]) * 100)]); }
    for (const [x, z, ax, az, bx, bz, c] of F) { const n = Math.ceil(Math.hypot(ax, az) / s * 2) + 1, m = Math.ceil(Math.hypot(bx, bz) / s * 2) + 1; for (let i = -n; i <= n; i++) for (let j = -m; j <= m; j++) dot(x + ax * i / n + bx * j / m, z + az * i / n + bz * j / m, c); }
    for (let i = 0; i < I.count; i += 3) { const [p, q, r] = [0, 1, 2].map(k => { const v = I.getX(i + k); return [P.getX(v), P.getZ(v)]; }), ar = (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]); if (Math.abs(ar) < 1e-6) continue; const zs = [p, q, r].map(v => v[1]), e = [[p, q], [q, r], [r, p]], top = Math.round(100 * Math.max(P.getY(I.getX(i)), P.getY(I.getX(i + 1)), P.getY(I.getX(i + 2))));
      for (let j = Math.floor((Math.min(...zs) - z0) / s) - 1; j <= Math.ceil((Math.max(...zs) - z0) / s); j++) { const z = z0 + (j + .5) * s, X = []; for (const [u, v] of e) if ((u[1] <= z) !== (v[1] <= z)) X.push(u[0] + (z - u[1]) / (v[1] - u[1]) * (v[0] - u[0])); if (X.length < 2) continue; for (let k = Math.floor((Math.min(...X) - x0) / s); k <= Math.floor((Math.max(...X) - x0) / s); k++) { a[j * w + k] = 1; if (top > y[j * w + k]) y[j * w + k] = top; } } } };
  S.ground = (x, z) => { if (!OC) return 0; const i = Math.floor((x - OC.x) / OC.s), j = Math.floor((z - OC.z) / OC.s); return i < 0 || j < 0 || i >= OC.w || j >= OC.h ? 0 : OC.y[j * OC.w + i] / 100; };
  const grow = p => {                                                   // plants of the squares around the camera; again only after a few metres
    if (p.y > RANGE) { if (plantTri) { for (const q of PL) q.x.visible = false; plantTri = 0; plantAt = [1e9, 0]; } return; } if (Math.hypot(p.x - plantAt[0], p.z - plantAt[1]) < 2.5) return; plantAt = [p.x, p.z]; const n = PL.map(() => 0), R1 = RANGE + 3, c0 = v => Math.floor((v - R1) / CH), c1 = v => Math.floor((v + R1) / CH); plantTri = 0;
    if (chunks.size > 900) chunks.clear();
    for (let i = c0(p.x); i <= c1(p.x); i++) for (let j = c0(p.z); j <= c1(p.z); j++) { const dx = Math.max(i * CH - p.x, p.x - (i + 1) * CH, 0), dz = Math.max(j * CH - p.z, p.z - (j + 1) * CH, 0); if (Math.hypot(dx, dz) > R1) continue; const key = i * 65536 + j; let c = chunks.get(key); if (!c) chunks.set(key, c = Nature.place(i * CH, j * CH, CH, free, TOUCH ? .6 : 1)); c.forEach((L, k) => { const m = Math.min(L.length / 4, PL[k].cap - n[k]); PL[k].b.array.set(m * 4 < L.length ? L.slice(0, m * 4) : L, n[k] * 4); n[k] += m; }); }
    PL.forEach((q, k) => { q.g.instanceCount = n[k]; q.x.visible = n[k] > 0; q.b.needsUpdate = true; plantTri += n[k] * q.tri; }); };
  say('Loading the generator…'); const kit = await makeKit(BgShape, 'data/', TOUCH), mat = S.mat = cityMaterial(kit.C); let core = null; const convert = d => (core || (core = Bg.load('data/core.json'))).then(() => Bg.convert(d));

  // ---------------------------------------------------------------- meshes: instance buffer = 16 floats (three rows of a matrix, colour of the house, seed)
  const mesh = (B, cap, layer) => { const g0 = B.G || (B.G = B.geo()), g = new THREE.InstancedBufferGeometry(); g.index = g0.index; for (const k in g0.attributes) g.setAttribute(k, g0.attributes[k]); const ib = new THREE.InstancedInterleavedBuffer(new Float32Array(cap * 16), 16); ib.setUsage(THREE.DynamicDrawUsage); for (let i = 0; i < 4; i++) g.setAttribute('i' + i, new THREE.InterleavedBufferAttribute(ib, 4, i * 4)); g.instanceCount = 0;
    const x = new THREE.Mesh(g, mat); x.frustumCulled = false; x.receiveShadow = true; x.visible = false; x.matrixAutoUpdate = false; if (layer) { x.layers.set(1); x.castShadow = true; x.receiveShadow = false; } scene.add(x); return { x, g, ib, cap, tri: g.index.count / 3 }; };
  const drop = M => { scene.remove(M.x); M.g.dispose(); }, fill = (M, n) => { if (!M.tri) n = 0; if (!n && !M.g.instanceCount) return; M.g.instanceCount = n; M.x.visible = n > 0; M.ib.needsUpdate = true; };
  const put16 = (a, o, e, c, w) => { a[o] = e[0]; a[o + 1] = e[4]; a[o + 2] = e[8]; a[o + 3] = e[12]; a[o + 4] = e[1]; a[o + 5] = e[5]; a[o + 6] = e[9]; a[o + 7] = e[13]; a[o + 8] = e[2]; a[o + 9] = e[6]; a[o + 10] = e[10]; a[o + 11] = e[14]; a[o + 12] = c.r; a[o + 13] = c.g; a[o + 14] = c.b; a[o + 15] = w; }, setH = (M, j, h) => put16(M.ib.array, j * 16, h.M.elements, h.tint, h.seed);
  // the world: H = houses and street furniture {k: type key, M, tint, seed}, TY = {key: type (city_geo build) + its meshes}, PM = near parts, GM = roads
  let H = S.H = [], GM = null; const TY = S.TY = new Map(), PM = S.PM = {}; let fogN = 260, fogF = 1500, nearKey = '', shX = 1e9, shK = 1, dirty = true;
  const setWorld = (types, houses, ground) => {                          // types: Map key -> house of city_geo
    const cnt = {}; for (const h of houses) cnt[h.k] = (cnt[h.k] || 0) + 1;
    for (const [k, t] of TY) if (!cnt[k] || types.get(k) !== t.src) { for (const q in t.m) drop(t.m[q]); TY.delete(k); }
    const need = {}; for (const k in cnt) { let t = TY.get(k); const src = types.get(k); if (t && t.cap < cnt[k]) { for (const q in t.m) drop(t.m[q]); t = null; } if (!t) { const cap = Math.ceil(cnt[k] * 1.5); TY.set(k, t = { src, cap, m: { boxes: mesh(src.X.boxes, cap), mid: mesh(src.X.mid, cap), far: mesh(src.X.far, cap), dot: mesh(src.X.dot, cap), cast: mesh(src.X.cast, cap, 1) } }); }
      for (const p in src.near) { const n = src.near[p].L.length * (src.furn ? NEARF : NEAR), q = need[p] || (need[p] = { B: src.near[p].B, a: 0, b: 0 }); if (src.furn) q.b = Math.max(q.b, n); else q.a = Math.max(q.a, n); } }
    for (const p in PM) if (!need[p] || PM[p].cap < need[p].a + need[p].b) { drop(PM[p]); delete PM[p]; } for (const p in need) if (!PM[p]) PM[p] = mesh(need[p].B, need[p].a + need[p].b);
    for (const h of houses) { const t = types.get(h.k), b = t.box; h.t = TY.get(h.k); h.src = t; h.furn = !!t.furn; h.sc = new V3().setFromMatrixColumn(h.M, 1).length(); h.c = new V3(b.x, (b.y + b.h) / 2, b.z).applyMatrix4(h.M); h.r = (Math.hypot(b.hx, b.hz, (b.h - b.y) / 2) + (h.furn ? 0 : 4)) * h.sc; const e = h.M.elements; h.ax = e[0] / h.sc; h.az = e[2] / h.sc; h.hx = b.hx * h.sc; h.hz = b.hz * h.sc; h.hy = (b.h - b.y) / 2 * h.sc; h.id = ++S.ids; }
    if (GM) { drop(GM); GM.g.dispose(); } GM = mesh(ground, 1); put16(GM.ib.array, 0, new THREE.Matrix4().elements, WALLS[0], 0); fill(GM, 1); occupy(ground, houses);
    { let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (const h of houses) { x0 = Math.min(x0, h.c.x); x1 = Math.max(x1, h.c.x); z0 = Math.min(z0, h.c.z); z1 = Math.max(z1, h.c.z); } const q = houses.length ? Math.hypot(x1 - x0, z1 - z0) : 0; fogN = Math.max(260, q * .55); fogF = Math.min(2500, Math.max(1500, q * 2.6)); }
    H = S.H = houses; S.nh = houses.filter(h => !h.furn).length; nearKey = '-'; shX = 1e9; dirty = true; still = 0; if (WK) WK.changed();
  }; S.ids = 0;

  // ---------------------------------------------------------------- which copy every house gets; near parts only when the set changes
  const fr = new THREE.Frustum(), pv = new THREE.Matrix4(), sp = new THREE.Sphere(), L = S.lod, mm = new THREE.Matrix4(), dir = new V3();
  const select = () => {
    if (!GM) return; cam.updateMatrixWorld(); pv.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse); fr.setFromProjectionMatrix(pv, R.coordinateSystem); const p = cam.position, near = []; let tri = GM.tri + plantTri + (IS ? IS.tris : 0), nh = 0, nf = 0; const cn = S.cnt = { near: 0, mid: 0, far: 0, dot: 0 };
    { const k = Math.min(1, Math.max(0, (p.y - 6) / 70, IS ? Math.max(Math.abs(p.x - IS.o.cx) - IS.o.a, Math.abs(p.z - IS.o.cz) - IS.o.b) / 50 : 0)); scene.fog.near = 25 + (fogN - 25) * k; scene.fog.far = 300 + (fogF - 300) * k; } FOG.a.value = scene.fog.near; FOG.b.value = scene.fog.far; grow(p);   // blue haze at the end of a street, clear air from above
    for (const t of TY.values()) t.n = { boxes: 0, mid: 0, far: 0, dot: 0 };
    for (const h of H) { const x = p.x - h.c.x, z = p.z - h.c.z, dx = Math.max(0, Math.abs(x * h.ax + z * h.az) - h.hx), dz = Math.max(0, Math.abs(z * h.ax - x * h.az) - h.hz), dy = Math.max(0, Math.abs(p.y - h.c.y) - h.hy); h.d = Math.hypot(dx, dy, dz); h.vis = fr.intersectsSphere(sp.set(h.c, h.r)); }
    for (const h of H) h.s = h.lv === 'near' ? h.d * .85 : h.d; H.sort((a, b) => a.s - b.s);   // the same slack for the limited number of near houses
    for (const h of H) { // 10 % slack, so a house on the border does not flicker between two copies
      const f = q => h.lv === q ? 1.1 : 1, lv = h.d < L.near * f('near') && (h.furn ? nf < NEARF : nh < NEAR) ? 'near' : h.d < L.mid * f('mid') ? 'mid' : h.d < L.far * f('far') ? 'far' : 'dot'; h.lv = lv; if (lv === 'near') { near.push(h); if (h.furn) nf++; else nh++; } if (!h.vis) continue; if (!h.furn) cn[lv]++; const t = h.t, c = t.n, M = t.m; tri += t.src.tri[lv];
      if (lv === 'near' || lv === 'mid') setH(M.boxes, c.boxes++, h); if (lv !== 'near') setH(M[lv], c[lv]++, h); }
    for (const t of TY.values()) for (const k in t.n) fill(t.m[k], t.n[k]);
    const nk = near.map(h => h.id).sort().join(); if (nk !== nearKey) { nearKey = nk; const q = {}; for (const k in PM) q[k] = 0;
      for (const h of near) for (const k in h.t.src.near) { const M = PM[k]; for (const [m, hs] of h.t.src.near[k].L) put16(M.ib.array, q[k]++ * 16, mm.multiplyMatrices(h.M, m).elements, h.tint, (hs + h.seed) % 1); } for (const k in PM) fill(PM[k], q[k]); }
    // the shadow map follows the camera in steps and is drawn only then
    // from high up it covers more of the city; its place is rounded to its own pixels, so the edges of shadows stay where they are
    cam.getWorldDirection(dir); if (p.y > shK * 70 && shK < 4 || p.y < shK * 28 && shK > 1) { shK = p.y > 280 * .5 ? 4 : p.y > 70 ? 2 : 1; shX = 1e9; } const ah = Math.min(80 * shK, 20 + p.y), fx = p.x + dir.x * ah, fz = p.z + dir.z * ah, sr = SR * shK, tx = 2 * sr / sun.shadow.mapSize.x;
    if (shX > 1e8 || Math.hypot(fx - shX, fz - S.shZ) > 24 * shK) { shX = fx; S.shZ = fz; for (const t of TY.values()) t.c = 0; for (const h of H) if (Math.hypot(h.c.x - fx, h.c.z - fz) < sr + h.r + 10) setH(h.t.m.cast, h.t.c++, h); for (const t of TY.values()) fill(t.m.cast, t.c);
      const a = Math.round((fx * SX.x + fz * SX.z) / tx) * tx, b = Math.round((fx * SY.x + fz * SY.z) / tx) * tx, c = fx * SUN.x + fz * SUN.z; sun.target.position.set(0, 0, 0).addScaledVector(SX, a).addScaledVector(SY, b).addScaledVector(SUN, c); sun.position.copy(sun.target.position).addScaledVector(SUN, 210 * shK);
      const q = sun.shadow.camera; q.left = q.bottom = -sr; q.right = q.top = sr; q.far = 420 * shK; q.updateProjectionMatrix(); sun.target.updateMatrixWorld(); sun.updateMatrixWorld(); sun.shadow.needsUpdate = true; }
    S.stat.tri = Math.round(tri);
  };

  // ---------------------------------------------------------------- pictures are smoothed over time (city_mat.js inkPipeline); resolution follows the speed while the camera moves; standing still = STILL more pictures in full resolution, then nothing is drawn
  const ink = S.ink = inkPipeline(R, scene, cam, { samples: 1 }), STILL = 40, FINE = num('dpr', Math.min(devicePixelRatio, 2)); let fast = Math.min(FINE, TOUCH ? 1.25 : 1.5), cur = 0, lt = 0, still = 0, seaL = 0, slow = 0, good = 0, top = 9, topT = 0, W = 0, HH = 0; S.spin = 0; ink.on.value = INKON;
  const setRes = d => { if (d === cur) return; cur = d; R.setPixelRatio(d); R.setSize(W, HH, false); }, size = () => { if (!innerWidth || !innerHeight) return; W = innerWidth; HH = innerHeight; cur = 0; cam.aspect = W / HH; cam.updateProjectionMatrix(); dirty = true; }; size(); addEventListener('resize', size); ctl.addEventListener('change', () => { dirty = true; });
  const draw = S.draw = (q = 'fast', n = 0) => { const d1 = q === 'fine' ? FINE : fast; if (!W || !GM) return; if (S.hold) R._nodes.nodeFrame.update();   /* measuring: the scene pass runs only once per frame number */ setRes(q === 'fine' ? FINE : fast); CL.position.copy(cam.position); select(); if (WK) WK.before(); ink.render(canvas.width, canvas.height, n, d1); };
  const info = () => { if (!EMBED) $('info').textContent = `${S.gpu ? 'WebGPU' : 'WebGL'} · ${S.nh} houses · ${(S.stat.tri / 1e6).toFixed(2)} M triangles · ${still >= STILL ? 'full quality' : Math.round(S.fps) + ' fps, scale ' + cur.toFixed(2)}`; };
  // time of whole frames incl. the graphics card (it waits for the card after every frame, so it is not capped by the screen)
  S.measure = async (n = 30) => { S.hold = 1; const done = () => S.gpu ? R.backend.device.queue.onSubmittedWorkDone() : new Promise(r => { const g = R.backend.gl, f = g.fenceSync(g.SYNC_GPU_COMMANDS_COMPLETE, 0), c = new MessageChannel(); g.flush(); c.port1.onmessage = () => { const x = g.clientWaitSync(f, 0, 0); if (x === g.ALREADY_SIGNALED || x === g.CONDITION_SATISFIED) { g.deleteSync(f); r(); } else c.port2.postMessage(0); }; c.port2.postMessage(0); }); draw(); await done(); let cpu = 0; const t0 = performance.now(); for (let i = 0; i < n; i++) { const a = performance.now(); draw(); cpu += performance.now() - a; await done(); } const ms = (performance.now() - t0) / n; S.hold = 0; return { ms: +ms.toFixed(1), cpu: +(cpu / n).toFixed(1), tri: S.stat.tri, cnt: S.cnt }; };
  S.view = k => { const v = k === 'coast' ? S.coast : S.views[k]; if (!v) return; if (WK) WK.stop(); cam.position.set(...v[0]); ctl.target.set(...v[1]); ctl.update(); dirty = true; };
  // the girl and everything about walking is loaded only when somebody wants to walk
  S.walk = async () => { if (WK) return WK.on ? WK.stop() : WK.start(); if (S.busy) return; S.busy = 1; for (let i = 0; !S.ready && i < 1500; i++) await new Promise(r => setTimeout(r, 60)); say('Loading the character…'); try { const { makeHero } = await import('./hero.js'); WK = S.hero = await makeHero({ S, R, scene, cam, ctl, canvas, SUN, SX, SY, HS, ink, TOUCH, MOVE, IS: () => IS, H: () => H, redraw: () => { dirty = true; } }); WK.start(); say(''); } catch (e) { S.err.push(String(e.stack || e)); say('The character could not be loaded.'); setTimeout(() => say(''), 4000); } S.busy = 0; };
  S.follow = (p, t, fov, inkOn) => { cam.position.set(...p); cam.up.set(0, 1, 0); cam.lookAt(...t); if (cam.fov !== fov) { cam.fov = fov; cam.updateProjectionMatrix(); } ink.on.value = inkOn ? 1 : 0; dirty = true; };
  const quadXZ = (B, x0, x1, z0, z1, y, c, kd = 0) => kit.quad(B, [new V3(x0, y, z0), new V3(x1, y, z0), new V3(x1, y, z1), new V3(x0, y, z1)], UP, kit.enc(kit.C[c], kd));

  // ---------------------------------------------------------------- a street: templates + copies + roads of street_geo.js
  const BT = new Map(), FT = new Map();                                 // built types: 'id|version|mirrored' -> houses, furniture model -> type
  const furn = async n => { if (!FT.has(n)) { const [t] = await kit.build({ items: [['/x/' + n, [0, 0, 0], 0, {}]], pcs: [] }); t.furn = 1; t.box = { x: 0, z: 0, y: 0, hx: 1, hz: 1, h: /Strom_1/.test(n) ? 10 : /Strom_/.test(n) ? 12.8 : /Lampa/.test(n) ? 4 : 1 }; if (/Strom_/.test(n)) t.box.hx = t.box.hz = 4; FT.set(n, t); } return FT.get(n); };
  const hash = (x, z) => { const v = Math.sin(x * 12.9898 + z * 78.233) * 43758.5453; return v - Math.floor(v); };
  S.setStreet = async (TPL, cp, road) => {
    const types = new Map(), houses = [], used = new Set(), geo = BgStreetGeo(THREE, { cp: [], rd: [], def: [] }, {});
    for (const c of cp) { const t = TPL[c.t]; if (!t) continue; const key = t.id + '|' + t.v + '|' + (c.m ? 1 : 0); used.add(key); if (!BT.has(key)) BT.set(key, await kit.build(t.pv, !!c.m));
      // the mirror of a mirrored copy is in the meshes, so the matrix stays a plain turn (instances keep their winding)
      const M = geo.F.clone().multiply(geo.cuM(Object.assign({}, c, { m: 0 }))).multiply(geo.FI).multiply(new THREE.Matrix4().makeTranslation(t.org[0] / 100 * (c.m ? 1 : -1), 0, -t.org[1] / 100));
      BT.get(key).forEach((q, i) => { const k = key + '|' + i; types.set(k, q); houses.push({ k, M, tint: c.col ? WALLS[(c.col - 1 + i * 3) % 10] : WALLS[0], seed: hash(c.x + i, c.y) }); }); }
    for (const k of BT.keys()) if (!used.has(k)) BT.delete(k);
    for (const [n0, p, yaw, e] of road.items) { const n = n0.split('/').pop(), t = await furn(n), s = e.sc || 1; types.set('f|' + n, t); houses.push({ k: 'f|' + n, M: new THREE.Matrix4().makeRotationY(-yaw * Math.PI / 180).scale(new V3(s, s, s)).setPosition(p[0] / 100, p[2] / 100, p[1] / 100), tint: WALLS[0], seed: 0 }); }
    const B = new kit.Buf(), CO = { T_Cesta: 'road', T_Chodnik: 'paving', T_Obrubnik: 'kerb', paint: 'cream' };
    for (const k in road.groups) { const { g, t } = road.groups[k], c = kit.enc(kit.C[CO[t]], { road: 10, paving: 9 }[CO[t]] || 0), n = g.p.length / 3; B.need(n, n); for (let i = 0; i < n; i++) { B.v(g.p[i * 3], g.p[i * 3 + 1], g.p[i * 3 + 2], g.n[i * 3], g.n[i * 3 + 1], g.n[i * 3 + 2], c); if (i % 3 === 2) B.tri(i - 2 + B.n - 1 - i, i - 1 + B.n - 1 - i, B.n - 1); } }
    setWorld(types, houses, B); return S.nh;
  };
  const mine = async first => {                                          // the saved street of the visitor; null = nothing there
    let ST, D; try { ST = JSON.parse(localStorage.getItem('bg-anime-street')); D = JSON.parse(localStorage.getItem('bg-anime-docs')); } catch (e) {} if (!ST || !ST.cp || !(ST.cp.length || (ST.rd || []).length)) return null; if (!D) D = await fetch('samples.json').then(r => r.json());
    const TPL = {}, G = BgStreetGeo(THREE, ST, TPL), ids = [...new Set(ST.cp.map(c => c.t))].map(id => [id, G.docOf(D, id)]).filter(x => x[1] && (x[1].pieces || []).length);
    for (const [i, [id, d]] of ids.entries()) { if (first) say(`Building ${d.name || 'house'} (${i + 1} of ${ids.length})…`); const s = JSON.stringify(d); let c = S.cache.get(id); if (!c || c.s !== s) { c = { s, v: (c ? c.v : 0) + 1, o: await convert(d) }; S.cache.set(id, c); } const t = G.tplOf(id, c.v, c.o, d); if (t) TPL[id] = t; }
    if (ST.auto) G.autoRoads(); S.roads = (ST.rd || []).map(r => [r, G.bands(r)]).filter(q => q[1]).map(([r, b]) => ({ P: b.P.map(p => [p[0] / 100, p[1] / 100]), cl: b.cl, hw: r.w / 200, sw: r.s / 100 })); await S.setStreet(TPL, ST.cp, G.roads());
    if (first) { const b = new THREE.Box3(); for (const h of H) b.expandByPoint(h.c); for (const r of ST.rd) for (const q of r.p) b.expandByPoint(new V3(q[0] / 100, 0, q[1] / 100)); const c = b.getCenter(new V3()), r = Math.min(330, Math.max(30, b.getSize(new V3()).length() * .55));
      S.views = { sky: [[c.x - r * .8, r * .62, c.z + r * .6], [c.x, 4, c.z]], roof: [[c.x - r * .35, 20, c.z + r * .3], [c.x + 10, 5, c.z - 5]] }; S.views.street = eye(ST.rd) || S.views.roof; }
    return true;
  }; S.cache = new Map();
  // eye level on a road: a free place with the most houses ahead (a road may run through a building)
  const eye = rd => { let best = null, bs = 0; const free = (x, z) => H.every(h => { if (h.furn) return true; const a = x - h.c.x, b = z - h.c.z; return Math.max(Math.abs(a * h.ax + b * h.az) - h.hx, Math.abs(b * h.ax - a * h.az) - h.hz) > 3; });
    for (const r of rd) for (let i = 0; i + 1 < r.p.length; i++) { const a = r.p[i].map(v => v / 100), e = r.p[i + 1].map(v => v / 100), l = Math.hypot(e[0] - a[0], e[1] - a[1]); if (l < 8) continue; const d = [(e[0] - a[0]) / l, (e[1] - a[1]) / l];
      for (let t = 2; t < l; t += Math.max(4, l / 25)) for (const s of [1, -1]) { const x = a[0] + d[0] * t, z = a[1] + d[1] * t; let run = 0; while (run < 40 && free(x + d[0] * s * run, z + d[1] * s * run)) run += 4; if (run < 12) continue;
        let n = run / 10; for (const h of H) if (!h.furn) { const u = ((h.c.x - x) * d[0] + (h.c.z - z) * d[1]) * s, w = Math.abs((h.c.z - z) * d[0] - (h.c.x - x) * d[1]); if (u > 6 && u < 90 && w < u * .8) n += 1; } if (n > bs) { bs = n; best = [[x, 2.2, z], [x + d[0] * s * 40, 5, z + d[1] * s * 40]]; } } } return best; };

  // ---------------------------------------------------------------- sample city: rows of houses, a road behind every second row and every fifth house
  const SHAPES = [[10, 8, 7.4], [9, 8.5, 13.8], [12, 8, 10.6], [9, 9, 10.6, [5, 6, 7.4]], [13, 9, 13.8], [8, 8, 10.6], [11, 8, 7.4, [5, 5, 4.2]], [10, 9, 17]];   // [length, width, height, extra part]
  const sample = async () => {
    const N = num('n', TOUCH ? 150 : 300), d0 = (await fetch('samples.json').then(r => r.json())).anime_terrace, docOf = ([l, w, h, e], i) => { const p = (id, x, y, l, w, h) => ({ id, t: 'box', x, y, z: 0, l, w, h, top: 'grey', rail: false }), P = [p('cty' + i + 'a', 0, 0, l, w, h)]; if (e) P.push(p('cty' + i + 'b', l, 1, e[0], e[1], e[2])); return Object.assign({}, d0, { name: 'City house ' + i, count: P.length, pieces: P }); };
    const TP = [], types = new Map(), houses = []; for (let i = 0; i < SHAPES.length; i++) { say(`Building house type ${i + 1} of ${SHAPES.length}…`); const L = await kit.build((await convert(docOf(SHAPES[i], i))).bld.pv); L.forEach((q, j) => types.set('s' + i + '|' + j, q)); const x0 = Math.min(...L.map(q => q.box.x - q.box.hx)), x1 = Math.max(...L.map(q => q.box.x + q.box.hx)), z0 = Math.min(...L.map(q => q.box.z - q.box.hz)), z1 = Math.max(...L.map(q => q.box.z + q.box.hz)); TP.push({ n: L.length, cx: (x0 + x1) / 2, cz: (z0 + z1) / 2 }); }
    let s = 20261223, last = -1; const rnd = () => (s = s * 48271 % 2147483647) / 2147483647, cols = Math.ceil(Math.sqrt(N)), rows = Math.ceil(N / cols), pos = i => i * CELL + Math.floor(i / 2) * ROADW, posX = i => i * CELL + Math.floor(i / 5) * ROADW, W = posX(cols - 1), D = pos(rows - 1);
    for (let i = 0; i < N; i++) { let t; do t = Math.floor(rnd() * TP.length); while (t === last); last = t; const c = i % cols, r = Math.floor(i / cols), tp = TP[t], M = new THREE.Matrix4().makeRotationY(rnd() < .5 ? 0 : Math.PI).setPosition(posX(c) - W / 2, 0, pos(r) - D / 2).multiply(new THREE.Matrix4().makeTranslation(-tp.cx, 0, -tp.cz)), tint = WALLS[Math.floor(rnd() * WALLS.length)], seed = rnd(); for (let j = 0; j < tp.n; j++) houses.push({ k: 's' + t + '|' + j, M, tint, seed }); }
    const B = new kit.Buf(), ex = W / 2 + 20, ez = D / 2 + 20, rx = [], rz = [], rw = 3.2; for (let i = 5; i < cols; i += 5) rx.push((posX(i) + posX(i - 1)) / 2 - W / 2); for (let i = 2; i < rows; i += 2) rz.push((pos(i) + pos(i - 1)) / 2 - D / 2);
    for (const x of rx) quadXZ(B, x - rw - 1.6, x + rw + 1.6, -ez, ez, 0, 'paving', 9); for (const z of rz) quadXZ(B, -ex, ex, z - rw - 1.6, z + rw + 1.6, .004, 'paving', 9); for (const x of rx) quadXZ(B, x - rw, x + rw, -ez, ez, .012, 'road', 10); for (const z of rz) quadXZ(B, -ex, ex, z - rw, z + rw, .016, 'road', 10);
    S.roads = [...rx.map(x => ({ P: [[x, -ez], [x, ez]] })), ...rz.map(z => ({ P: [[-ex, z], [ex, z]] }))].map(r => Object.assign(r, { cl: false, hw: rw, sw: 1.6 }));
    setWorld(types, houses, B); S.nh = N; const x0 = rx[Math.floor(rx.length / 2)] || 0, z0 = rz[Math.floor(rz.length / 2)] || 0; S.views = { sky: [[x0 - 150, 95, z0 + 190], [x0, 0, z0]], street: [[x0 - 60, 2.2, z0], [x0 + 40, 5, z0]], roof: [[x0 - 42, 22, z0 + 30], [x0 + 20, 3, z0 - 10]] };
  };

  if (EMBED) say('');
  else {
    const own = !num('sample', 0) && !Q.has('b') && await mine(true); if (!own) await sample();
    $('src').textContent = own ? 'Sample city' : 'My street'; $('src').href = own ? 'city.html?sample=1' : 'city.html'; if (!own && !num('sample', 0)) $('src').hidden = true;
    S.view(Q.get('view') || 'sky'); say(''); if (num('walk', 0)) S.walk();
    if (own) { let tm = 0, busy = 0; const upd = async () => { if (busy) { tm = setTimeout(upd, 300); return; } busy = 1; try { await mine(false); } finally { busy = 0; } }; addEventListener('storage', e => { if (/^bg-anime-(street|docs)$/.test(e.key || '')) { clearTimeout(tm); tm = setTimeout(upd, 400); } }); }   // changes made in the other tab show up here
  }
  R.setAnimationLoop(() => { const t = performance.now(), dt = t - lt; lt = t; if (S.hold || !GM) return; if (MOVE) { seaT = (seaT + Math.min(dt, 100) / 1000) % (64 * 29 / 1.7); sea.material.time.value = seaT; } if (S.spin) { cam.position.sub(ctl.target).applyAxisAngle(UP, S.spin * Math.min(dt, 50) / 1000).add(ctl.target); dirty = true; } if (WK && WK.on) { if (WK.tick(Math.min(dt, 120) / 1000)) dirty = true; } else if (!EMBED) ctl.update();
    if (dirty) { dirty = false; if (still === 0 && dt < 200) { S.dt = S.dt ? S.dt * .95 + dt * .05 : dt; S.fps = 1000 / S.dt; // resolution down when frames are late, slowly up again when there is time
        if (dt > 21) { good = 0; if (++slow > 5 && fast > .75) { top = fast * .97; topT = t; fast = Math.max(.75, fast * .9); slow = 0; } } else { slow = Math.max(0, slow - 1); if (++good > (dt < 12 ? 20 : 60)) { good = 0; const q = Math.min(FINE, 1.5, fast * 1.08); if (q < top || t - topT > 20000) fast = q; } } } still = 0; draw('fast'); if (S.fps) info(); }
    else if (still < STILL) { draw('fine', ++still); if (still === STILL) info(); }
    else if (MOVE && IS && t - seaL > 30 && !(EMBED && frameElement && !frameElement.getClientRects().length)) {   // not under the Build tab, where the city is hidden
      draw('fine', ++still); seaL = t; } });
  S.ready = true;
};
main();
