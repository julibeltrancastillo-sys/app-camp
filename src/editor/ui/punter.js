// @ts-nocheck — part de l'editor portat del prototip v13.5. E és l'estat compartit de l'editor;
// les peces comunes són a comu.js. L'ordre d'execució el marca el número de cada pas (línia original).
import {THREE, OrbitControls, TessellateModifier, polygonClipping, History, exportJSON, exportFileName, parseImport,
  $, PKIND, fmt, CLEAR, KEY, KEY_T, KEY_W, KEY_L, inPoly, areaOf, centroid, msg, tools, FS, onboarding, load, store,
  S, HALF, STEP, N, H, heightN} from '../comu.js';

export default function (E) {
  return [
    [1193, () => {
  // ---- punter: primer les nanses, després la càmera
  E.down = null;
  addEventListener('pointerdown', e => {
    if (e.target !== E.canvas || E.anim) return;
    E.down = {x:e.clientX, y:e.clientY};
    if (!E.sess || e.button !== 0) return;
    if (E.mode === 'wall' && E.wcur) return;
    const h = E.pickHandle(e); if (!h) return;
    e.stopImmediatePropagation(); e.preventDefault(); E.controls.enabled = false;
    if (h.insert != null) { const r = h.insertIn ? h.insertIn.pts : E.sess.ring(); r.splice(h.insert, 0, h.get()); const idx = h.insert, owner = h.insertIn; E.rebuildHandles();
      const nh = owner ? E.handles.find(q => q.w === owner && q.vi === idx) : E.handles.find(q => q.idx === idx); E.selIdx = nh ? nh.idx : null; E.hDrag = {h:nh, moved:true}; E.sess.changed(); }
    else E.hDrag = {h, moved:false, x:e.clientX, y:e.clientY};
    E.canvas.setPointerCapture(e.pointerId);
  }, true);
  E.canvas.addEventListener('pointermove', e => {
    if (E.hDrag) { if (!E.hDrag.moved && Math.hypot(e.clientX - E.hDrag.x, e.clientY - E.hDrag.y) > 3) E.hDrag.moved = true;
      if (E.hDrag.moved && E.hDrag.h.set) { const g = E.groundHit(e); if (g) { E.hDrag.h.set(g.x, g.z); E.sess.changed(); } } return; }
    if (!E.sess) { E.canvas.style.cursor = ''; return; }
    if (E.mode === 'wall') { const g = E.groundHit(e); if (g) E.wallMove(g); }
    if (E.mode === 'mline' && E.kLine && E.kLine.length) { const g = E.groundHit(e); if (g) E.previewLine([...E.kLine, [g.x, g.z]]); }   // el río y la acequia se ven estirarse hasta el cursor
    if (E.mode === 'zdraw' && E.sess.z.ring.length) { const g = E.groundHit(e); if (g) { E.cursorPt = [g.x, g.z]; E.zPrev(); } }
    if (E.mode === 'pedit' && E.sess.q) { const g = E.groundHit(e); if (g) { E.cursorPt = [g.x, g.z]; E.updPExt(); } }
    E.canvas.style.cursor = (E.mode === 'wall' && E.wcur) ? 'crosshair' : E.pickHandle(e) ? 'grab' : (E.mode === 'wall' || E.mode === 'zdraw' || E.mode === 'tdraw' || E.mode === 'pdraw' || (E.mode === 'bed' && !(E.draft && E.draft.L > 0)) ? 'crosshair' : '');
    if (E.mode === 'tdraw' && E.drawPts.length || E.mode === 'pdraw' && E.sess.pts.length || E.mode === 'bed' && E.bedCorner) {
      const g = E.groundHit(e); if (!g) return; E.cursorPt = [g.x, g.z];
      if (E.mode === 'tdraw') E.updDrawLine(); else if (E.mode === 'pdraw') E.updPPrev();
      else { const a = [Math.cos(E.draft.t), Math.sin(E.draft.t)], n = [-Math.sin(E.draft.t), Math.cos(E.draft.t)], dx = g.x - E.bedCorner[0], dz = g.z - E.bedCorner[1];
        E.draft.L = Math.abs(dx*a[0] + dz*a[1]); E.draft.W = Math.abs(dx*n[0] + dz*n[1]); E.draft.x = E.bedCorner[0] + dx/2; E.draft.z = E.bedCorner[1] + dz/2; E.syncForm(); E.updatePreview(); } }
  });
  E.canvas.addEventListener('pointerleave', () => { if (!E.sess || E.hDrag) return; E.cursorPt = null;
    if (E.mode === 'wall') E.wDraw(); else if (E.mode === 'zdraw') E.zPrev(); else if (E.mode === 'pedit') E.updPExt(); else if (E.mode === 'pdraw') E.updPPrev(); else if (E.mode === 'tdraw') E.updDrawLine(); });
  E.canvas.addEventListener('pointerup', e => {
    if (e._v11) return;
    if (E.hDrag) { const {h, moved} = E.hDrag; E.hDrag = null; E.controls.enabled = true;
      if (!moved) { if (h.click) h.click(); else if (h.idx != null) { E.selIdx = E.selIdx === h.idx ? null : h.idx; E.updUndo(); } }
      else { E.sess.sync && E.sess.sync(); E.commit(); }
      return; }
    if (!E.down || Math.hypot(e.clientX - E.down.x, e.clientY - E.down.y) > 5 || e.button !== 0 || E.anim) return;
    const g = E.groundHit(e);
    if (E.mode === 'wall') { if (g) E.wallClick(g); return; }
    if (E.mode === 'zdraw') { if (!g) return; const r = E.sess.z.ring, L = r[r.length - 1];
      if (L && Math.hypot(g.x - L[0], g.z - L[1]) < .5) { E.zClose(); return; }
      const sn = E.wSnap(g.x, g.z); r.push([sn[0], sn[1]]); E.rebuildHandles(); E.sess.changed(); E.commit(); return; }
    if (E.mode === 'pedit' && E.sess.q && g) { E.sess.q.pts.push([g.x, g.z]); E.rebuildHandles(); E.sess.changed(); E.commit(); return; }
    if (E.mode === 'tdraw') { if (g) { E.drawPts.push(E.snapPt(g.x, g.z)); E.rebuildHandles(); E.sess.changed(); E.commit(); } return; }
    if (E.mode === 'pdraw') { if (!g) return;
      // v13.4: un camino continuo; clic en el último punto, doble clic o Intro lo termina. Con el + de un camino se alarga ese.
      if (E.sess.ext) { const q = E.sess.ext.q; if (E.sess.ext.start) q.pts.unshift([g.x, g.z]); else q.pts.push([g.x, g.z]); E.buildPath(q); E.schedFine(); E.rebuildHandles(); return; }
      const L = E.sess.pts[E.sess.pts.length - 1]; if (L && E.sess.pts.length >= 2) { const [sx, sy] = E.screenOf(L[0], E.heightAt(L[0], L[1]), L[1]); if (Math.hypot(sx - e.clientX, sy - e.clientY) < 14) { E.pFinish(); return; } }
      E.sess.pts.push([g.x, g.z]); E.rebuildHandles(); E.updPPrev(); E.commit(); return; }
    if (E.mode === 'bed' && !(E.draft && E.draft.L > 0 && !E.bedCorner)) { if (!g) return;
      if (!E.bedCorner) { if (!E.draft) E.draft = E.newDraft(); E.draft.t = -parseFloat($('fT').value || 0)*Math.PI/180; E.bedCorner = [g.x, g.z]; }
      else { E.bedCorner = null; E.cursorPt = null; E.rebuildHandles(); E.commit(); $('bSub').textContent = 'Arrastra ✥ para moverlo y el punto de la esquina para cambiar su tamaño.'; }
      return; }
    if (E.sess) { E.selIdx = null; E.updUndo(); return; }
    E.setRay(e);
    const wh = E.ray.intersectObjects(E.tLayer.children, true)[0];
    const hit = E.ray.intersectObjects([E.bedLayer, E.pLayer], true).find(h => h.object.userData.bed || h.object.userData.path);
    if (wh && wh.object.userData.wall && (!hit || wh.distance < hit.distance)) { const t = E.terraces.find(x => x.id === wh.object.userData.wall); if (t) { E.showWall(t, wh.point); return; } }
    if (hit) { if (hit.object.userData.bed) E.showBed(E.beds.find(b => b.id === hit.object.userData.bed)); else E.showPath(E.paths.find(q => q.id === hit.object.userData.path)); return; }
    if (g) { const pq = E.paths.find(q => { if (q.kind === 'escales') return false; const r = E.corridor(q).w/2 + .25; for (let i = 0; i < q.pts.length - 1; i++) { const nb = E.nearestOn(g.x, g.z, [q.pts[i], q.pts[i+1]]); if (nb && nb[2] < r) return true; } return false; });
      if (pq) { E.showPath(pq); return; }
      let wb = null; E.terraces.forEach(t => { const nb = E.nearestOn(g.x, g.z, t.ring); if (nb && nb[2] < .8 && (!wb || nb[2] < wb.d)) { const wi = E.wallInfo(t, {x:g.x, z:g.z}); if (Math.abs(wi.hi - wi.go) > .3 && wi.hi >= wi.go) wb = {t, d:nb[2]}; } });
      if (wb) { E.showWall(wb.t, {x:g.x, z:g.z}); return; } }
    if (!g) { E.hideInfo(); return; }
    const cands = E.faces.filter(p => inPoly(g.x, g.z, p.ring)).map(p => ({a:areaOf(p.ring), f:() => E.showTerrace(p)}))
      .concat(E.HID.z ? [] : E.zones.filter(z => inPoly(g.x, g.z, z.ring)).map(z => ({a:areaOf(z.ring), f:() => E.showZone(z)})));
    if (cands.length) { cands.sort((a, b) => a.a - b.a)[0].f(); return; }
    if (inPoly(g.x, g.z, E.fincaRing)) E.showParcel(); else E.hideInfo();
  });
    }],
    [1630, () => {
  // ---- clics en el mapa para los modos nuevos (antes que el resto)
  E.canvas.addEventListener('pointerup', e => {
    if (e._v11 || E.hDrag || !E.down || Math.hypot(e.clientX - E.down.x, e.clientY - E.down.y) > 5 || e.button !== 0 || E.anim) return;
    if (E.mode === 'mark') { if (!E.kType && $('kQ').value.trim()) { const v = $('kQ').value.trim(), n0 = E.norm(v), lst = E.kCat === 'arbol' ? E.ARBOLES : E.LUGARES, hit = lst.find(o => E.norm(o).startsWith(n0)); E.pickK(hit || v); }
      if (!E.kType) { E.showHint(E.kCat === 'arbol' ? 'Primero escribe la especie (olivo, higuera…).' : 'Primero escribe qué es.', 3000); $('kQ').focus(); return; } const g = E.groundHit(e); if (!g) return;
      if (!inPoly(g.x, g.z, E.fincaRing)) { E.showHint('Eso queda fuera de tu terreno. Amplía el límite si también lo usáis.', 4000); return; }
      if (E.isBuild(E.kType)) { const m = E.addMark(E.rectAt([g.x, g.z], E.BSIZE[E.kType] || [4, 3]), {shape:'rect'}); E.showHint(`«${m.name}» puesto. Después lo puedes tocar para moverlo o cambiar su tamaño.`, 5000); e._v11 = true; return; }
      const m = E.addMark([[g.x, g.z]]); E.showHint(`«${m.name}» puesto. Toca otro sitio para poner más.`, 4000); e._v11 = true; return; }
    if (E.mode === 'mline') { const g = E.groundHit(e); if (!g) return; if (e.detail > 1) return; E.kLine.push([g.x, g.z]); E.previewLine(E.kLine); e._v11 = true; return; }
    if (E.mode === 'pickface') { const g = E.groundHit(e); const f = g && E.faces.find(p => inPoly(g.x, g.z, p.ring)); if (!f) { E.showHint('Toca dentro de un bancal.', 3000); return; }
      e._v11 = true; E.finishZone(E.newCultivo({of:f.id, ring:f.ring.map(q => [...q]), name:E.zName(f.name + ' · ' + (E.cTipo === 'herbaceos' ? 'huerto' : E.cTipo === 'lenosos' ? 'leñosos' : 'ganadería'))})); return; }
    if (!E.sess && !E.delMode) { E.setRay(e); const mh = E.ray.intersectObjects(Object.entries(E.mG).filter(([l]) => !E.HID[l]).map(a => a[1]), true)[0]; const mk = mh && E.marks.find(o => o.id === mh.object.userData.mark);
      if (mk) { e._v11 = true; if (mk.shape === 'rect') E.editMark(mk); else E.showMark(mk); return; } }
    if (!E.sess && E.delMode) { const g = E.groundHit(e); const h = E.hitForDelete(e, g); e._v11 = true;
      if (h && e.pointerType === 'touch' && E.armed !== h[1]) { E.delHover(h, e); E.armed = h[1]; return; } E.armed = null;
      if (h) E.delItem(h[0], h[1]); else E.showHint('Aquí no hay nada que borrar. El límite y los bancales no se borran: para quitar un bancal, borra su línea.', 5000); }
  }, true);
  E.finishLine = () => { if (E.mode === 'mline' && E.sess && E.kLine && E.kLine.length > 1) { const m = E.addMark(E.kLine, E.kType === 'Río' ? {w:+$('kW').value} : null); E.kLine = []; E.previewLine(null); E.showHint(`«${m.name}» hecha. Puedes dibujar otra.`, 4000); } else E.showHint('Pon al menos dos puntos.', 3000); };
  E.canvas.addEventListener('dblclick', () => { if (E.mode === 'mline' && E.sess && E.kLine && E.kLine.length > 1) E.finishLine(); });
  $('kDone').onclick = () => E.finishLine();
    }],
  ];
}
