// mycar.js - how the player's own steam car drives: gas, brake, steering, walls, people in front, slopes. No three.js here, so Generator/anime/cars/test/mycar_test.mjs runs it without a browser.
// It has the same fields as the other cars (cars.js draws it with them); getting in and out: hero.js, how she sits: seat() in hero_body.js.
import { cl, ease, wrap } from './hero_body.js';
const { sin, cos, tan, atan, atan2, sqrt, abs, min, max, ceil, sign, PI } = Math;
// what the car touches with: three circles [metres ahead of the middle, radius]; speeds in m/s: usual, with Shift (the stick far out), backwards; GRIP = how hard it may turn, m/s2
export const BODY = [[.80, .68], [-.02, .74], [-.86, .68]], TOP = 7.5, FAST = 12.5, BACK = 2.8, GRIP = 5.2, LOCK = .60;
// c = the car { x, y, z, yaw, v, steer, m = its measures }, ix / iy = steering and gas -1..1, o = { push(x, z, y, r) -> [x, z, how far it was pushed], ground(x, z), people: [{ s: { x, y, z } }], stop = the driver brakes to get out }
export const driveCar = (c, dt, ix, iy, fast, o) => {
  const m = c.m, wb = m.ax[0] - m.ax[1], up = sin(c.pitch || 0), sg = c.v < 0 ? -1 : 1, v0 = c.v; let a, S = sin(c.yaw), C = cos(c.yaw);
  if (o.stop) a = -c.v * 6 - sg * 3; else if (iy > .1) { const top = (fast ? FAST : TOP) * (up > 0 ? 1 / (1 + 2.5 * up) : 1) * (.35 + .65 * min(1, iy * 1.15)); a = c.v < 0 ? 7 : c.v < top ? (fast ? 4.2 : 3.2) * cl((top - c.v) * .9, 0, 1) : (top - c.v) * .5; }
  else if (iy < -.1) a = c.v > .25 ? -8.5 : c.v > -BACK ? -2.4 : 0; else a = abs(c.v) < .4 ? -c.v * 6 : -sg * (.7 + abs(c.v) * .28);
  c.v = cl(c.v + a * dt, -BACK, FAST + 1); if ((o.stop || abs(iy) <= .1) && (abs(c.v) < .03 || v0 * c.v < 0)) c.v = 0;
  // nobody is run over: it stops before people, however hard the gas is pressed
  if (c.v) { const d = c.v > 0 ? 1 : -1, nose = d > 0 ? m.zf : -m.zr; for (const p of o.people || []) { const x = p.s.x - c.x, z = p.s.z - c.z, f = (x * S + z * C) * d, l = abs(x * C - z * S); if (f < .4 || f > nose + 14 || l > 1.04 || abs(p.s.y - c.y) > 2) continue; const top = sqrt(16 * max(0, f - nose - .45)) + max(0, (p.s.v || 0) * cos((p.s.yaw || 0) - c.yaw) * d); if (abs(c.v) > top) c.v = d * top; } }
  // it turns around the back wheels; the faster, the less
  const v = abs(c.v), lim = min(LOCK, atan(wb * GRIP / max(v * v, .01))); c.steer += (cl(-ix * lim, -lim, lim) - c.steer) * ease(v > 5 ? 8 : 6, dt); c.steer = cl(c.steer, -LOCK, LOCK); const w = c.v * tan(cl(c.steer, -lim, lim)) / wb, x0 = c.x, z0 = c.z, yaw0 = c.yaw; let hit = false;
  for (let n = max(1, ceil(v * dt / .2)), i = 0; i < n; i++) { const h = dt / n, X = c.x + sin(c.yaw) * (m.ax[1] + c.v * h), Z = c.z + cos(c.yaw) * (m.ax[1] + c.v * h); c.yaw = wrap(c.yaw + w * h); c.x = X - sin(c.yaw) * m.ax[1]; c.z = Z - cos(c.yaw) * m.ax[1];
    for (const [d, r] of BODY) { const q = o.push(c.x + sin(c.yaw) * d, c.z + cos(c.yaw) * d, c.y, r); if (!q[2] && !q[3]) continue; hit = true; c.x += q[2]; c.z += q[3]; if (abs(d) > .1) c.yaw = wrap(c.yaw + cl((q[2] * cos(c.yaw) - q[3] * sin(c.yaw)) * sign(d) * .7, -1.8 * h, 1.8 * h)); } }
  if (hit && v > .05) { const real = ((c.x - x0) * S + (c.z - z0) * C) / dt * sign(c.v); if (real < v * .85) c.v += (sign(c.v) * max(0, real) - c.v) * ease(real < v * .25 ? 25 : 4, dt); }   // into a wall it stops, along a wall it only slows down
  // the four wheels on the ground: how it stands, and the soft springs
  S = sin(c.yaw); C = cos(c.yaw); const g = (x, z) => o.ground(c.x + C * x + S * z, c.z - S * x + C * z), fl = g(.6, m.ax[0]), fr = g(-.6, m.ax[0]), rl = g(.6, m.ax[1]), rr = g(-.6, m.ax[1]), k = c.gf == null ? 1 : ease(15, dt), T = atan2(fl + rl - fr - rr, 2.4); c.gf = (c.gf ?? 0) + ((fl + fr) / 2 - (c.gf ?? 0)) * k; c.gr = (c.gr ?? 0) + ((rl + rr) / 2 - (c.gr ?? 0)) * k; c.tilt += (T - c.tilt) * k; c.pitch = atan2(c.gf - c.gr, wb); c.y = c.gr + (c.gf - c.gr) * -m.ax[1] / wb;
  c.t += dt; c.roll = (c.roll + c.v * dt / m.r) % (PI * 2); c.acc += ((c.v - v0) / dt - c.acc) * ease(8, dt); c.dive += (cl(-c.acc * .009, -.04, .06) - c.dive) * ease(7, dt); const wv = wrap(c.yaw - yaw0) / dt; c.w = wv; c.lean += (cl(wv * c.v * .012, -.06, .06) - c.lean) * ease(6, dt); return hit; };
