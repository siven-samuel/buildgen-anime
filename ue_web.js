// ue_web.js - stands in for the Unreal bridge (window.ue.bridge) when the plugin panel runs on the web page; talks to app.js / street.js in the parent window (docs/web.md)
{
const host = () => parent.BgApp, st = () => parent.BgApp.st, ls = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) || d; } catch (e) { return d; } }, ret = v => Promise.resolve(typeof v === 'string' ? v : JSON.stringify(v)), docs = {};
localStorage.setItem('skladacka-lang', 'en');
window.__bgWeb = 1;                                                        // panel: "Saved on this device"
window.ue = { bridge: {
  log: t => (window.ueLogs = window.ueLogs || []).push(String(t)), setlang: () => {}, viewmode: m => { const h = host(); if (h.viewMode) h.viewMode(m); }, helpers: j => { const h = host(); if (h.helpers) h.helpers(j); }, setview: j => { const h = host(); if (h.setView) h.setView(j); },
  editmode: on => host().setMode(on ? 'bld' : 'street'),
  loadall: async () => { Object.assign(docs, await host().docs()); return JSON.stringify({ buildings: docs }); },
  savedoc: (id, j) => { docs[id] = JSON.parse(j); host().save(id, docs[id]); return ret('1'); }, deletedoc: id => { delete docs[id]; host().save(id, null); return ret('1'); }, savelib: () => ret('1'),
  liveupdate: id => { host().live(id, docs[id]); return ret('{}'); }, liststyles: () => host().styles(), acccounts: id => ret(host().dop(id)),
  selectpieces: j => { host().select(JSON.parse(j || '[]')); return ret('1'); },
  // Streets tab (street.js = BuildGenStreet.cpp of the plugin)
  streetlist: () => st().list(), streetplace: id => st().place(id), streetplaceray: j => st().placeRay(j), streetplacecmd: c => st().placeCmd(c),
  streetselect: (j, add) => st().select(j, add), streetmove: j => st().move(j), streetdelete: () => st().del(), streetmirror: () => st().mirror(),
  streetrotate: d => st().rotate(d), streetground: () => st().ground(), streetdraw: v => st().draw(v), streetroadset: j => st().roadSet(j),
  streetsave: id => st().save(id), streetfill: j => st().fill(j), streetfloor: v => st().floor(v), streetfloorroad: v => st().floorRoad(v), streetauto: v => st().auto(v),
  thumb: id => st().thumb(id),
  editbegin: (cp, id, src, name) => { const c = st().state().cp.find(x => x.n === cp); if (src) st().retarget(cp, id); setTimeout(() => window.__bg.editOpen(id, name || (c ? c.l : id)), 0); return ret({ ok: 1 }); }, editdone: () => ret('1')
} };
for (const n of ['pointerdown', 'wheel', 'keydown']) addEventListener(n, () => { const h = host(); if (h.ln) h.ln.own = 'panel'; }, { capture: true, passive: true });   // cameras: the touched side leads (app.js ln)
addEventListener('error', e => (window.ueErr = window.ueErr || []).push(e.message)); addEventListener('unhandledrejection', e => (window.ueErr = window.ueErr || []).push('' + (e.reason && e.reason.stack || e.reason)));
// web only: "Auto road" in Streets (new 18. 12. 2026, the plugin gets it later), no blocks / city lights (those are the Unreal map)
addEventListener('DOMContentLoaded', () => {
  const pv = document.getElementById('paneV'); if (!pv) return;
  const css = document.createElement('style'); css.textContent = '#stWebHide,.txt.add{display:none!important}'; document.head.appendChild(css);   // .txt.add = '+ import texture' tile (needs the editor)
  const lab = document.createElement('label'); lab.className = 'chk'; lab.id = 'stAuto'; lab.style.cssText = 'display:flex;gap:8px;align-items:center;margin:8px 0 2px';
  lab.innerHTML = '<input type="checkbox"> <span><b>Auto road</b> – a road appears by itself in front of the buildings (two rows facing each other share one)</span>';
  const cb = lab.querySelector('input'); cb.checked = !!(parent.BgApp.st && parent.BgApp.st.state().auto); cb.addEventListener('change', () => window.ue.bridge.streetauto(cb.checked ? 1 : 0));
  const d = document.getElementById('stDraw'); d.parentNode.insertBefore(lab, d);
  // "Fill with my buildings": whole quarters with streets from all buildings of the visitor (street.js fillMine)
  const phone = matchMedia('(pointer: coarse)').matches, F = Object.assign({ n: phone ? 60 : 120, c: 1 }, ls('bg-anime-fill', {})), box = document.createElement('div'); box.id = 'stMine'; box.style.cssText = 'margin:0 0 14px;padding:12px;border:1px solid #3a4147;border-radius:10px';
  box.innerHTML = '<b>Fill with my buildings</b><p class="note" style="margin:4px 0 8px">Lays whole quarters with streets from all your buildings, next to what you placed yourself.</p><div class="pgrow" style="display:flex;gap:10px;align-items:center"><input type="range" id="fmN" min="10" max="' + (phone ? 200 : 400) + '" step="10" style="flex:1;min-width:0;height:32px" aria-label="Number of buildings"><output id="fmO" style="min-width:3em;text-align:right"></output></div><label class="chk" style="display:flex;gap:8px;align-items:center;min-height:40px"><input type="checkbox" id="fmC"> Different wall colours</label><div style="display:flex;gap:8px"><button id="fmGo" class="btn primary" style="flex:1;min-height:44px">Fill the city</button><button id="fmX" class="btn" style="min-height:44px">Clear</button></div><p class="note" id="fmI" style="margin:8px 0 0"></p>';
  const sub = document.getElementById('stSub'); sub.parentNode.insertBefore(box, sub); const g = i => box.querySelector('#' + i), ui = () => { g('fmN').value = F.n; g('fmO').textContent = F.n; g('fmC').checked = !!F.c; try { localStorage.setItem('bg-anime-fill', JSON.stringify(F)); } catch (e) {} }; ui();
  g('fmN').oninput = e => { F.n = +e.target.value; ui(); }; g('fmC').onchange = e => { F.c = e.target.checked ? 1 : 0; ui(); };
  const run = async o => { g('fmGo').disabled = g('fmX').disabled = true; g('fmI').textContent = o.n ? 'Building the city…' : ''; try { const r = await st().fillMine(o); g('fmI').textContent = r.err || (r.n ? r.n + ' buildings, ' + r.roads + ' streets. Press again for another layout.' : 'The filled city is gone.'); } catch (e) { g('fmI').textContent = 'The city could not be laid out'; host().err.push('fill ' + e.stack); } g('fmGo').disabled = g('fmX').disabled = false; };
  parent.document.getElementById('fillL').hidden = false; parent.document.getElementById('terL').hidden = false; g('fmGo').onclick = () => run({ n: F.n, colours: F.c }); g('fmX').onclick = () => run({ n: 0 });
  for (const b of pv.querySelectorAll('#stSub [data-v=k],#stSub [data-v=s],#stSub [data-v=g]')) b.hidden = true;
  const ol = pv.querySelector('#stEmpty ol'); while (ol && ol.children[2]) ol.children[2].remove();
  setInterval(() => { const s = parent.BgApp.st; if (s && document.activeElement !== cb) cb.checked = !!s.state().auto; }, 1000);
});
}
