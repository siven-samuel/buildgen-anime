// hero_body.js - how the girl moves. Nothing is recorded, every step is computed: a foot on the ground keeps its place in the world, the other one flies to where the body
// will be, the knees follow (two-bone IK), hips, chest, arms, hair and the ends of the scarf go along. No three.js here, so it can be tested without a browser.
// Axes: x = her left, y = up, z = forward (yaw turns z to x). Angles in radians, turning around x by + leans forward / swings a hanging arm back.
const { sin, cos, sqrt, min, max, abs, PI, hypot, atan2, exp } = Math, TAU = PI * 2, RAD = PI / 180;
export const cl = (x, a, b) => min(b, max(a, x)), sm = (a, b, x) => { const t = cl((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }, mix = (a, b, t) => a + (b - a) * t, wrap = a => atan2(sin(a), cos(a)), frac = x => x - Math.floor(x), ease = (r, dt) => 1 - exp(-r * dt);
// 3 x 3 matrices in rows
const RX = a => { const c = cos(a), s = sin(a); return [1, 0, 0, 0, c, -s, 0, s, c]; }, RY = a => { const c = cos(a), s = sin(a); return [c, 0, s, 0, 1, 0, -s, 0, c]; }, RZ = a => { const c = cos(a), s = sin(a); return [c, -s, 0, s, c, 0, 0, 0, 1]; };
const mul = (a, b) => { const o = new Array(9); for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) o[i * 3 + j] = a[i * 3] * b[j] + a[i * 3 + 1] * b[3 + j] + a[i * 3 + 2] * b[6 + j]; return o; };
const ap = (m, v) => [m[0] * v[0] + m[1] * v[1] + m[2] * v[2], m[3] * v[0] + m[4] * v[1] + m[5] * v[2], m[6] * v[0] + m[7] * v[1] + m[8] * v[2]], add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]], sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], sc = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
const dt3 = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], nrm = a => sc(a, 1 / (hypot(...a) || 1));
const axis = (u, a) => { const c = cos(a), s = sin(a), k = 1 - c, [x, y, z] = u; return [c + x * x * k, x * y * k - z * s, x * z * k + y * s, y * x * k + z * s, c + y * y * k, y * z * k - x * s, z * x * k - y * s, z * y * k + x * s, c + z * z * k]; };
const frame = (a, h) => { const c = cross(a, h); return [a[0], h[0], c[0], a[1], h[1], c[1], a[2], h[2], c[2]]; }, T = m => [m[0], m[3], m[6], m[1], m[4], m[7], m[2], m[5], m[8]], eul = (y, p, r) => mul(RY(y), mul(RX(p), RZ(r)));
// the shoe rolls over its sole: for every tilt (degrees, + = heel up) how far the ankle moves forward and how high it is. P = [y, z] of the sole from the ankle
export const rollOf = P => {
  const O = {}, at = (t, p) => [p[0] * cos(t) - p[1] * sin(t), p[0] * sin(t) + p[1] * cos(t)];
  for (const d of [1, -1]) { let k = P.reduce((a, b) => b[0] < a[0] - .004 || b[0] < a[0] + .004 && b[1] * d > a[1] * d ? b : a), z = at(0, k)[1]; O[0] = [0, -k[0]];
    for (let g = 1; g <= 110; g++) { const t = d * g * RAD, a = z - at(t, k)[1]; let q = k, y = 1e9; for (const p of P) { const h = at(t, p)[0]; if (h < y) { y = h; q = p; } } k = q; z = a + at(t, k)[1]; O[d * g] = [a, -y]; } }
  return a => { const g = cl(a / RAD, -109, 109), i = Math.floor(g), f = g - i, p = O[i], q = O[i + 1]; return [mix(p[0], q[0], f), mix(p[1], q[1], f)]; };
};
class Spring { constructor(k, c) { this.k = k; this.c = c; this.x = 0; this.v = 0; } to(t, dt) { for (let n = Math.ceil(dt / .012), h = dt / n; n--;) { this.v += ((t - this.x) * this.k - this.v * this.c) * h; this.x += this.v * h; } return this.x; } }

export class Body {
  constructor(bones, sole) {                                              // bones = [[name, parent, x, y, z]], sole = points of the left shoe [y, z] from the ankle
    this.id = {}; bones.forEach((b, i) => { this.id[b[0]] = i; }); this.B = bones.map(b => [b[2], b[3], b[4]]); this.roll = rollOf(sole); this.rows = new Float32Array(bones.length * 12); this.R = []; this.P = [];
    this.F = ['L', 'R'].map((n, k) => ({ k, n, side: k ? -1 : 1, P: [0, 0, 0], yaw: 0, air: false, s: 0, q: .5, th: 0, th0: 0, lp: 0, to: [0, 0, 0] })); this.ph = 0; this.run = 0; this.go = 0; this.t = 0; this.was = false; this.dy = 0; this.jump = 0; this.ar = 0; this.lead = 0; this.vy = 0; this.sk = [[0, 0], [0, 0]]; this.inv = null;
    const L = n => this.B[this.id[n]]; this.l1 = hypot(...sub(L('shinL'), L('thighL'))); this.l2 = hypot(...sub(L('footL'), L('shinL'))); this.rest = L('footL');
    this.dip = new Spring(170, 19); this.hair = [new Spring(130, 9), new Spring(130, 9)]; this.tail = [0, 1].map(() => [new Spring(46, 5.5), new Spring(40, 5), new Spring(60, 6), new Spring(52, 5)]); this.lean = new Spring(60, 14); this.bank = new Spring(60, 14); }
  spot(s, f, w, z, yaw = s.yaw) { const a = f.side * w, b = z + this.rest[2]; return [s.x + cos(yaw) * a + sin(yaw) * b, 0, s.z - sin(yaw) * a + cos(yaw) * b]; }   // place of a foot next to the body
  place(s) { for (const f of this.F) { f.P = this.spot(s, f, this.rest[0], 0); f.P[1] = s.gy(f.P[0], f.P[2]); f.yaw = s.yaw; f.air = false; f.th = 0; f.q = .5; } this.go = this.run = 0; this.was = false; }
  // s = { x, y, z, yaw, v = speed forward, w = turning, acc, air = in a jump, vy, look: [yaw, pitch] of the head, gy(x, z) = ground, idle = 0..1 strength of breathing }
  tick(dt, s) {
    const F = this.F, mv = s.v > .15 && !s.air, run = this.run += (sm(2.1, 3.2, s.v) - this.run) * ease(8, dt), go = this.go += ((mv ? 1 : 0) - this.go) * ease(mv ? 10 : 7, dt), am = this.am = (this.am || 0) + (sm(.2, 1.4, s.v) - (this.am || 0)) * ease(8, dt), v = max(s.v, .35), D = mix(.62, .31, run), TT = mix((.62 + .4 * v) / v, .62, run); this.t += dt;
    const thO = mix(mix(16, 45, am), 62, run) * RAD, thL = -mix(mix(4, 17, am), 6, run) * RAD * go;   // tilt of the shoe when it leaves and when it lands
    const lift = (f, p0 = D) => { f.air = true; f.s = 0; f.p0 = min(p0, .9); f.from = f.P.slice(); f.yaw0 = f.yaw; f.th0 = f.th; }, land = f => { f.air = false; f.P = f.to.slice(); f.yaw = f.yawT; f.q = 0; };
    // a jump: both feet leave the ground, the knees bend, before the ground comes the legs stretch again and then the knees take the blow
    if (s.air) { if (!this.jump) { this.jump = 1; this.lead = F[0].ank && F[1].ank && F[0].ank[2] < F[1].ank[2] ? 1 : 0; for (const f of F) if (!f.air) lift(f); } this.vy = s.vy; }
    else if (this.jump) { this.jump = 0; this.dip.v += max(this.vy, -5) * mix(.75, .45, run); for (const f of F) { const a = f.fly || this.rest, x = s.x + cos(s.yaw) * a[0] + sin(s.yaw) * a[2], z = s.z - sin(s.yaw) * a[0] + cos(s.yaw) * a[2]; f.P = [x, s.gy(x, z), z]; f.yaw = f.yawT = s.yaw; f.to = f.P.slice(); f.air = f.land = false; f.q = .3; } }
    this.ar += ((s.air ? 1 : 0) - this.ar) * ease(s.air ? 9 : 7, dt);
    if (mv) {
      if (!this.was) { const back = f => (f.P[0] - s.x) * sin(s.yaw) + (f.P[2] - s.z) * cos(s.yaw), k = F[0].air ? 0 : F[1].air ? 1 : abs(back(F[0]) - back(F[1])) > .03 ? (back(F[0]) < back(F[1]) ? 0 : 1) : s.w > 0 ? 0 : 1; const p0 = F[k].air ? D + F[k].s * (1 - D) : D * .42 + .5; this.ph = frac(p0 - k * .5); if (!F[k].air) lift(F[k], p0); else F[k].p0 = D; for (const f of F) f.lp = frac(this.ph + f.k * .5); }
      this.ph = frac(this.ph + dt / TT);
      for (const f of F) { const p = frac(this.ph + f.k * .5), w = p < f.lp - .5; f.lp = p;
        if (f.air) { f.s = w ? 1 : p >= f.p0 ? max(f.s, (p - f.p0) / (1 - f.p0)) : f.s + dt / ((1 - f.p0) * TT); if (f.s >= 1) f.land = true; } else { if (p >= D && p < .97 || f.far) lift(f, max(p, D)); f.q = p / D; } }
    } else if (!s.air) {
      for (const f of F) if (f.air) { f.s += dt / .27; if (f.s >= 1) f.land = true; }
      if (!F[0].air && !F[1].air && !this.jump) { const e = F.map(f => { const r = this.spot(s, f, this.rest[0], 0); return hypot(f.P[0] - r[0], f.P[2] - r[2]) + abs(wrap(f.yaw - s.yaw)) * .16; }), k = e[0] > e[1] ? 0 : 1; if (e[k] > .055) lift(F[k]); }
    } this.was = mv;
    // ---- body: hips go up and down, to the standing foot and forward with the flying leg; chest and arms the other way round
    const ph = this.ph, cL = cos(TAU * (ph - D / 2)) * go, c2 = cos(2 * TAU * (ph - D / 2)), c0 = cos(TAU * ph) * go, id = s.idle * (1 - go), t = this.t, br = sin(t * 1.75) * id, lean = this.lean.to(cl(s.acc * .016, -.10, .14), dt), bank = this.bank.to(-cl(atan2(s.w * s.v, 9.8), -.42, .42) * mix(.42, .62, run), dt);
    const dip = this.dip.to(s.air ? .02 : 0, dt), pos = [cL * mix(.016 * am, .006, run) + .009 * sin(t * .52) * id, mix(-.012 + .0022 * br, mix(-.029 + .015 * c2 * am, -.055 - .026 * c2, run), go) + dip, 0], hipP = go * mix(1.6, 7, run) * RAD + lean;
    const hips = eul(-c0 * mix(5 * am, 8, run) * RAD, hipP, cL * mix(2.4 * am, 3.2, run) * RAD + bank - .008 * sin(t * .52) * id), swing = cos(TAU * ph - .3) * go, chA = [swing * mix(4.5 * am, 10, run) * RAD + .012 * sin(t * .37) * id, hipP * 1.35 - .008 * br, bank * 1.2 - cL * mix(1.2 * am, 1.6, run) * RAD + .006 * sin(t * .52) * id];
    // ---- feet
    const Y = RY(s.yaw), Yi = RY(-s.yaw), toBody = p => ap(Yi, [p[0] - s.x, p[1] - s.y, p[2] - s.z]), hipJ = f => add(pos, add(this.B[0], ap(hips, sub(this.B[this.id['thigh' + f.n]], this.B[0])))), Lmax = (this.l1 + this.l2) * .9985; let low = 0;
    for (const f of F) {
      if (f.air && this.jump) { const q = this.tuck(s, f), e = ease(13, dt); f.fly = (f.fly || f.ank).map((v, i) => mix(v, q[i], e)); f.th = mix(f.th, q[3], e); f.yaw = s.yaw; f.A = f.fly; f.ank = f.A; continue; } f.fly = null;
      if (f.air) { const e0 = min(f.s, 1), rest = this.rest[0]; let to, ya = s.yaw;   // where it will land: the place of the body then + half a step
        if (mv) { const tl = (1 - e0) * (1 - f.p0) * TT; ya = s.yaw + cl(s.w * tl, -.6, .6); const a = s.yaw + cl(s.w * tl * .5, -.4, .4), q = { x: s.x + sin(a) * s.v * tl, z: s.z + cos(a) * s.v * tl, yaw: ya }; to = this.spot(q, f, mix(rest, mix(.064, .036, run), go), s.v * D * TT * mix(.42, .37, run)); } else to = this.spot(s, f, rest, 0);
        to[1] = s.gy(to[0], to[2]); f.to = to; f.yawT = ya; const e = mix(e0, sm(0, 1, e0), .75), up = to[1] - f.from[1], h = mix(.026, mix(.040, .20, run), go) * sin(PI * e0 ** .85) + (abs(up) > .02 ? .05 * sin(PI * e0) : 0), th = mix(f.th0, mv || go > .3 ? thL : 0, sm(.08, .86, e0)) + run * go * 34 * RAD * sin(PI * e0) * (1 - e0);
        const r = this.roll(th), dz = mix(this.roll(f.th0)[0], this.roll(thL)[0], e0), y = mix(f.from[1], to[1], up > 0 ? sm(0, .55, e0) : sm(.4, 1, e0)); f.yaw = f.yaw0 + wrap(ya - f.yaw0) * sm(.1, .95, e0); f.th = th; f.A = toBody([mix(f.from[0], to[0], e) + sin(f.yaw) * dz, y + r[1] + h, mix(f.from[2], to[2], e) + cos(f.yaw) * dz]);
        if (f.land) { f.land = false; land(f); } }
      else { const q = f.q, th = mv ? (q < .2 ? thL * (1 - sm(0, .2, q)) : thO * sm(mix(.46, .3, run), 1.02, q) ** 1.25) : 0; f.th = mv ? mix(f.th, th, q < .2 ? 1 : ease(60, dt)) : f.th + (0 - f.th) * ease(13, dt); const r = this.roll(f.th); f.A = toBody([f.P[0] + sin(f.yaw) * r[0], f.P[1] + r[1], f.P[2] + cos(f.yaw) * r[0]]); }
      const H = hipJ(f), g = hypot(f.A[0] - H[0], f.A[2] - H[2]), wt = f.air ? sm(.7, 1, f.s) * (go > .5 ? 1 : 0) : 1; f.far = !f.air && g > Lmax * .72 && f.q > .5; low = max(low, wt * (H[1] - f.A[1] - sqrt(max(.04, Lmax * Lmax - g * g)))); }
    this.dy += (max(0, low) - this.dy) * ease(low > this.dy ? 45 : 12, dt); pos[1] -= this.dy;   // hips come down when a leg would be too short
    // ---- bones
    const R = this.R, P = this.P, ID = this.id, set = (n, par, r) => { const i = ID[n], p = ID[par]; R[i] = r; P[i] = add(P[p], ap(R[p], sub(this.B[i], this.B[p]))); return i; };
    R[0] = hips; P[0] = add(this.B[0], pos); const hA = [-c0 * mix(5 * am, 8, run) * RAD, hipP, cL * mix(2.4 * am, 3.2, run) * RAD + bank]; set('spine', 'hips', eul(mix(hA[0], chA[0], .5), mix(hA[1], chA[1], .5), mix(hA[2], chA[2], .5))); set('chest', 'spine', eul(...chA));
    set('head', 'chest', eul(s.look[0], s.look[1] + hipP * .2 + .010 * c2 * go * (1 - run) + .008 * br, bank * .3 + .02 * sin(t * .41) * id));
    const bob = pos[1] - (this.lastY || 0); this.lastY = pos[1]; const hv = cl(bob / max(dt, .004), -1.2, 1.2), hb = this.hair[0].to(.012 * s.v + .10 * hv * go + .012 * sin(t * 1.1) * id - s.acc * .006, dt), hr = this.hair[1].to(cl(-s.w * .035, -.16, .16) - cL * .02, dt); set('hairb', 'head', mul(R[ID.head], eul(0, cl(hb, -.2, .3), hr)));
    for (const f of F) { const n = f.n, S = f.side, a = S * swing, fw = -a, sw = a * mix(4 + 13 * am, 32, run) * RAD + mix(-1, 10, run * go) * RAD - .25 * this.ar + .012 * sin(t * .9 + f.k) * id, lo = mix(mix(11, 10.5, go), 3, run * go) * RAD - .28 * this.ar, el = mix(9 + 1.5 * sin(t * .8 + f.k * 2) * id, mix(12 + 7 * fw * am, 94 + 8 * fw, run), go) * RAD + .35 * this.ar;
      const u = ID['uarm' + n], d = nrm(sub(this.B[u + 1], this.B[u])), hinge = nrm([-d[1], d[0], 0]); set('uarm' + n, 'chest', mul(R[ID.chest], mul(RY(-S * mix(2, 24, run * go) * RAD), mul(RX(sw), RZ(-S * lo))))); set('farm' + n, 'uarm' + n, mul(R[u], mul(axis(hinge, -el), RZ(-S * 3 * RAD)))); set('hand' + n, 'farm' + n, mul(R[u + 1], axis(hinge, -.05 - .10 * run * go)));
      // leg: the knee looks where the shoe looks
      const h = ID['thigh' + n], H = add(P[0], ap(hips, sub(this.B[h], this.B[0]))), l1 = this.l1, l2 = this.l2, D3 = sub(f.A, H), len = hypot(...D3), d2 = cl(len, .25, (l1 + l2) * .9995), U = sc(D3, 1 / len), yw = wrap(f.yaw - s.yaw), pf = [sin(yw * .6 + S * .06), 0, cos(yw * .6 + S * .06)], k = nrm(sub(pf, sc(U, dt3(pf, U)))), ca = cl((l1 * l1 + d2 * d2 - l2 * l2) / (2 * l1 * d2), -1, 1), sa = sqrt(1 - ca * ca), K = add(H, add(sc(U, l1 * ca), sc(k, l1 * sa))), A = add(H, sc(U, d2)), hx = nrm(cross(U, k));
      const t0 = nrm(sub(this.B[h + 1], this.B[h])), s0 = nrm(sub(this.B[h + 2], this.B[h + 1])), hb0 = v0 => nrm(cross(v0, [0, 0, 1])), G = (v1, v0) => mul(frame(v1, hx), T(frame(v0, hb0(v0)))); R[h] = G(nrm(sub(K, H)), t0); P[h] = H; R[h + 1] = G(nrm(sub(A, K)), s0); P[h + 1] = K; R[h + 2] = mul(RY(yw), RX(f.th)); P[h + 2] = A; this.cloth(f, H, K, A); f.ank = A; f.knee = Math.acos(cl(dt3(nrm(sub(K, H)), nrm(sub(A, K))), -1, 1));
      // ends of the scarf: blown back by the speed, swing with the steps
      const q = this.tail[f.k], w = sin(TAU * 2 * ph + S * .7) * go * mix(.05, .14, run) + .03 * sin(t * 1.3 + f.k * 1.7) * id, a1 = q[0].to(cl(.03 + .115 * s.v + w - hv * .22 * go - s.acc * .02, -.05, 1.15), dt), a2 = q[1].to(q[0].x + .05 * s.v + w * 1.6, dt), b1 = q[2].to(cl(-s.w * .10, -.45, .45) + cL * .05, dt), b2 = q[3].to(q[2].x * 1.5 + S * .02 * s.v, dt); set('tail1' + n, 'chest', eul(0, max(-.03, a1), b1)); set('tail2' + n, 'tail1' + n, eul(0, max(-.03, a2), b2)); }
    // the skirt: each half goes where its thigh pushes it (the other half a little too), falls back slowly; speed and falling lift the back
    for (const [i, up] of [[0, 0], [1, .10 * sm(0, 3, s.air ? -s.vy : 0) + max(0, s.acc) * .010 + .012 * s.v * go + (.012 * am + .05 * run) * go * (1 + sin(2 * TAU * ph))]]) for (const f of F) { const w = max(0, f.push[i], .4 * F[1 - f.k].push[i]) + up, q = this.sk[f.k]; q[i] = w > q[i] ? w : q[i] + (w - q[i]) * ease(9, dt); set((i ? 'skB' : 'skF') + f.n, 'hips', mul(hips, mul(RZ(mix(f.lat, F[1 - f.k].lat, .3)), RX((i ? 1 : -1) * q[i])))); }
    const W = this.rows; for (let i = 0; i < this.B.length; i++) { const M = mul(Y, R[i]), p = ap(Y, P[i]), b = ap(M, this.B[i]), o = i * 12, w = [s.x, s.y, s.z]; for (let r = 0; r < 3; r++) { W[o + r * 4] = M[r * 3]; W[o + r * 4 + 1] = M[r * 3 + 1]; W[o + r * 4 + 2] = M[r * 3 + 2]; W[o + r * 4 + 3] = p[r] - b[r] + w[r]; } }
    // is there anything to draw?
    let e = 0; for (const f of F) e = max(e, f.air ? 1 : 0, abs(f.th)); for (const q of [this.dip, this.hair[0], this.hair[1], ...this.tail.flat(), this.lean, this.bank]) e = max(e, abs(q.v) * .2); return mv || s.air || go > .004 || e > .004; }
  // how far a leg pushes the skirt away: the line from the belt that just touches the thigh and the top of the shin, against how the skirt hangs; L = length of the skirt. push = [front, back] in radians, lat = the leg to the side
  cloth(f, H, K, A) { const m = T(this.R[0]), o = this.P[0], B0 = this.B[0], px = [this.B[this.id['skF' + f.n]], this.B[this.id['skB' + f.n]]], L = .470, k = ap(m, sub(K, H)); f.push = [-9, -9]; f.lat = atan2(k[0], -k[1]);
    for (const [a, b, t, r] of [[H, K, .3, .074], [H, K, .5, .074], [H, K, .7, .073], [H, K, .85, .074], [H, K, 1, .078], [K, A, .12, .076], [K, A, .25, .070], [K, A, .4, .066]]) { const c = add(ap(m, sub([0, 1, 2].map(i => mix(a[i], b[i], t)), o)), B0);
      for (const i of [0, 1]) { const u = (c[2] - px[i][2]) * (i ? -1 : 1), v = px[i][1] - c[1], d = hypot(u, v); if (d > r) f.push[i] = max(f.push[i], (atan2(u, v) + (d * d - r * r < L * L ? Math.asin(r / d) : Math.acos(cl((L * L + d * d - r * r) / (2 * L * d), -1, 1))) - (i ? .262 : .170)) * sm(L + r, L + r * .55, d)); } } }
  tuck(s, f) { const e = sm(-2.3, .2, s.vy), a = f.k === this.lead, r = this.run; return [f.side * .085, .100 + (a ? .10 : .16 + .12 * r) * e, a ? .10 + .20 * r * e : -.12 - .20 * r * e, (a ? 14 : 14 + (24 + 20 * r) * e) * RAD]; }   // an ankle in a jump, seen from the body, and the tilt of the shoe
}
