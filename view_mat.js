// view_mat.js - flat anime materials, no textures. Colours: ../anime/palette.json (copied to data/palette.json by build_panel.py).
// Everything solid shares ONE material (vertex colour x instance colour), which keeps the shader count and the phone's work low.
window.BgMat = (PALETTE, U) => {
const lin = h => new THREE.Color('#' + h.replace('#', '')).convertSRGBToLinear(), C = {}; for (const k in PALETTE) if (k !== '_') C[k] = lin(PALETTE[k][1]);
// light in three flat steps (soft edge of about one pixel) instead of a gradient
const STEP = `vec3 getGradientIrradiance(vec3 n, vec3 l) { float d = dot(n, l), w = clamp(fwidth(d), 0.004, 0.03); return vec3(mix(mix(0.04, 0.90, smoothstep(-w, w, d)), 1.0, smoothstep(0.42 - w, 0.42 + w, d))); }`;
// bunches of leaves: position = middle of the bunch, bun = place in it (right, up, 1); they face the camera (in the shadow map: the sun)
const BUN = `#include <begin_vertex>
  { mat3 bm = mat3(modelMatrix);
  #ifdef USE_INSTANCING
    bm = bm * mat3(instanceMatrix);
  #endif
    vec3 bo = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]) * bun.x + vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]) * bun.y + vec3(viewMatrix[0][2], viewMatrix[1][2], viewMatrix[2][2]) * 0.4; transformed += bo * bm / vec3(dot(bm[0], bm[0]), dot(bm[1], bm[1]), dot(bm[2], bm[2])) * bun.z; }`;
const bun = sh => { sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 bun;').replace('#include <begin_vertex>', BUN); };
const leafDepth = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, side: THREE.DoubleSide }), leafNone = new THREE.MeshBasicMaterial({ color: 0, side: THREE.DoubleSide, blending: THREE.NoBlending, transparent: true, opacity: 0, toneMapped: false }); for (const m of [leafDepth, leafNone]) { m.onBeforeCompile = bun; m.customProgramCacheKey = () => 'bun'; }
const toon = (o, f) => { const m = new THREE.MeshToonMaterial(o); m.onBeforeCompile = sh => { sh.fragmentShader = sh.fragmentShader.replace('#include <gradientmap_pars_fragment>', STEP); if (f) f(sh); }; m.customProgramCacheKey = () => 'anime' + (f ? f.name : ''); return m; };
const solid = toon({ color: 0xffffff, vertexColors: true }), one = {}, plain = (k, o) => one[k] || (one[k] = toon(Object.assign({ color: C[k] }, o)));
const white = toon({ color: 0xffffff });                                // boxes: the whole colour is the instance colour
// which palette colour a wall / roof box has when the building sets no tint
const BOX = { Kamen: 'stone', Tram: 'cream', Omietka: 'wall', Tehla: 'brick', Dosky: 'boards', Strecha: 'slate', Komin: 'brick', Podklad: 'stone_dark', Cesta: 'road', Zem: 'paving' };
const boxCol = n => C[BOX[(/^SM_Zn_[A-Za-z]+_([A-Za-z]+)/.exec(n) || [])[1]] || 'stone'];
// wall drawing without a texture: courses are computed from the world position, so neighbouring walls line up. Far away the lines fade into the plain colour.
// kinds: 1 bricks, 2 horizontal boards, 3 round shingles, 4 roof slates (the course itself is a box, only the joints are drawn), 5 bricks on the brick-coloured faces of a model
const PAT = { Tehla: 1, Komin: 1, Dosky: 2, Omietka: 3, Strecha: 4, Zem: 6, Cesta: 7 }, PM = {};
const drawn = kind => PM[kind] || (PM[kind] = (() => {
  const m = toon({ color: 0xffffff, vertexColors: kind === 5 }, function pat(sh) {
    if (kind === 5) Object.assign(sh.uniforms, { bA: { value: C.brick }, bB: { value: C.brick_dark } });
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW, vWN; varying float vS;').replace('#include <begin_vertex>', `#include <begin_vertex>
  { mat4 im = mat4(1.0);
  #ifdef USE_INSTANCING
    im = instanceMatrix;
  #endif
    vec3 s2 = vec3(dot(im[0].xyz, im[0].xyz), dot(im[1].xyz, im[1].xyz), dot(im[2].xyz, im[2].xyz)); vW = (modelMatrix * im * vec4(position, 1.0)).xyz; vWN = mat3(modelMatrix) * (mat3(im) * (normal / s2)); vS = fract(dot(im[3].xyz, vec3(0.731, 3.177, 0.419))) * 61.0; }`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
varying vec3 vW, vWN; varying float vS;${kind === 5 ? ' uniform vec3 bA, bB;' : ''}
float h21(vec2 p) { vec3 q = fract(vec3(p.xyx) * vec3(0.1031, 0.1030, 0.0973)); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float ln(float d, float w, float f) { return 1.0 - smoothstep(w - f * 0.5, w + f * 0.5 + 0.0001, d); }   // line of half width w around d = 0, f = size of a pixel`)
      .replace('#include <color_fragment>', `#include <color_fragment>
  { vec3 N = normalize(vWN); bool on = ${kind === 4 ? 'N.y > 0.2' : kind > 5 ? 'abs(N.y) > 0.5' : kind === 5 ? 'abs(N.y) < 0.5 && min(distance(vColor, bA), distance(vColor, bB)) < 0.02' : 'abs(N.y) < 0.5'};
    vec3 T = normalize(vec3(-N.z, 0.0001, N.x)); float u = dot(vW, T), v = vW.y;
    vec2 z = ${{ 1: 'vec2(0.24, 0.085)', 5: 'vec2(0.20, 0.075)', 2: 'vec2(2.6, 0.17)', 3: 'vec2(0.19, 0.17)', 4: 'vec2(0.30, 1.0)', 6: 'vec2(1.15)', 7: 'vec2(0.52, 0.26)' }[kind]}, P = ${kind > 5 ? 'vW.xz' : 'vec2(u, v)'} / z; vec2 fw = max(fwidth(P), vec2(0.0001)) * z;
    float row = floor(P.y), px = max(fw.x, fw.y), line = 0.0, dark = ${{ 4: '0.62', 3: '0.66', 6: '0.64', 7: '0.74' }[kind] || '0.54'};
    ${{ 1: `P.x += 0.5 * mod(row, 2.0); vec2 c = vec2(floor(P.x), row), f = (P - c) * z; line = max(ln(min(f.x, z.x - f.x), 0.005, px), ln(min(f.y, z.y - f.y), 0.005, px)); dark = 1.32;`,
        2: `P.x += h21(vec2(row, 3.0)) * 7.0; vec2 c = vec2(floor(P.x), row), f = (P - c) * z; line = max(ln(min(f.x, z.x - f.x), 0.003, px) * 0.3, ln(f.y, 0.011, px));`,
        3: `float o = 0.5 * mod(row, 2.0); vec2 c = vec2(floor(P.x + o), row), f = (P + vec2(o, 0.0) - c) * z; float r = z.x * 0.5, a = f.x - r, e = r - sqrt(max(0.0, r * r - a * a)); e *= 0.8;
      if (f.y < e) { row -= 1.0; o = 0.5 * mod(row, 2.0); c = vec2(floor(P.x + o), row); f = (P + vec2(o, 0.0) - c) * z; line = ln(e - (f.y - z.y), 0.013, px); }
      else line = ln(min(f.x, z.x - f.x), 0.003, px) * step(f.y, z.y);`,
        4: `P.x += vS; vec2 c = vec2(floor(P.x), floor(vS * 17.0)); float fx = (P.x - c.x) * z.x; line = ln(min(fx, z.x - fx), 0.006, fw.x); px = fw.x * 0.5;`,
        6: `vec2 c = vec2(floor(P.x), row), f = (P - c) * z; line = max(ln(min(f.x, z.x - f.x), 0.006, px), ln(min(f.y, z.y - f.y), 0.006, px)); px *= 0.3;`,
        7: `P.x += 0.5 * mod(row, 2.0); vec2 c = vec2(floor(P.x), row), f = (P - c) * z; line = max(ln(min(f.x, z.x - f.x), 0.006, px), ln(min(f.y, z.y - f.y), 0.006, px)); px *= 0.8;` }[kind === 5 ? 1 : kind]}
    float near = 1.0 - smoothstep(${{ 2: '0.05, 0.15', 3: '0.05, 0.14', 4: '0.05, 0.14' }[kind] || '0.028, 0.08'}, px), k = h21(c + 7.0), t = k < 0.16 ? 0.955 : k > 0.86 ? 1.035 : 1.0;
    if (on) { vec3 base = diffuseColor.rgb; diffuseColor.rgb = mix(base, base * t, near); vec3 j = ${kind === 1 || kind === 5 ? 'mix(base, vec3(0.80, 0.66, 0.50), 0.42)' : 'base * dark'}; diffuseColor.rgb = mix(diffuseColor.rgb, j, line * near); } }`);
  }); m.customProgramCacheKey = () => 'animepat' + kind; return m; })());
const boxMat = n => { const k = PAT[(/^SM_Zn_[A-Za-z]+_([A-Za-z]+)/.exec(n) || [])[1]]; return k ? drawn(k) : white; };
// tint picked in the panel ("tn" = wanted colour + average of the old texture): the wanted colour, brighter and more saturated
const TN = {}, tint = t => TN[t] || (TN[t] = (() => { const c = new THREE.Color('#' + t.slice(0, 6)), h = {}; c.getHSL(h); return c.setHSL(h.h, Math.min(1, h.s * 1.35), Math.min(.93, h.l * .82 + .2)).convertSRGBToLinear(); })());
// painted window: flat blue with two slanted lights; lit windows warm. bb = box of the model, so the slant runs across the whole window
const glass = bb => toon({ color: 0xffffff }, function glass(sh) {
  Object.assign(sh.uniforms, { gA: { value: C.glass }, gB: { value: C.glass_hi }, gL: { value: C.glass_lit }, gN: { value: new THREE.Vector3(...bb[0]) }, gX: { value: new THREE.Vector3(...bb[1]) } });
  sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float lit; varying float vL; varying vec3 vO;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvL = lit; vO = position;');
  sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec3 gA, gB, gL, gN, gX; varying float vL; varying vec3 vO;').replace('#include <color_fragment>', `#include <color_fragment>
  { vec3 s = max(gX - gN, 0.01), q = (vO - gN) / s; float a = s.x > s.z ? vO.x : vO.z, r = abs(fract(a * 0.31 + 0.2) - 0.5) * 0.68 + abs(fract(a * 1.13) - 0.5) * 0.2 + 0.26, up = smoothstep(-0.004, 0.004, q.y - r);   // roofs across the street and the sky above them, mirrored
    diffuseColor.rgb = mix(gA, mix(gB, gL, vL), up); }`).replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += diffuseColor.rgb * vL * 0.1;');
});
const lamp = () => new THREE.MeshBasicMaterial({ color: C.lamp }), glow = c => new THREE.MeshBasicMaterial({ color: new THREE.Color(c).convertSRGBToLinear() });
// ---- the meadow of nature.js: the same colours and patches as in the city (city_mat.js meadow / GrassLight / plantMaterial), written in GLSL
const MEAD = () => { const N = Nature.COL, v = k => { const c = lin(N[k]); return `vec3(${c.toArray().map(x => x.toFixed(4))})`; }, w = `vec2(${Nature.WIND.map(x => x.toFixed(3))})`; return `
float h21(vec2 p) { vec3 q = fract(vec3(p.xyx) * vec3(0.1031, 0.1030, 0.0973)); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float vn(vec2 p) { vec2 i = floor(p), f = fract(p), u = f * f * (3.0 - 2.0 * f); return mix(mix(h21(i), h21(i + vec2(1.0, 0.0)), u.x), mix(h21(i + vec2(0.0, 1.0)), h21(i + vec2(1.0, 1.0)), u.x), u.y); }
vec3 meadow(vec2 p, float px) { float a = dot(p, ${w}), b = p.y * ${w}.x - p.x * ${w}.y, near = 1.0 - smoothstep(0.03, 0.16, px), k = b * 3.1 + vn(p * 0.9) * 1.3, tooth = (abs(fract(k) - 0.5) * 2.0 * (h21(vec2(floor(k - 0.5), 3.0)) * 0.6 + 0.4) - 0.4) * near;
  float n = vn(vec2(a / 30.0, b / 11.0)) * 0.58 + vn(vec2(a / 10.0, b / 3.6) + 9.0) * 0.28 + vn(vec2(a / 3.0, b / 1.2) + 31.0) * 0.14 + tooth * 0.03, s = vn(vec2(a / 75.0, b / 30.0) + 77.0) * 0.72 + vn(vec2(a / 15.0, b / 6.0) + 5.0) * 0.28 + tooth * 0.016, w = max(px * 0.02, 0.003);
  vec3 c = mix(${v('g1')}, ${v('g2')}, smoothstep(-w, w, n - 0.44)); c = mix(c, ${v('lime')}, smoothstep(-w, w, n - 0.555)); c = mix(c, ${v('dark')}, smoothstep(-w, w, s - 0.66) * 0.96); return mix(c, mix(${v('g2')}, ${v('lime')}, 0.3), smoothstep(0.15, 1.6, px) * 0.72); }`; };
const v3 = h => `vec3(${lin(h).toArray().map(x => x.toFixed(4))})`;
const grassy = (sh, vs, begin, fs, col) => {
  sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>' + vs).replace('#include <beginnormal_vertex>', 'vec3 objectNormal = vec3(0.0, 1.0, 0.0);').replace('#include <begin_vertex>', begin);
  sh.fragmentShader = sh.fragmentShader.replace(STEP, 'vec3 getGradientIrradiance(vec3 n, vec3 l) { return vec3(1.0); }').replace('#include <common>', '#include <common>' + fs).replace('#include <color_fragment>', col)
    .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
  { vec3 k = mix(diffuseColor.rgb * 0.3, vec3(${lin(Nature.COL.shade).toArray().map(x => x.toFixed(4))}), 0.72); float a = smoothstep(0.32, 0.68, reflectedLight.directDiffuse.r / max(diffuseColor.r * 0.845, 0.0001)); reflectedLight.directDiffuse = (diffuseColor.rgb - k) * a; reflectedLight.indirectDiffuse = k; }`); };
const ground = () => one.gr || (one.gr = toon({ color: 0xffffff, side: THREE.DoubleSide }, function ground(sh) { grassy(sh, '\nattribute float dk; varying vec3 vGr;', '#include <begin_vertex>\nvGr = vec3((modelMatrix * vec4(position, 1.0)).xz, dk);', '\nvarying vec3 vGr;' + MEAD(), `diffuseColor.rgb = mix(meadow(vGr.xy, max(fwidth(vGr.x), fwidth(vGr.y))), ${v3(Island.COL.root)}, vGr.z);`); }));
// the coast (island.js): the same as RockLight and seaMaterial in city_mat.js
const rock = () => one.rk || (one.rk = toon({ color: 0xffffff, vertexColors: true }, function rock(sh) { sh.fragmentShader = sh.fragmentShader.replace(STEP, 'vec3 getGradientIrradiance(vec3 n, vec3 l) { float d = dot(n, l), w = clamp(fwidth(d), 0.004, 0.03); return vec3(smoothstep(-w, w, d - 0.06) * mix(0.93, 1.0, smoothstep(-w, w, d - 0.5))); }')
  .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
  { vec3 k = diffuseColor.rgb; k *= k.b > k.r * 1.5 ? vec3(0.9) : vec3(0.125, 0.33, 1.02); float a = clamp(reflectedLight.directDiffuse.r / max(diffuseColor.r * 0.845, 0.0001), 0.0, 1.0); reflectedLight.directDiffuse = (diffuseColor.rgb - k) * a; reflectedLight.indirectDiffuse = k; }`); }));
const sea = sun => one.sea || (one.sea = new THREE.ShaderMaterial({ uniforms: { isl: { value: [...Array(8)].map(() => new THREE.Vector3(1e6, 1e6, 0)) }, per: { value: 100 }, tm: { value: 0 } }, vertexShader: 'attribute float sd, su; varying vec2 vS; varying vec3 vP; varying float vD; void main() { vS = vec2(sd, su); vP = position; vec4 p = modelViewMatrix * vec4(position, 1.0); vD = -p.z; gl_Position = projectionMatrix * p; }',
  fragmentShader: `uniform vec3 isl[8]; uniform float per, tm; varying vec2 vS; varying vec3 vP; varying float vD;${MEAD()}
float cut(float w, float x) { return smoothstep(-w, w, x); }
void main() { vec2 p = vP.xz; float px = max(fwidth(p.x), fwidth(p.y)), sd = vS.x; for (int i = 0; i < 8; i++) sd = min(sd, distance(p, isl[i].xy) - isl[i].z);
  float a = p.x * 0.94 + p.y * 0.34, b = p.y * 0.94 - p.x * 0.34, n1 = vn(vec2(a / 46.0, b / 9.0)), n2 = vn(vec2(a / 15.0 + tm * 0.035, b / 2.6 + tm * 0.11) + 17.0), s = sd * (n1 * 0.5 + 0.78) + n2 * 7.0; sd += sin(tm * 0.75 + n1 * 9.0) * 1.1;
  vec3 c = mix(${v3(Island.COL.t1)}, ${v3(Island.COL.t2)}, smoothstep(9.0, 38.0, s)); c = mix(c, ${v3(Island.COL.t3)}, smoothstep(42.0, 120.0, s)); c = mix(c, ${v3(Island.COL.t4)}, smoothstep(120.0, 420.0, s));
  float f = n2 * 0.6 + n1 * 0.4, fade = 1.0 - smoothstep(0.5, 4.0, px), w = max(px * 0.12, 0.004); c *= mix(1.0, 0.9, cut(w, f - 0.57) * fade); c *= mix(1.0, 1.17, cut(w, 0.36 - f) * fade);
  float l1 = vn(p / 5.5 + vn(p / 2.4 + tm * 0.16) * 0.8 + vec2(tm * 0.05, tm * -0.03)), l2 = vn(p / 2.7 + vn(p / 1.6 - tm * 0.2) * 0.5 + 50.0), wl = max(px * 0.16, 0.004), foam = cut(w, (1.2 + l1 * 4.4 - sd) * 0.2);
  if (sd < 17.0) foam = max(foam, cut(wl, 0.075 * (1.0 - smoothstep(3.0, 17.0, sd)) - abs(l1 - 0.5))); if (sd < 9.0) foam = max(foam, cut(wl, 0.05 * (1.0 - smoothstep(2.0, 9.0, sd)) - abs(l2 - 0.5)));
  float u = vS.y * per, k = (vS.x + (vn(vec2(u / 70.0, 3.0)) - 0.5) * 12.0 + tm * 1.7) / 29.0, i = mod(floor(k), 64.0), y = fract(k), x = u + i * 41.0, on = smoothstep(0.52, 0.8, vn(vec2(x / 40.0, i * 5.3 + 9.0))) * smoothstep(0.0, 0.012, vS.y) * (1.0 - smoothstep(0.988, 1.0, vS.y)) * smoothstep(13.0, 34.0, vS.x) * (1.0 - smoothstep(190.0, 250.0, vS.x)), bump = abs(vn(vec2(x / 3.2, i)) - 0.5) * on * 0.075, wy = max(px * 0.03, 0.004);
  if (on > 0.001) foam = max(foam, cut(wy, min(y - 0.5 + bump, 0.5 + on * 0.032 - y)) * (1.0 - smoothstep(1.2, 5.0, px))); c = mix(c, ${v3(Island.COL.foam)}, foam);
  vec2 v = p - cameraPosition.xz, z = vec2(${sun[0].toFixed(4)}, ${sun[2].toFixed(4)}); z = normalize(z); float dd = length(v), al = dot(v / dd, z), row = log2(dd) * 15.0, ri = floor(row), lat = (v.y * z.x - v.x * z.y) / dd * 26.0 + h21(vec2(ri, 4.0)) * 9.0, g = fract(h21(vec2(floor(lat), ri)) + tm * 0.22);
  if (g < smoothstep(0.93, 1.0, al) * 0.5 && abs(row - ri - 0.5) < 0.1 * (1.0 - abs(fract(lat) - 0.5) * 2.0)) c = mix(c, ${v3('dff6ff')}, smoothstep(90.0, 260.0, dd)); c = mix(c, ${v3(Island.COL.far)}, smoothstep(700.0, 2300.0, vD)); gl_FragColor = vec4(c, 1.0);
#include <encodings_fragment>
}` }));
const RANGE = { value: 45 }, plants = () => one.pl || (one.pl = toon({ color: 0xffffff, side: THREE.DoubleSide }, function plants(sh) { sh.uniforms.range = RANGE; const v = k => `vec3(${lin(Nature.COL[k]).toArray().map(x => x.toFixed(4))})`;
  grassy(sh, '\nattribute vec4 gi, cc; attribute vec2 ca; uniform float range; varying vec4 vC; varying vec3 vB;' + MEAD(), `vec3 root = vec3(gi.x, -0.02, gi.y); float gs = gi.w * (1.0 - smoothstep(range * 0.55, range, distance(root, cameraPosition) * (fract(gi.w * 37.0) * 0.35 + 0.82))), gc = cos(gi.z), gn = sin(gi.z);
  vec3 transformed = root + (vec3(position.x * gc - position.z * gn, position.y, position.x * gn + position.z * gc) + vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]) * ca.x + vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]) * ca.y) * gs; vC = cc; vB = meadow(gi.xy, 0.02);`,
    '\nvarying vec4 vC; varying vec3 vB;', `{ float t = vC.w; diffuseColor.rgb = t > 1.5 ? vC.rgb : mix(mix(vB, mix(vB, ${v('root')}, 0.75) * (1.0 - fract(vC.x * 7.0) * 0.14), smoothstep(0.08, 0.42, t)), mix(vB, ${v('tip')}, 0.8), smoothstep(0.3, 0.8, t) * smoothstep(0.15, 0.7, vC.x)); }`); }));
const ROAD = { T_Cesta: 'road', T_Chodnik: 'paving', T_Obrubnik: 'kerb' };
return { C, leafDepth, leafNone, solid, white, boxCol, boxMat, drawn, tint, glass, lamp, glow, plain, shapeGeo: g => BgShape(g), plant: () => plain('leaf', { side: THREE.DoubleSide }), leaves: () => one.lv || (one.lv = toon({ color: 0xffffff, vertexColors: true, side: THREE.DoubleSide }, function leaf(sh) { bun(sh); })),
  road: async t => plain(ROAD[t] || 'road'), ground, plants, RANGE, rock, sea, paint: () => one.pt || (one.pt = toon({ color: C.cream, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })) };
};
