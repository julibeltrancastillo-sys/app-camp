// @ts-nocheck — part de l'editor portat del prototip v13.5. E és l'estat compartit de l'editor;
// les peces comunes són a comu.js. L'ordre d'execució el marca el número de cada pas (línia original).
import {THREE, OrbitControls, TessellateModifier, polygonClipping, History, exportJSON, exportFileName, parseImport,
  $, PKIND, fmt, CLEAR, KEY, KEY_T, KEY_W, KEY_L, inPoly, areaOf, centroid, msg, tools, FS, onboarding, load, store,
  S, HALF, STEP, N, H, heightN} from '../comu.js';

export default function (E) {
  E.updUndo = updUndo; E.showHint = showHint; E.startSession = startSession; E.endSession = endSession; E.clearPreviews = clearPreviews; E.moveHandles = moveHandles;
  return [
    [733, () => {
  // ---- sessió d'edició amb desfer / refer
  E.mode = 'view'; E.sess = null; E.hist = []; E.hi = -1; E.returnPose = null;
  E.setPressed = (id, v) => $(id).setAttribute('aria-pressed', String(v));
  E.lockTools = on => ['limit', 'addT', 'addP', 'add', 'addZ', 'addM'].forEach(i => $(i).disabled = on);
  E.histReset = () => { E.hist = [E.sess.snap()]; E.hi = 0; E.updUndo(); };
  E.commit = () => { if (!E.sess) return; const s = E.sess.snap(); if (s === E.hist[E.hi]) { E.updUndo(); return; } E.hist = E.hist.slice(0, E.hi + 1); E.hist.push(s); E.hi++; E.updUndo(); };
  E.rebuildHandles = () => { const keep = E.selIdx; E.clearHandles(); E.sess && E.sess.handles && E.sess.handles(); E.selIdx = keep; };
  E.afterRestore = () => { E.selIdx = null; E.rebuildHandles(); E.sess.changed(); E.sess.sync && E.sess.sync(); E.updUndo(); };
  E.undo = () => { if (E.sess && E.hi > 0) { E.sess.restore(E.hist[--E.hi]); E.afterRestore(); } };
  E.redo = () => { if (E.sess && E.hi < E.hist.length - 1) { E.sess.restore(E.hist[++E.hi]); E.afterRestore(); } };
  E.deletePoint = () => { if (E.sess && E.sess.del) return E.sess.del(); if (!E.sess || !E.sess.ring || E.selIdx == null) return; const r = E.sess.ring(); if (r.length <= (E.sess.minPts || 3)) return;
    r.splice(E.selIdx, 1); E.selIdx = null; E.rebuildHandles(); E.sess.changed(); E.commit(); };
  document.querySelectorAll('.undo').forEach(b => b.onclick = E.undo);
  document.querySelectorAll('.redo').forEach(b => b.onclick = E.redo);
  document.querySelectorAll('.delpt').forEach(b => b.onclick = E.deletePoint);
  addEventListener('keydown', e => {
    const typing = /INPUT|SELECT|TEXTAREA/.test(document.activeElement.tagName);
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z') { if (typing) return; e.preventDefault(); e.shiftKey ? E.redo() : E.undo(); }
    else if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'y') { e.preventDefault(); E.redo(); }
    else if ((e.key === 'Delete' || e.key === 'Backspace') && !typing && E.sess) { e.preventDefault(); if (E.mode === 'wall' && E.wcur) { E.wcur.pts.pop(); E.wcur.snap.pop(); if (!E.wcur.pts.length) E.wcur = null; E.wDraw(); } else if (E.mode === 'tdraw' && E.selIdx == null) { E.drawPts.pop(); E.rebuildHandles(); E.sess.changed(); E.commit(); } else E.deletePoint(); }
    else if (e.key === 'Escape') { if (E.sess && E.sess.cancel) E.sess.cancel(); else E.hideInfo(); }
    else if (e.key === 'Enter' && E.mode === 'tdraw' && !typing) E.closeDraw();
    else if (e.key === 'Enter' && E.mode === 'wall' && !typing) E.finishWall();
    else if (e.key === 'Enter' && E.mode === 'zdraw' && !typing) E.zClose();
  });
  E.hintTimer = null;
  E.HINT_VIEW = 'Arrastra para moverte · Shift o botón derecho para girar e inclinar · Rueda para acercar';
  $('hintX').onclick = () => $('hint').classList.add('off');
  $('help').onclick = () => E.showHint(E.sess ? E.sess.hint : E.HINT_VIEW, 12000);
  E.canvas.addEventListener('wheel', () => { if (!E.sess) $('hint').classList.add('off'); }, {passive:true});
  E.PANELS = ['lpanel', 'tpanel', 'ppanel', 'panel', 'wpanel', 'zpanel', 'mpanel'];
  E.ringPose = (r, fill=1.25) => { const c = centroid(r); return E.topPose(fill, c, Math.max(8, ...r.map(([x, z]) => Math.hypot(x - c[0], z - c[1])))); };
    }],
    [822, () => {
  // ---- previsualitzacions
  E.drawLine = null; E.pPrev = null; E.prevObj = null; E.cursorPt = null;
    }],
    [1856, () => {
  // ---- herramienta abierta: cada camino / zona / punto con su × para quitarlo
  E.xL = $('xLayer');
  E.xSig = null; E.xList = [];
  E.midOf = P => P.length > 1 ? (P.length % 2 ? P[(P.length - 1)/2] : [(P[P.length/2 - 1][0] + P[P.length/2][0])/2, (P[P.length/2 - 1][1] + P[P.length/2][1])/2]) : P[0];
  E.xItems = () => {
    if (!E.sess) return [];
    if (E.mode === 'pdraw') return E.paths.map(q => ['p', q, E.midOf(q.pts)]);
    if (E.mode === 'cpick' || E.mode === 'pickface') return E.zones.filter(z => z.kind !== 'agua').map(z => ['z', z, z._c || E.interiorPt(z.ring)]);
    if (E.mode === 'mark' || E.mode === 'mline') return E.marks.filter(m => m.cat === E.kCat).map(m => ['m', m, E.midOf(m.pts)]);
    if (E.mode === 'apick') return [...E.marks.filter(m => m.cat === 'agua').map(m => ['m', m, E.midOf(m.pts)]), ...E.zones.filter(z => z.kind === 'agua').map(z => ['z', z, z._c || E.interiorPt(z.ring)])];
    return []; };
  E.v3x = new THREE.Vector3();
  (function xLoop() {
    const L = E.xItems(), sig = L.map(a => a[0] + a[1].id + a[1].name).join('|');
    if (sig !== E.xSig) { E.xSig = sig; E.xList = L;
      E.xL.innerHTML = L.map((a, i) => `<button class="xb" data-i="${i}" aria-label="Quitar ${E.esc(a[1].name)}">${E.esc(a[1].name)}<i>×</i></button>`).join('');
      E.xL.querySelectorAll('.xb').forEach(b => b.onclick = () => { const a = E.xList[+b.dataset.i]; if (a) { E.delItem(a[0], a[1]); E.xSig = null; } }); }
    E.xL.querySelectorAll('.xb').forEach((b, i) => { const c = L[i] ? L[i][2] : E.xList[i][2]; E.v3x.set(c[0], E.heightAt(c[0], c[1]) + 1.5, c[1]); const d = E.camera.position.distanceTo(E.v3x); E.v3x.project(E.camera);
      if (E.v3x.z > 1 || d > 400) { b.style.display = 'none'; return; } b.style.display = ''; b.style.left = ((E.v3x.x + 1)/2*innerWidth) + 'px'; b.style.top = ((1 - E.v3x.y)/2*innerHeight) + 'px'; });
    requestAnimationFrame(xLoop); })();
    }],
    [2114, () => {
  // ---- clic derecho sin arrastrar = salir de la herramienta (como en los juegos)
  E.rDown = null;
  addEventListener('pointerdown', e => { if (e.button === 2 && e.target === E.canvas) E.rDown = [e.clientX, e.clientY]; }, true);
  addEventListener('pointerup', e => { if (e.button !== 2 || !E.rDown) return; const mv = Math.hypot(e.clientX - E.rDown[0], e.clientY - E.rDown[1]); E.rDown = null; if (mv > 5 || !E.sess) return;
    if (E.sess.light) { if (E.mode === 'pdraw') { if (E.sess.pts.length || E.sess.ext) { E.pFinish(); if (E.sess.ext) E.pFinish(); return; } } else if (E.QD.pts.length) { E.qdReset(); return; } else if (E.mode === 'mline' && E.kLine && E.kLine.length > 1) { const m = E.addMark(E.kLine, E.kType === 'Río' ? {w:+$('kW').value} : null); E.kLine = []; E.previewLine(null); return; } E.closeLight(); }
    else if (E.sess.cancel) E.sess.cancel(); }, true);
  E.canvas.addEventListener('contextmenu', e => e.preventDefault());
    }],
  ];

  function updUndo() {
    document.querySelectorAll('.undo').forEach(b => b.disabled = !E.sess || E.hi <= 0);
    document.querySelectorAll('.redo').forEach(b => b.disabled = !E.sess || E.hi >= E.hist.length - 1);
    document.querySelectorAll('.delpt').forEach(b => b.disabled = E.sess && E.sess.canDel ? !E.sess.canDel() : !(E.sess && E.sess.ring && E.selIdx != null && E.sess.ring().length > (E.sess.minPts || 3)));
    document.querySelectorAll('.delw').forEach(b => b.disabled = !(E.sess && E.sess.canDel && E.sess.canDel()));
  }

  function showHint(t, ms=8000) { $('hintT').textContent = t; $('hint').classList.remove('off'); clearTimeout(E.hintTimer); E.hintTimer = setTimeout(() => $('hint').classList.add('off'), ms); }

  // ---- sistema únic d'eines: obrir i tancar passen només per aquí (abans hi havia 3–5 capes embolcallades)
  function startSession(m, panel, pose, s) {
    const light = !!(s && s.light);
    E.coach = null; E.renderCoach(); E.delHover(null); E.closePops();
    // una eina «pesada» (Límite, Bancales…) tanca el dock; una de lleugera s'hi queda dins
    if (E.dMode && !light) { E.dMode = null; E.delMode = false; document.body.classList.remove('delmode'); document.querySelectorAll('.db[data-m]').forEach(x => x.setAttribute('aria-pressed', 'false')); $('tray').hidden = true; }
    E.mode = m; E.sess = s; E.hideInfo(); E.lockTools(true); document.body.classList.add('editing');
    E.PANELS.forEach(i => $(i).style.display = i === panel ? 'block' : 'none');
    // v12: la càmera no salta en obrir una eina
    E.clearHandles(); s.handles && s.handles(); E.histReset(); E.showHint(s.hint, 10000);
    E.lockDock(!light);
    if (light) {
      $('tray').querySelectorAll('.panel').forEach(pn => { if (pn.id !== panel) document.body.append(pn); });   // només un panell a la safata
      $('tray').append($(panel)); $('tray').hidden = false; document.body.classList.add('lighttool'); $('tl').hidden = $('trayT').hidden = $('keys').hidden = !E.dMode;
      // a les eines de Zonas, tot el que es pot moure porta la seva ✥
      const hs = s.handles; s.handles = () => { hs && hs(); E.moveHandles(); }; s.sync = () => { E.saveMarks(); E.saveZones(); E.renderLegend(); }; E.clearHandles(); s.handles();
    }
    tools.begin(m, light);
  }

  function endSession(pose, done) {
    E.showFaceOutlines(false); E.pfLast = null; E.rectA = null; E.lockDock(false);
    if (document.body.classList.contains('lighttool')) { document.body.classList.remove('lighttool'); $('tray').querySelectorAll('.panel').forEach(pn => document.body.append(pn)); $('tl').hidden = $('trayT').hidden = $('keys').hidden = false;
      $('tl').querySelectorAll('.tile.on').forEach(t => t.classList.remove('on')); if (!E.KEEPTRAY) { if (E.dMode) E.setDock(E.dMode); else $('tray').hidden = true; } }
    $('cBancal').setAttribute('aria-pressed', 'false');
    E.clearHandles(); E.sess = null; E.hist = []; E.hi = -1; E.updUndo(); E.mode = 'view';
    E.PANELS.forEach(i => $(i).style.display = 'none'); E.lockTools(false); document.body.classList.remove('editing');
    E.catRef.visible = false; E.clearPreviews(); $('hint').classList.add('off'); E.renderLegend();
    E.returnPose = null; if (done) setTimeout(done, 0);
    tools.end(); E.checkFin();
  }

  function clearPreviews() { if (E.setDots) E.setDots(null); if (window.__pRib) { E.scene.remove(window.__pRib); E.disposeObj(window.__pRib); window.__pRib = null; }
    [E.drawLine, E.pPrev, E.prevObj].forEach(o => { if (o) { E.scene.remove(o); E.disposeObj(o); } }); E.drawLine = E.pPrev = E.prevObj = null;
    if (E.pObjs.has('__prev')) E.pObjs.delete('__prev');
  }

  // ---- en las herramientas de Zonas, todo lo que se puede mover lleva su ✥ (menos lo que es «todo un bancal» o «toda la finca»).
  // Cada herramienta enseña las ✥ de SU sección: cultivos (zonas, árboles y plantas), lugares o agua.
  function secM(m) { return m.cat === 'arbol' ? 'c' : m.cat === 'lugar' ? 'l' : 'a'; }
  function secZ(z) { return z.kind === 'agua' ? 'a' : 'c'; }
  function moveHandles(secArg, skip) { if (!E.sess) return; let sec = secArg;
    if (!sec) { if (!E.sess.light || !['cpick', 'pickface', 'mark', 'apick', 'mline', 'kedit'].includes(E.mode) || E.QD.pts.length || (E.kLine && E.kLine.length)) return;
      sec = E.mode === 'cpick' || E.mode === 'pickface' ? 'c' : E.mode === 'apick' || E.mode === 'mline' ? 'a' : E.mode === 'mark' ? ({arbol:'c', lugar:'l', agua:'a'}[E.kCat] || 'l') : E.sess.mk ? secM(E.sess.mk) : null;
      skip = skip || E.sess.mk; if (!sec) return; }
    E.marks.forEach(m => { if (m === skip || secM(m) !== sec || E.HID[E.CATL[m.cat]]) return; const cen = () => m.shape === 'rect' ? centroid(m.pts) : m.pts.length > 1 ? m.pts[Math.floor(m.pts.length/2)] : m.pts[0];
      E.addHandle('mv', cen, (x, z) => { const c = cen(), dx = x - c[0], dz = z - c[1]; m.pts = m.pts.map(q => [q[0] + dx, q[1] + dz]); E.buildMark(m); }); });
    if (!E.HID.z) E.zones.forEach(z => { if (z === skip || secZ(z) !== sec || z.of || z.allFinca || z.ring.length < 3) return; const cen = () => E.interiorPt(z.ring);
      E.addHandle('mv', cen, (x, zz) => { const c = cen(), dx = x - c[0], dz = zz - c[1]; z.ring = z.ring.map(q => [q[0] + dx, q[1] + dz]); E.buildZone(z); }); }); }
}
