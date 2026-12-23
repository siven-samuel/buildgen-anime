// view_mat.js - flat anime materials, no textures. Colours: ../anime/palette.json (copied to data/palette.json by build_panel.py).
// Everything solid shares ONE material (vertex colour x instance colour), which keeps the shader count and the phone's work low.
window.BgMat = (PALETTE, U) => {
const lin = h => new THREE.Color('#' + h.replace('#', '')).convertSRGBToLinear(), C = {}; for (const k in PALETTE) if (k !== '_') C[k] = lin(PALETTE[k][1]);
// light in three flat steps (soft edge of about one pixel) instead of a gradient
const STEP = `vec3 getGradientIrradiance(vec3 n, vec3 l) { float d = dot(n, l), w = max(fwidth(d), 0.004); return vec3(mix(mix(0.06, 0.80, smoothstep(-w, w, d)), 1.0, smoothstep(0.42 - w, 0.42 + w, d))); }`;
const toon = (o, f) => { const m = new THREE.MeshToonMaterial(o); m.onBeforeCompile = sh => { sh.fragmentShader = sh.fragmentShader.replace('#include <gradientmap_pars_fragment>', STEP); if (f) f(sh); }; m.customProgramCacheKey = () => 'anime' + (f ? f.name : ''); return m; };
const solid = toon({ color: 0xffffff, vertexColors: true }), one = {}, plain = (k, o) => one[k] || (one[k] = toon(Object.assign({ color: C[k] }, o)));
const white = toon({ color: 0xffffff });                                // boxes: the whole colour is the instance colour
// which palette colour a wall / roof box has when the building sets no tint
const BOX = { Kamen: 'stone', Tram: 'cream', Omietka: 'wall', Tehla: 'brick', Dosky: 'boards', Strecha: 'slate', Komin: 'brick', Podklad: 'stone_dark', Cesta: 'road', Zem: 'paving' };
const boxCol = n => C[BOX[(/^SM_Zn_[A-Za-z]+_([A-Za-z]+)/.exec(n) || [])[1]] || 'stone'];
// wall drawing without a texture: courses are computed from the world position, so neighbouring walls line up. Far away the lines fade into the plain colour.
// kinds: 1 bricks, 2 horizontal boards, 3 round shingles, 4 roof slates (the course itself is a box, only the joints are drawn), 5 bricks on the brick-coloured faces of a model
const PAT = { Tehla: 1, Komin: 1, Dosky: 2, Omietka: 3, Strecha: 4 }, PM = {};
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
  { vec3 N = normalize(vWN); bool on = ${kind === 4 ? 'N.y > 0.2' : kind === 5 ? 'abs(N.y) < 0.5 && min(distance(vColor, bA), distance(vColor, bB)) < 0.02' : 'abs(N.y) < 0.5'};
    vec3 T = normalize(vec3(-N.z, 0.0001, N.x)); float u = dot(vW, T), v = vW.y;
    vec2 z = ${{ 1: 'vec2(0.24, 0.085)', 5: 'vec2(0.20, 0.075)', 2: 'vec2(2.6, 0.17)', 3: 'vec2(0.19, 0.17)', 4: 'vec2(0.30, 1.0)' }[kind]}, P = vec2(u, v) / z; vec2 fw = max(fwidth(P), vec2(0.0001)) * z;
    float row = floor(P.y), px = max(fw.x, fw.y), line = 0.0, dark = ${kind === 4 ? '0.45' : kind === 3 ? '0.5' : '0.42'};
    ${{ 1: `P.x += 0.5 * mod(row, 2.0); vec2 c = vec2(floor(P.x), row), f = (P - c) * z; line = max(ln(min(f.x, z.x - f.x), 0.005, px), ln(min(f.y, z.y - f.y), 0.005, px)); dark = 1.32;`,
        2: `P.x += h21(vec2(row, 3.0)) * 7.0; vec2 c = vec2(floor(P.x), row), f = (P - c) * z; line = max(ln(min(f.x, z.x - f.x), 0.004, px), ln(f.y, 0.016, px));`,
        3: `float o = 0.5 * mod(row, 2.0); vec2 c = vec2(floor(P.x + o), row), f = (P + vec2(o, 0.0) - c) * z; float r = z.x * 0.5, a = f.x - r, e = r - sqrt(max(0.0, r * r - a * a)); e *= 0.8;
      if (f.y < e) { row -= 1.0; o = 0.5 * mod(row, 2.0); c = vec2(floor(P.x + o), row); f = (P + vec2(o, 0.0) - c) * z; line = ln(e - (f.y - z.y), 0.013, px); }
      else line = ln(min(f.x, z.x - f.x), 0.003, px) * step(f.y, z.y);`,
        4: `P.x += vS; vec2 c = vec2(floor(P.x), floor(vS * 17.0)); float fx = (P.x - c.x) * z.x; line = ln(min(fx, z.x - fx), 0.006, fw.x); px = fw.x * 0.5;` }[kind === 5 ? 1 : kind]}
    float near = 1.0 - smoothstep(${{ 2: '0.05, 0.15', 3: '0.05, 0.14', 4: '0.05, 0.14' }[kind] || '0.028, 0.08'}, px), k = h21(c + 7.0), t = k < 0.16 ? 0.90 : k > 0.86 ? 1.07 : 1.0;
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
  { vec3 s = max(gX - gN, 0.01), q = (vO - gN) / s; float a = s.x > s.z ? q.x * s.x : q.z * s.z, t = fract((a * 0.9 + (vO.y - gN.y)) / 1.5), k = step(0.30, t) * step(t, 0.47) + step(0.53, t) * step(t, 0.58);
    diffuseColor.rgb = mix(mix(gA, gB, k * 0.8), mix(gL, vec3(1.0, 0.95, 0.75), k * 0.6), vL); }`).replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += diffuseColor.rgb * vL * 0.2;');
});
const lamp = () => new THREE.MeshBasicMaterial({ color: C.lamp }), glow = c => new THREE.MeshBasicMaterial({ color: new THREE.Color(c).convertSRGBToLinear() });
const ROAD = { T_Cesta: 'road', T_Chodnik: 'paving', T_Obrubnik: 'kerb' };
return { C, solid, white, boxCol, boxMat, drawn, tint, glass, lamp, glow, plain, shapeGeo: g => BgShape(g), plant: () => plain('leaf', { side: THREE.DoubleSide }), leaves: () => one.lv || (one.lv = toon({ color: 0xffffff, vertexColors: true, side: THREE.DoubleSide })),
  road: async t => plain(ROAD[t] || 'road'), ground: () => plain('grass'), paint: () => one.pt || (one.pt = toon({ color: C.cream, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })) };
};
