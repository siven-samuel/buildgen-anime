// pace.js - keeps the city fluent while the camera moves. Two things can be lowered: res = resolution (picture points per CSS pixel) and geo = detail of houses (1 = full).
// A step down stays only when the frames really got shorter. A phone that is held up by triangles or by the processor gains nothing from a blurred picture, so it keeps a sharp one.
// No three.js here: anime/phone/test/pace_test.mjs runs it with imagined phones.
export const makePace = o => {
  const P = { res: o.start, geo: o.geo0 ?? 1, ms: 0, log: [] }, LATE = 21, OK = 17.6, N = 16, SETTLE = 4, WAIT = 20000, MOST = 160000;
  // lowest / highest value, f = one step up. A step down is a double one: the screen shows whole refreshes only, a small gain would not be seen; what was too much is given back by the steps up.
  // dead / cap = no use to try it lower / higher before this time, nd / nc = how long the next such pause is, down = when it went down last, bad = the value that was too much (steps below it need not wait)
  const K = { res: { lo: o.lo, hi: o.hi, f: .8 }, geo: { lo: o.geo ?? .4, hi: 1, f: .8 } }; for (const k in K) Object.assign(K[k], { dead: 0, cap: 0, nd: WAIT, nc: WAIT / 4, down: -1e9, bad: 1e9 });
  let A = [], skip = SETTLE, good = 0, tr = null;
  const set = (k, v, why) => { P[k] = v; A = []; skip = SETTLE; P.log.push(`${k} ${v.toFixed(2)} ${why}`); if (P.log.length > 40) P.log.shift(); };
  // it was too much: the next step up waits, every time longer, so the picture does not change to and fro
  const hold = (q, t, v) => { q.bad = v; if (t - q.down > MOST) q.nc = WAIT / 4; q.down = t; q.cap = t + q.nc; q.nc = Math.min(q.nc * 2, MOST); };
  // one frame of a moving camera took dt ms, t = time now
  P.tick = (dt, t) => { if (skip > 0) { skip--; return; } A.push(dt); if (A.length < N) return; const top = [...A].sort((a, b) => a - b)[N >> 1] * 3, B = A.filter(v => v < top), ms = P.ms = B.reduce((a, b) => a + b, 0) / B.length; A = [];   // without the pauses: loading, cleaning of memory
    if (tr) { const { k, was, from, up } = tr, q = K[k], now = P[k]; tr = null; if (up ? ms > LATE : ms > from * .9) { set(k, was, up ? 'back: too slow' : 'back: no gain'); if (up) hold(q, t, now); else { q.dead = t + q.nd; q.nd = Math.min(q.nd * 2, MOST); } return; } if (!up) { q.nd = WAIT; hold(q, t, was); } }
    if (ms > LATE) { good = 0; const k = ['res', 'geo'].find(k => P[k] > K[k].lo + .01 && t >= K[k].dead); if (k) { tr = { k, was: P[k], from: ms }; set(k, Math.max(K[k].lo, P[k] * K[k].f ** 2), 'try'); } }
    else if (ms < OK && ++good >= (ms < 12 ? 1 : 3)) { good = 0; const k = ['geo', 'res'].find(k => P[k] < K[k].hi - .01 && (t >= K[k].cap || Math.min(K[k].hi, P[k] / K[k].f) < K[k].bad - .01)); if (k) { tr = { k, was: P[k], up: 1 }; set(k, Math.min(K[k].hi, P[k] / K[k].f), 'up'); } } };
  return P;
};
