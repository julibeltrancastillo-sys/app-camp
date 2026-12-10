// @ts-nocheck — part de l'editor portat del prototip v13.5. E és l'estat compartit de l'editor;
// les peces comunes són a comu.js. L'ordre d'execució el marca el número de cada pas (línia original).
import {THREE, OrbitControls, TessellateModifier, polygonClipping, History, exportJSON, exportFileName, parseImport,
  $, PKIND, fmt, CLEAR, KEY, KEY_T, KEY_W, KEY_L, inPoly, areaOf, centroid, msg, tools, FS, onboarding, load, store,
  S, HALF, STEP, N, H, heightN} from '../comu.js';

export default function (E) {
  E.addHandle = addHandle; E.snapPt = snapPt; E.clipRing = clipRing; E.findGaps = findGaps; E.updateHandles = updateHandles; E.pickHandle = pickHandle; E.ringHandles = ringHandles;
  return [
    [656, () => {
  // ---- nanses dibuixades dins l'escena (sempre alineades amb les línies)
  E.hTex = {};
  E.mkTex = (key, draw) => { const cv = document.createElement('canvas'); cv.width = cv.height = 64; const c = cv.getContext('2d'); draw(c); const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; E.hTex[key] = t; };
  E.disc = (c, fill, stroke, r=24, lw=8) => { c.beginPath(); c.arc(32, 32, r, 0, 7); c.fillStyle = fill; c.fill(); c.lineWidth = lw; c.strokeStyle = stroke; c.stroke(); };
  E.mkTex('v', c => E.disc(c, '#fff', '#d8602a'));
  E.mkTex('vs', c => E.disc(c, '#d8602a', '#fff'));
  E.mkTex('first', c => E.disc(c, '#ffd9c4', '#22281f'));
  E.mkTex('m', c => { E.disc(c, 'rgba(255,255,255,.55)', 'rgba(216,96,42,.9)', 20, 5); c.fillStyle = '#d8602a'; c.fillRect(22, 29, 20, 6); c.fillRect(29, 22, 6, 20); });
  E.letter = (k, t) => E.mkTex(k, c => { E.disc(c, '#22281f', '#fff', 26, 5); c.fillStyle = '#fff'; c.font = '700 30px Figtree, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(t, 32, 34); });
  E.letter('A', 'A');
  E.letter('B', 'B');
  E.letter('mv', '✥');
  E.hLayer = new THREE.Group();
  E.scene.add(E.hLayer);
  E.handles = []; E.selIdx = null; E.hDrag = null;
  E.clearHandles = () => { E.handles.forEach(h => { E.hLayer.remove(h.sprite); h.sprite.material.dispose(); }); E.handles = []; E.selIdx = null; };
  E.v3b = new THREE.Vector3();
  E.screenOf = (x, y, z) => { E.v3b.set(x, y, z).project(E.camera); const r = E.canvas.getBoundingClientRect(); return [(E.v3b.x + 1)/2*r.width + r.left, (1 - E.v3b.y)/2*r.height + r.top, E.v3b.z]; };
  E.PC = polygonClipping;
  E.perim = r => r.reduce((a, q, i) => a + Math.hypot(q[0] - r[(i+1) % r.length][0], q[1] - r[(i+1) % r.length][1]), 0);
  E.openRing = r => { const o = r.map(q => [q[0], q[1]]); if (o.length > 1 && o[0][0] === o[o.length-1][0] && o[0][1] === o[o.length-1][1]) o.pop(); return o; };
  // trossos que queden entre bancals (p. ex. el del mig entre l'1 i el 3)
  E.hull = pts => { const P = pts.map(q => [q[0], q[1]]).sort((a, b) => a[0] - b[0] || a[1] - b[1]), cr = (o, a, b) => (a[0]-o[0])*(b[1]-o[1]) - (a[1]-o[1])*(b[0]-o[0]);
    const lo = [], up = []; P.forEach(q => { while (lo.length > 1 && cr(lo[lo.length-2], lo[lo.length-1], q) <= 0) lo.pop(); lo.push(q); });
    [...P].reverse().forEach(q => { while (up.length > 1 && cr(up[up.length-2], up[up.length-1], q) <= 0) up.pop(); up.push(q); }); lo.pop(); up.pop(); return lo.concat(up); };
  E.ringDist = (a, b) => { let d = 1e9; a.forEach(([x, z]) => b.forEach(([x0, z0], i) => { const [x1, z1] = b[(i+1) % b.length], dx = x1-x0, dz = z1-z0, l2 = dx*dx + dz*dz || 1, k = Math.max(0, Math.min(1, ((x-x0)*dx + (z-z0)*dz)/l2)); d = Math.min(d, Math.hypot(x - x0 - dx*k, z - z0 - dz*k)); })); return d; };
  E.segPx = (a, b) => { const p1 = E.screenOf(a[0], E.heightAt(a[0], a[1]), a[1]), p2 = E.screenOf(b[0], E.heightAt(b[0], b[1]), b[1]); return Math.hypot(p1[0]-p2[0], p1[1]-p2[1]); };
    }],
  ];

  function addHandle(tex, get, set, opts={}) {
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({map:E.hTex[tex], depthTest:false, transparent:true})); sp.renderOrder = 20; E.hLayer.add(sp);
    const h = {sprite:sp, tex, get, set, px:tex === 'm' ? 20 : (tex.length === 1 || tex === 'mv') ? 32 : 22, ...opts}; E.handles.push(h); return h;
  }

  // enganxar a cantonades i murs existents (bancals i límit)
  function snapPt(x, z, skipId) {
    const [sx, sy] = E.screenOf(x, E.heightAt(x, z), z); let best = null, bd = 16;
    const rings = E.terraces.filter(t => t.id !== skipId).map(t => t.ring).concat([E.fincaRing]);
    rings.forEach(r => r.forEach(([vx, vz]) => { const [a, b] = E.screenOf(vx, E.heightAt(vx, vz), vz), d = Math.hypot(a - sx, b - sy); if (d < bd) { bd = d; best = [vx, vz]; } }));
    if (best) return best; bd = 12;
    rings.forEach(r => r.forEach(([x0, z0], i) => { const [x1, z1] = r[(i+1) % r.length], dx = x1-x0, dz = z1-z0, l2 = dx*dx + dz*dz || 1;
      const k = Math.max(0, Math.min(1, ((x-x0)*dx + (z-z0)*dz)/l2)), px = x0 + dx*k, pz = z0 + dz*k, [a, b] = E.screenOf(px, E.heightAt(px, pz), pz), d = Math.hypot(a - sx, b - sy);
      if (d < bd) { bd = d; best = [px, pz]; } }));
    return best || [x, z];
  }

  // treu el que se solapa amb altres bancals i el que surt de la finca
  function clipRing(ring, skipId) { try {
    const others = E.terraces.filter(t => t.id !== skipId).map(t => [t.ring]);
    let res = E.PC.intersection([ring], [E.fincaRing]); if (!res.length) res = [[ring]];
    if (others.length) res = E.PC.difference(res, ...others);
    const polys = res.map(pl => E.openRing(pl[0])).filter(r => r.length >= 3).sort((a, b) => areaOf(b) - areaOf(a));
    return polys[0] || null; } catch (e) { console.warn(e); return ring; } }

  function findGaps() { if (E.terraces.length < 2) return []; try {
    const all = E.terraces.map(t => [t.ring]); let cands = [];
    for (let i = 0; i < E.terraces.length; i++) for (let j = i + 1; j < E.terraces.length; j++) {
      const A = E.terraces[i].ring, B = E.terraces[j].ring; if (Math.min(E.ringDist(A, B), E.ringDist(B, A)) > 25) continue;
      let g = E.PC.intersection([E.hull(A.concat(B))], [E.fincaRing]); if (!g.length) continue; g = E.PC.difference(g, ...all);
      g.forEach(pl => { const r = E.openRing(pl[0]); if (pl.length === 1 && r.length >= 3 && areaOf(r) > 15 && areaOf(r)/E.perim(r) > 0.6) cands.push([r]); }); }
    if (!cands.length) return [];
    const u = cands.length > 1 ? E.PC.union(...cands) : [cands[0]];
    return u.filter(pl => pl.length === 1).map(pl => E.simplify(E.openRing(pl[0]), 0.25, 0.4)).filter(r => r.length >= 3 && areaOf(r) > 15); } catch (e) { console.warn(e); return []; } }

  function updateHandles() {
    const k = 2*Math.tan(THREE.MathUtils.degToRad(E.camera.fov/2))/E.canvas.clientHeight;
    E.handles.forEach(h => { const q = h.get(); if (!q) { h.sprite.visible = false; return; }
      h.sprite.position.set(q[0], E.heightAt(q[0], q[1]) + .3, q[1]);
      const s = h.px*E.camera.position.distanceTo(h.sprite.position)*k; h.sprite.scale.set(s, s, 1);
      h.sprite.visible = h.show ? h.show() : true;
      if (h.idx != null && h.tex === 'v') h.sprite.material.map = h.idx === E.selIdx ? E.hTex.vs : E.hTex.v; });
  }

  function pickHandle(ev) { let best = null, bd = 1e9;
    E.handles.forEach(h => { if (!h.sprite.visible) return; const q = h.sprite.position, [sx, sy, sz] = E.screenOf(q.x, q.y, q.z); if (sz > 1) return;
      const d = Math.hypot(sx - ev.clientX, sy - ev.clientY) + (h.tex === 'm' ? 6 : 0); if (d < h.px/2 + 9 && d < bd) { bd = d; best = h; } });
    return best; }

  // punts d'un polígon o d'una línia, i + per afegir-ne
  function ringHandles(getRing, closed=true, firstTex='v', snap) {
    const ring = getRing();
    ring.forEach((_, i) => E.addHandle(i === 0 && firstTex !== 'v' ? firstTex : 'v', () => getRing()[i], (x, z) => { getRing()[i] = snap !== undefined ? E.snapPt(x, z, snap) : [x, z]; }, {idx:i}));
    const n = closed ? ring.length : ring.length - 1;
    for (let i = 0; i < n; i++) { const j = (i + 1) % ring.length;
      E.addHandle('m', () => { const r = getRing(); return r[i] && r[j] ? [(r[i][0] + r[j][0])/2, (r[i][1] + r[j][1])/2] : null; }, null,
        {show: () => { const r = getRing(); return r[i] && r[j] && E.segPx(r[i], r[j]) > 70; }, insert:i + 1}); }
  }
}
