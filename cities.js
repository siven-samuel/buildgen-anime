// cities.js - the world of several cities around the one in the middle (T0 of city.js): the next city is prepared by a worker (town_worker.js) and put together in small pieces while somebody walks,
// its island rises from the sea far away, a stone bridge (bridge.js) joins it with the road of the city before it; what is left far behind sinks again. Which cities there are and where they lie: world.js
import { makeBridge } from './bridge.js';
import { cut } from './cull.js';
const { min, max, abs, hypot } = Math, sm = (a, b, x) => { const t = max(0, min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
// C = what city.js lends: makeTown, fillTown, setWorld, fill, gone, together, island settings; list() -> { cur, L: [{ id, name, rect, get(offset) -> { ST, TPL, cp, wt, roads, boxes, houses } }] }
export const makeCities = C => {
  const { S, THREE, kit, TOUCH, EMBED, ISO, CUT } = C, T0 = S.towns[0], LOAD = TOUCH ? 420 : 800, KEEP = TOUCH ? 300 : 460, DROP = TOUCH ? 560 : 1100, MOST = TOUCH ? 1 : 2, STOP = {};   // LOAD / DROP = metres from the player to the shore of a city: it is loaded / it may go; at KEEP nobody sees people there any more; MOST = so many besides the one the player is in
  let L = [], OFF = [], cur = 0, key = '', think = 0, busy = null, name = '', nameT = 0; const ON = new Map(), BR = new Map(), WAIT = [], W = { ON, BR, get list() { return L; }, get off() { return OFF; }, err: null, doing: '' };   // doing = what is being made (for tests)
  // ---------------------------------------------------------------- the worker; without it the same work is done here (the picture stops for a moment)
  let wk = null, n = 0; const ASK = new Map(), prepare = q => new Promise((res, rej) => { const own = () => { try { const o = Town.prepare(THREE, q); o.IS = Object.assign({}, o.IS, { top: cut(o.IS.top, CUT), rock: cut(o.IS.rock, CUT) }); res(o); } catch (e) { rej(e); } };
    if (wk === null) try { wk = new Worker(new URL('./town_worker.js', import.meta.url), { type: 'module' }); wk.onmessage = e => { const a = ASK.get(e.data.id); if (!a) return; ASK.delete(e.data.id); if (e.data.err) { W.err = e.data.err; a.own(); } else a.res(e.data.out); }; wk.onerror = e => { W.err = e.message || 'worker'; wk = false; for (const a of ASK.values()) a.own(); ASK.clear(); }; } catch (e) { wk = false; } if (!wk) return own(); ASK.set(++n, { res, own }); wk.postMessage({ id: n, q, cell: CUT }); });
  // ---------------------------------------------------------------- where everything is. plan() is asked before T0 is built -> the middles of its two neighbours
  const to = i => [i - 1, i + 1].map(j => { if (!L[j]) return null; const r = L[j].rect, o = OFF[j]; return [(r[0] + r[1]) / 2 + o[0], (r[2] + r[3]) / 2 + o[1]]; });
  W.plan = () => { const q = C.list(); L = q.L; cur = q.cur; T0.i = cur; T0.city = L[cur] && L[cur].id; if (L.length < 2) { OFF = [[0, 0]]; drop(); return []; } OFF = World.places(L.map(c => c.rect), cur); 
    // what changed goes, the rest stays. Another city in the middle = other coordinates: everything goes
    if (key !== L[cur].id) { key = L[cur].id; drop(); } for (const [id, T] of [...ON]) { const i = L.findIndex(c => c.id === id); if (i >= 0 && T.ver === verOf(i)) { T.i = i; T.name = L[i].name; continue; } T.dead = true; ON.delete(id); if (busy === T) busy = null; for (const [k, b] of [...BR]) if (b.a === T || b.b === T) { BR.delete(k); lose(b.T); } lose(T); }
    for (const [k, b] of [...BR]) if (![...Array(L.length - 1).keys()].some(i => L[i].id + '-' + L[i + 1].id === k)) { BR.delete(k); lose(b.T); } return to(cur); };
  const verOf = i => JSON.stringify([L[i].ver, OFF[i], to(i)]);
  // T0 was built again: its road to the shore may start somewhere else
  W.changed = () => { for (const [k, b] of BR) if (b.a === T0 || b.b === T0) { if (b.key !== keyOf(b.a, b.b)) { lose(b.T); BR.delete(k); } } think = 0; };
  const drop = () => { for (const T of ON.values()) { T.dead = true; lose(T); } ON.clear(); for (const b of BR.values()) lose(b.T); BR.clear(); busy = null; };
  const lose = T => { const was = S.towns.includes(T); T.dead = true; S.towns = S.towns.filter(o => o !== T); T.up = 0; if (was) { if (T.live) C.people(T, false); C.together(); } C.gone(T); };

  // ---------------------------------------------------------------- one city: in the sea under its place until everything of it is ready
  const pause = T => () => new Promise(r => WAIT.push(r)).then(() => { if (T.dead) throw STOP; });
  const load = async i => { const c = L[i], T = C.makeTown(c.id, c.name), P = pause(T); T.i = i; T.ver = verOf(i); T.dy = -200; ON.set(c.id, T); busy = T; T.t0 = performance.now(); W.doing = 'read'; try {
      const q = await c.get(OFF[i], P); if (T.dead) throw STOP; const TPL = {}; for (const k in q.TPL || {}) { const t = q.TPL[k]; TPL[k] = { id: t.id, v: t.v, size: t.size, org: t.org, sty: t.sty, gr: t.gr }; }
      W.doing = 'worker'; const o = await prepare({ ST: q.ST, TPL, to: to(i), island: ISO, roads: q.roads, boxes: q.boxes }); await P(); T.ms = [performance.now() - T.t0];
      W.doing = 'dress'; const IS = Island.dress(o.IS); T.gates = o.gates; T.roads = o.ways; if (q.ST.tr) { T.H = Town.ground(THREE, { cp: q.ST.cp, TPL: q.TPL, road: o.road, tr: q.ST.tr, bs: q.ST.bs }, () => null); await P(); } T.IS = IS;
      W.doing = 'fill'; T.g.position.y = -400; T.g.updateMatrixWorld(); await C.fillTown(T, { TPL: q.TPL || {}, cp: q.ST.cp, road: o.road, wt: q.ST.wt, fo: q.ST.fo, at: q.ST.at, made: q.made, quads: q.quads }, P); await P(); T.ms.push(performance.now() - T.t0);
      // everything goes to the graphics card now, one piece in a picture, far below the sea
      W.doing = 'ground'; T.dress(IS); T.sea.userData.lo = 400; T.sea.position.y = -3; for (const [G, A] of [[T.gnd, IS.top], [T.rock, IS.rock]]) for (const a of A) { const m = G.one(a); m.frustumCulled = false; await P(); m.frustumCulled = true; } IS.top = IS.rock = null; C.fill(T.GM, 1); await P();
      W.doing = 'houses'; for (const t of S.TY.values()) if (t.T === T) for (const k in t.m) { const M = t.m[k]; if (k === 'cast' || !M.tri) continue; M.g.instanceCount = 1; M.x.visible = true; await P(); M.g.instanceCount = 0; M.x.visible = false; }
      W.doing = 'ready'; T.ms.push(performance.now() - T.t0); T.deep = -30 - max(8, ...T.houses.map(h => h.c.y + h.hy)); T.dy = T.deep; T.up = 0; S.towns.push(T); C.together(); T.rise = 1; if (C.walks()) T.prep = C.ready(T, P).catch(() => {});   // walls and ways can be asked only when the town is in the list
    } catch (e) { if (e !== STOP) { S.err.push('city ' + c.name + ': ' + (e && e.stack || e)); T.failed = true; } lose(T); if (e === STOP && ON.get(c.id) === T) ON.delete(c.id); } if (busy === T) busy = null; };
  // the bridge between two cities that are both there
  const keyOf = (A, B) => { const g = A.gates[1], h = B.gates[0]; return g && h ? JSON.stringify([g.out, g.d, g.h, h.out, h.d, h.h]) : ''; };
  const join = async (k, A, B) => { const id = keyOf(A, B); if (!id) { BR.set(k, { a: A, b: B, key: id, T: C.makeTown('b' + k, '', {}) }); return; } const D = Town.deck(A.gates[1], B.gates[0], [...A.IS.circles, ...B.IS.circles]), T = C.makeTown('b' + k, '', D), P = pause(T); BR.set(k, { a: A, b: B, key: id, T }); T.dy = -200; T.g.position.y = -400; try {
      await P(); W.doing = 'bridge'; const b = makeBridge(kit, D, ISO.H), types = new Map([['bridge', b.type]]), houses = [{ k: 'bridge', M: new THREE.Matrix4(), tint: C.tint, seed: 0 }]; await P(); for (const [n, p, yaw] of b.lamps) { types.set('f|' + n, await C.furn(n)); houses.push({ k: 'f|' + n, M: new THREE.Matrix4().makeRotationY(-yaw * Math.PI / 180).setPosition(p[0] / 100, p[2] / 100, p[1] / 100), tint: C.tint, seed: 0 }); }
      T.roads = [{ P: D.P, cl: false, hw: D.hw, sw: D.sw, own: true, link: true }]; await S.steps(C.setWorld(T, types, houses, null), P); await P(); T.deep = -34; T.dy = T.deep; T.up = 0; S.towns.push(T); C.together(); T.rise = 1;
    } catch (e) { if (e !== STOP) S.err.push('bridge: ' + (e && e.stack || e)); } };

  // ---------------------------------------------------------------- every picture. p = where the player (or the middle of the view) is, dt in seconds. true = draw it
  const small = document.createElement('div'); small.id = 'town'; small.className = 'b'; small.style.cssText = 'left:50%;top:' + (innerWidth < 900 ? 118 : 14) + 'px;transform:translateX(-50%);opacity:0;transition:opacity .6s;pointer-events:none;white-space:nowrap'; if (!EMBED) document.body.append(small);
  const tell = (t, s) => { small.textContent = t; small.style.opacity = 1; nameT = s; };
  const settle = async T => { T.dy = 0; T.g.position.y = 0; T.up = 1; if (T.sea) { T.sea.userData.lo = 0; T.sea.position.y = 0; } C.together(); if (T.deck) C.clear(T.deck.bx); if (C.walks()) { try { if (T.prep) await T.prep; if (!T.net) await C.ready(T, pause(T)); if (T.dead || T.rise < 0) return; C.people(T, true); T.live = true; } catch (e) { if (e !== STOP) throw e; } } };
  W.tick = (dt, x, z, walk) => { let draw = !!busy; for (const r of WAIT.splice(0, 1)) r(); if (L.length < 2 || !T0.IS) return false;
    if (nameT > 0 && (nameT -= dt) <= 0) small.style.opacity = 0;
    for (const T of S.towns) if (T.rise) { draw = true; T.e = min(1, max(0, (T.e || 0) + dt / (T.deck ? 3.5 : 6) * T.rise)); T.dy = T.deep * (1 - sm(0, 1, T.e)); T.g.position.y = T.dy; if (T.sea) { T.sea.userData.lo = 400 * (1 - sm(-32, -8, T.dy)) ** 2; T.sea.position.y = -3 * (1 - min(1, T.e * 5)); S.shoals(); } if (T.rise > 0 && T.e >= 1) { T.rise = 0; settle(T); } else if (T.rise < 0 && T.e <= 0) { T.rise = 0; lose(T); for (const [k, v] of ON) if (v === T) ON.delete(k); for (const [k, b] of BR) if (b.T === T) BR.delete(k); } }
    if ((think -= dt) > 0) return draw; think = .4;
    const D = S.deck(x, z), here = S.at(x, z), hi = here.i, d = L.map((c, i) => { if (i === hi) return -1; const r = c.rect, o = OFF[i], e = ISO.m; return hypot(max(0, r[0] + o[0] - e - x, x - r[1] - o[0] - e), max(0, r[2] + o[1] - e - z, z - r[3] - o[1] - e)); });
    if (walk && name === '') name = hi; if (walk && !D && S.off(here, x, z) < 0 && here.dy === 0 && name !== hi) { tell(L[hi].name, 4); name = hi; }
    // the nearest ones of the cities next to this one; a phone that only looks from above loads nothing until the view comes close
    const want = d.map((v, i) => [v, i]).filter(([v, i]) => i !== hi && v < (walk || !TOUCH ? LOAD : 150) && abs(i - hi) === 1).sort((a, b) => a[0] - b[0]).slice(0, MOST).map(q => q[1]); if (hi !== cur) want.push(hi);
    for (const [id, T] of ON) { const i = T.i; if (want.includes(i) || i === hi || T.rise || !T.up) continue; if (d[i] > DROP || d[i] > KEEP && !D) { T.leave = true; const B = [...BR.values()].filter(b => (b.a === T || b.b === T) && !b.T.dead); if (B.some(b => b.T.rise || !b.T.up && S.towns.includes(b.T))) continue; if (B.some(b => b.T.up)) { for (const b of B) sink(b.T); continue; } sink(T); } }
    if (!busy) for (const i of want) if (!ON.has(L[i].id) && i !== cur) { load(i); break; }
    if (walk && busy && d[busy.i] < 260) tell(L[busy.i].name + ' – loading…', 1);
    const at = i => i === cur ? T0 : ON.get(L[i].id), ok = T => T && (T === T0 || T.up && !T.rise && !T.leave); for (let i = 0; i + 1 < L.length; i++) { const A = at(i), B = at(i + 1), k = L[i].id + '-' + L[i + 1].id; if (ok(A) && ok(B) && !BR.has(k)) join(k, A, B); }
    return draw; };
  const sink = T => { if (!T.up) return; T.up = 0; T.rise = -1; T.e = 1; if (T.live) { C.people(T, false); T.live = false; } C.together(); };
  // the walking begins: what is loaded already gets its people
  W.walk = () => { name = ''; for (const T of S.towns) if (T !== T0 && T.up) T.live = true; }; W.idle = () => !busy && !WAIT.length && S.towns.every(T => !T.rise);
  return W;
};
