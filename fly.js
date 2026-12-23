// fly.js - arrow keys move the camera like in Unreal: Up / Down along the view, Left / Right sideways, PageUp / PageDown up and down, Shift = 3x faster.
// Used by the page (Build, Streets) and by city.html.  Fly(camera, OrbitControls, { free: e => may this key move the camera?, start: () => {}, min: lowest height in m })
window.Fly = (cam, ctl, o = {}) => {
  const DIR = { ArrowUp: [0, 0, 1], ArrowDown: [0, 0, -1], ArrowLeft: [-1, 0, 0], ArrowRight: [1, 0, 0], PageUp: [0, 1, 0], PageDown: [0, -1, 0] };
  const keys = new Set(), at = {}, min = typeof o.min === 'function' ? o.min : () => o.min || 1.2, f = cam.position.clone(), r = f.clone(), v = f.clone().set(0, 0, 0), w = f.clone(); let raf = 0, t0 = 0, fast = false;
  // the point the mouse turns the camera around, in the middle of the view (so the view itself does not change): never behind the ground in front of the camera.
  // o.near (city): close when turning, so in a street the camera looks around almost on the spot; farther for the wheel, panning and two fingers, whose speed depends on it
  const aim = cap => { cam.getWorldDirection(f); const y = Math.max(cam.position.y, 1); ctl.target.copy(cam.position).addScaledVector(f, Math.max(4, Math.min(f.y < -.02 ? y / -f.y : 1e9, cap))); };
  const near = () => { const y = cam.position.y; aim(o.near ? Math.max(4, y * 1.2) : Math.min(cam.position.distanceTo(ctl.target), Math.max(20, y * 4))); };
  if (o.near) { const c = ctl.domElement, far = () => aim(Math.max(40, cam.position.y * 4)); c.addEventListener('pointerdown', e => { if (e.button === 0 && e.isPrimary && !e.shiftKey && !e.ctrlKey && !e.metaKey) near(); else far(); }, true); c.addEventListener('wheel', far, { capture: true, passive: true }); }
  const step = t => {
    raf = 0; const dt = Math.min(.05, Math.max(0, t - t0) / 1000); t0 = t; cam.getWorldDirection(f); r.set(-f.z, 0, f.x).normalize(); w.set(0, 0, 0);
    for (const k of keys) { const d = DIR[k]; w.addScaledVector(r, d[0]).addScaledVector(f, d[2]); w.y += d[1]; }
    if (w.lengthSq() > 0) w.normalize().multiplyScalar(Math.max(7, Math.min(120, cam.position.y * .9)) * (fast ? 3 : 1));   // slow in a street, fast high above the city
    v.lerp(w, 1 - Math.exp(-dt * 14)); if (!keys.size && v.lengthSq() < .01) { v.set(0, 0, 0); return; }
    w.copy(v).multiplyScalar(dt); { const m = min(cam.position) - cam.position.y; w.y = Math.max(w.y, Math.min(dt * 60, m)); }   // never under the ground: it slides along it
    cam.position.add(w); ctl.target.add(w); near(); ctl.update(); raf = requestAnimationFrame(step); };
  addEventListener('keydown', e => {
    fast = e.shiftKey; if (!DIR[e.key] || e.defaultPrevented || e.ctrlKey || e.altKey || e.metaKey || (e.target.matches && e.target.matches('input:not([type=checkbox]),textarea,select')) || (o.free && !o.free(e))) return;
    e.preventDefault(); keys.add(e.key); if (!e.repeat) at[e.key] = performance.now(); if (o.start) o.start(); if (!raf) { t0 = performance.now(); raf = requestAnimationFrame(step); } });
  addEventListener('keyup', e => { fast = e.shiftKey; const k = e.key, a = at[k], l = 110 - (performance.now() - a); if (l > 0) setTimeout(() => { if (at[k] === a) keys.delete(k); }, l); else keys.delete(k); });   // a short tap still makes a small step
  addEventListener('blur', () => keys.clear());
};
