// @ts-nocheck — part de l'editor portat del prototip v13.5. E és l'estat compartit de l'editor;
// les peces comunes són a comu.js. L'ordre d'execució el marca el número de cada pas (línia original).
import {THREE, OrbitControls, TessellateModifier, polygonClipping, History, exportJSON, exportFileName, parseImport,
  $, PKIND, fmt, CLEAR, KEY, KEY_T, KEY_W, KEY_L, inPoly, areaOf, centroid, msg, tools, FS, onboarding, load, store,
  S, HALF, STEP, N, H, heightN} from '../comu.js';

export default function (E) {
  E.delItem = delItem; E.hitForDelete = hitForDelete; E.delHover = delHover;
  return [
    [1524, () => {
  E.segDist = (x, z, P) => { let d = 1e9; for (let i = 0; i < P.length - 1; i++) { const nb = E.nearestOn(x, z, [P[i], P[i+1]]); if (nb) d = Math.min(d, nb[2]); } return d; };
    }],
    [1876, () => {
  // ---- Borrar: resalta en rojo lo que vas a borrar (en móvil: primer toque resalta, segundo borra)
  E.tip = $('delTip');
  E.hovT = 0; E.armed = null; E.curHit = null;
  // tocar el nombre «Borrar «…»» que sale junto al cursor también borra (antes solo quedaba el resaltado rojo)
  E.tip.onclick = e => { e.stopPropagation(); const h = E.curHit; if (h && E.delMode && !E.sess) E.delItem(h[0], h[1]); };
  E.canvas.addEventListener('pointermove', e => { if (!E.delMode || E.sess || e.pointerType === 'touch' || e.buttons) return; const t = performance.now(); if (t - E.hovT < 70) return; E.hovT = t;
    E.delHover(E.hitForDelete(e, E.groundHit(e)), e); });
    }],
  ];

  // ---- borrar (con deshacer)
  function delItem(k, it) {
    E.delHover(null); E.hideInfo();
    if (k === 'm') { const i = E.marks.indexOf(it); E.marks.splice(i, 1); E.dropMark(it); E.saveMarks(); E.renderLegend();
      E.showToast(`«${it.name}» borrado.`, () => { E.marks.splice(i, 0, it); E.buildMark(it); E.saveMarks(); E.renderLegend(); }); }
    else if (k === 'z') { const i = E.zones.indexOf(it); E.zones = E.zones.filter(o => o !== it); E.dropZone(it); E.saveZones(); E.renderLegend();
      E.showToast(`«${it.name}» borrada.`, () => { E.zones.splice(i, 0, it); E.buildZone(it); E.saveZones(); E.renderLegend(); }); }
    else if (k === 'p') { const o = E.pObjs.get(it.id); if (o) { E.pLayer.remove(o); E.disposeObj(o); } E.pObjs.delete(it.id); E.delLabel('p' + it.id); E.paths = E.paths.filter(x => x !== it); E.savePaths(); E.refreshAll();
      E.showToast(`«${it.name}» borrado.`, () => { E.paths.push(it); E.savePaths(); E.refreshAll(); }); }
    else if (k === 'w') { E.walls = E.walls.filter(w => w !== it); E.reAll(); E.saveTerraces();
      E.showToast('Muro borrado. Los bancales se han recalculado.', () => { E.walls.push(it); E.reAll(); E.saveTerraces(); }); }
    else if (k === 'b') { const bk = {...it}; E.removeBed(it.id); E.renderLegend();
      E.showToast(`«${it.name}» borrado.`, () => { E.beds.push(bk); E.saveBeds(); E.renderBed(bk); E.renderLegend(); }); }
  }

  function hitForDelete(e, g) {
    E.setRay(e); const mh = E.ray.intersectObjects(Object.entries(E.mG).filter(([l]) => !E.HID[l]).map(a => a[1]), true)[0]; if (mh) { const m = E.marks.find(o => o.id === mh.object.userData.mark); if (m) return ['m', m]; }
    if (!g) return null;
    { const vis = E.marks.filter(o => !E.HID[E.CATL[o.cat]]); const m = vis.find(o => o.shape === 'rect' && inPoly(g.x, g.z, o.pts)) || vis.filter(o => o.pts.length > 1 && o.shape !== 'rect').find(o => E.segDist(g.x, g.z, o.pts) < 1.2) || vis.find(o => o.pts.length === 1 && Math.hypot(o.pts[0][0] - g.x, o.pts[0][1] - g.z) < 1.8); if (m) return ['m', m]; }
    if (!E.HID.p) { const q = E.paths.find(q => E.segDist(g.x, g.z, q.pts) < E.corridor(q).w/2 + .4); if (q) return ['p', q]; }
    const w = E.walls.map(w => [w, E.segDist(g.x, g.z, w.pts)]).filter(a => a[1] < 1).sort((a, b) => a[1] - b[1])[0]; if (w) return ['w', w[0]];
    const bh = E.ray.intersectObjects([E.bedLayer], true).find(h => h.object.userData.bed); if (bh && !E.HID.b) return ['b', E.beds.find(b => b.id === bh.object.userData.bed)];
    if (!E.HID.z) { const z = E.zones.filter(z => inPoly(g.x, g.z, z.ring)).sort((a, b) => areaOf(a.ring) - areaOf(b.ring))[0]; if (z) return ['z', z]; }
    return null;
  }

  function delHover(hit, e) {
    E.curHit = hit || null;
    if (!hit) { E.clearHi(); E.tip.classList.remove('on'); E.armed = null; return; }
    const [k, it] = hit;
    if (k === 'z') E.highlight(it.ring, true, 0xff3b30);
    else if (k === 'p' || k === 'w' || (k === 'm' && it.pts.length > 1)) E.highlight(it.pts, false, 0xff3b30);
    else if (k === 'm') { const [x, z] = it.pts[0]; E.highlight([...Array(16)].map((_, i) => [x + 1.8*Math.cos(i/16*6.283), z + 1.8*Math.sin(i/16*6.283)]), true, 0xff3b30); }
    else if (k === 'b') E.highlight([[it.x - it.L/2, it.z - it.W/2], [it.x + it.L/2, it.z - it.W/2], [it.x + it.L/2, it.z + it.W/2], [it.x - it.L/2, it.z + it.W/2]], true, 0xff3b30);
    E.tip.textContent = (e && e.pointerType === 'touch' ? 'Toca otra vez para borrar ' : 'Borrar ') + '«' + (it.name || (k === 'w' ? 'Muro ' + (E.walls.indexOf(it) + 1) : '')) + '»';
    if (e) { E.tip.style.left = Math.min(innerWidth - 220, e.clientX + 16) + 'px'; E.tip.style.top = (e.clientY + 18) + 'px'; } E.tip.classList.add('on'); }
}
