// @ts-nocheck — part de l'editor portat del prototip v13.5. E és l'estat compartit de l'editor;
// les peces comunes són a comu.js. L'ordre d'execució el marca el número de cada pas (línia original).
import {THREE, OrbitControls, TessellateModifier, polygonClipping, History, exportJSON, exportFileName, parseImport,
  $, PKIND, fmt, CLEAR, KEY, KEY_T, KEY_W, KEY_L, inPoly, areaOf, centroid, msg, tools, FS, onboarding, load, store,
  S, HALF, STEP, N, H, heightN} from '../comu.js';

export default function (E) {
  E.closeDraw = closeDraw; E.defaultAB = defaultAB; E.neighbourLevel = neighbourLevel; E.syncTForm = syncTForm; E.updTStats = updTStats; E.terraceSession = terraceSession; E.wSnap = wSnap; E.extendEnd = extendEnd; E.wDraw = wDraw; E.wallMove = wallMove; E.wallClick = wallClick; E.finishWall = finishWall; E.clearHi = clearHi; E.highlight = highlight; E.showGap = showGap; E.wallInfo = wallInfo; E.showWall = showWall; E.removeBancal = removeBancal;
  return [
    [829, () => {
  // ---- 2. bancals
  E.drawPts = [];
  E.tDrawUI = on => { $('tDrawRow').style.display = on ? 'flex' : 'none'; $('tForm').style.display = on ? 'none' : 'block';
    $('tSub').textContent = on ? 'Haz clic en el terreno para poner las esquinas. Ciérralo haciendo clic en el primer punto.' : 'Arrastra las esquinas para ajustar la forma.'; };
  E.updDrawLine = () => {
    if (E.drawLine) { E.scene.remove(E.drawLine); E.disposeObj(E.drawLine); E.drawLine = null; }
    const pts = E.cursorPt && E.drawPts.length ? [...E.drawPts, E.cursorPt] : E.drawPts;
    if (pts.length > 1) { E.drawLine = new THREE.Line(new THREE.BufferGeometry().setFromPoints(E.drape(pts, .5, false).map(([x, z]) => new THREE.Vector3(x, E.heightAt(x, z) + .3, z))), new THREE.LineBasicMaterial({color:0xffffff, depthTest:false})); E.drawLine.renderOrder = 10; E.scene.add(E.drawLine); }
  };
  $('addT').onclick = () => {
    E.drawPts = []; E.tDrawUI(true); $('tTitle').textContent = 'Nuevo bancal';
    E.startSession('tdraw', 'tpanel', E.ringPose(E.fincaRing, 1.1), {
      hint:'Clic para poner esquinas · Clic en el primer punto para cerrar · Arrastra para moverte',
      ring:() => E.drawPts, minPts:1, snap:() => JSON.stringify(E.drawPts), restore:s => { E.drawPts = JSON.parse(s); },
      changed:E.updDrawLine, handles:() => E.drawPts.forEach((_, i) => E.addHandle(i ? 'v' : 'first', () => E.drawPts[i], (x, z) => { E.drawPts[i] = E.snapPt(x, z); }, {idx:i, click: i ? null : () => E.closeDraw()})),
      cancel:() => { E.drawPts = []; E.endSession(); } });
  };
  E.outsideRange = t => { let lo = 1e9, hi = -1e9; const R = t.ring, sgn = Math.sign(R.reduce((a, [x, z], i) => { const [x2, z2] = R[(i+1) % R.length]; return a + x*z2 - x2*z; }, 0)) || 1;
    for (let i = 0; i < R.length; i++) { const [x0, z0] = R[i], [x1, z1] = R[(i+1) % R.length], len = Math.hypot(x1-x0, z1-z0) || 1, nx = sgn*(z1-z0)/len, nz = -sgn*(x1-x0)/len, n = Math.max(1, Math.ceil(len));
      for (let s = 0; s <= n; s++) { const x = x0 + (x1-x0)*s/n, z = z0 + (z1-z0)*s/n, g = E.heightAt(x + nx*.4, z + nz*.4, t.id); lo = Math.min(lo, g); hi = Math.max(hi, g); } }
    return {lo, hi}; };
  E.meanInside = r => { let m = 0, n = 0; const bb = E.bbox(r); for (let x = bb[0]; x <= bb[1]; x += 1) for (let z = bb[2]; z <= bb[3]; z += 1) if (inPoly(x, z, r)) { m += heightN(x, z); n++; } if (!n) { const c = centroid(r); return heightN(c[0], c[1]); } return m/n; };
  E.nextName = () => { let k = E.terraces.length + 1; while (E.terraces.some(t => t.name === 'Bancal ' + k)) k++; return 'Bancal ' + k; };
  E.strip = t => { const {bb, ...o} = t; return JSON.stringify(o); };
  E.curT = () => E.sess && E.sess.t;
  E.tApply = (fn) => { const t = E.curT(); if (!t) return; fn(t); E.sess.changed(); };
  $('tFlat').onclick = () => E.tApply(t => { t.sloped = false; t.hb = t.ha; E.rebuildHandles(); E.syncTForm(t); E.commit(); });
  $('tSlope').onclick = () => E.tApply(t => { if (!t.a) E.defaultAB(t); t.sloped = true; E.rebuildHandles(); E.syncTForm(t); E.commit(); });
  E.setWall = (t, v) => { const {lo} = E.outsideRange(t); t.ha = t.hb = lo + v; };
  $('tWall').oninput = () => { const v = parseFloat($('tWall').value); if (isFinite(v)) E.tApply(t => E.setWall(t, v)); };
  $('tOa').oninput = () => { const v = parseFloat($('tOa').value); if (isFinite(v)) E.tApply(t => { t.ha = E.heightAt(...t.a, t.id) + v; }); };
  $('tOb').oninput = () => { const v = parseFloat($('tOb').value); if (isFinite(v)) E.tApply(t => { t.hb = E.heightAt(...t.b, t.id) + v; }); };
  ['tWall', 'tOa', 'tOb', 'tName', 'pW', 'pName', 'fL', 'fW', 'fT', 'fH', 'fName'].forEach(i => $(i).addEventListener('change', () => E.commit()));
  $('tName').oninput = () => { const t = E.curT(); if (t) t.name = $('tName').value; };
  document.querySelectorAll('[data-step]').forEach(b => b.onclick = () => {
    const [k, d] = b.dataset.step.split(':'), dv = parseFloat(d), inp = {wall:'tWall', a:'tOa', b:'tOb', pw:'pW'}[k];
    $(inp).value = (parseFloat($(inp).value || 0) + dv).toFixed(1); $(inp).dispatchEvent(new Event('input')); E.commit(); });
  document.querySelectorAll('[data-snap]').forEach(b => b.onclick = () => E.tApply(t => { const [k, how] = b.dataset.snap.split(':');
    const P = k === 'a' ? t.a : t.b, Q = k === 'a' ? t.b : t.a, v = how === 'ras' ? E.heightAt(P[0], P[1], t.id) : E.neighbourLevel(t, P, Q);
    if (k === 'a') t.ha = +v.toFixed(2); else t.hb = +v.toFixed(2); E.syncTForm(t); E.commit(); }));
  $('tFit').onclick = () => E.tApply(t => { if (t.sloped) { t.ha = +E.heightAt(...t.a, t.id).toFixed(2); t.hb = +E.heightAt(...t.b, t.id).toFixed(2); } else t.ha = t.hb = +E.meanInside(t.ring).toFixed(2); E.syncTForm(t); E.commit(); });
  $('tClose').onclick = () => E.closeDraw();
  $('tCancel').onclick = () => E.sess && E.sess.cancel();
  $('tSave').onclick = () => {
    if (E.mode === 'tdraw') { E.closeDraw(); return; }
    const t = E.curT(); if (!t) return; t.name = ($('tName').value || '').trim() || t.name;
    const cr = E.clipRing(t.ring, t.id); if (cr) t.ring = cr;
    E.saveTerraces(); E.refreshAll();
    const c = centroid(t.ring), y = E.heightAt(c[0], c[1]), d = Math.max(35, Math.sqrt(areaOf(t.ring))*2.2);
    E.endSession({p:new THREE.Vector3(c[0] + d*.7*Math.cos(E.AXIS + 2.1), y + d*.55, c[1] + d*.7*Math.sin(E.AXIS + 2.1)), t:new THREE.Vector3(c[0], y, c[1])}, () => E.showTerrace(t));
  };
    }],
    [1046, () => {
  // ---- v5 · murs: dibuixar línies que tallen la finca
  E.wcur = null; E.wLines = null; E.wTimer = null;
  E.wallSegs = skip => { const S = [], add = (P, closed) => { const n = closed ? P.length : P.length - 1; for (let i = 0; i < n; i++) S.push([P[i], P[(i+1) % P.length]]); };
    add(E.fincaRing, true); E.walls.forEach(w => { if (w !== skip) add(w.pts, false); }); return S; };
  E.wClear = () => { if (E.wLines) { E.scene.remove(E.wLines); E.disposeObj(E.wLines); E.wLines = null; } E.wcur = null; };
  E.updWStats = () => { $('wsN').textContent = String(E.walls.length); $('wsB').textContent = String(E.faces.length); };
  $('addT').onclick = () => {
    const backup = JSON.stringify({walls: E.walls, props:E.props.map(({bb, ring, _m, ...p}) => p)});
    const contWas = $('vCont').checked; if (!contWas) { $('vCont').checked = true; E.U.uCont.value = 1; }
    const restoreCont = () => { if (!contWas) { $('vCont').checked = false; E.U.uCont.value = 0; } };
    const wsel = () => { const h = E.handles.find(q => q.idx === E.selIdx); return h && h.w ? h : null; };
    const s = {
      hint:'Clic donde empieza el muro (en el límite o en otro muro) · Clics para hacer curvas · Clic en el límite o en un muro para acabar',
      snap:() => JSON.stringify(E.walls), restore:x => { E.walls = JSON.parse(x); E.wcur = null; },
      changed:() => { E.wDraw(); clearTimeout(E.wTimer); E.wTimer = setTimeout(() => { E.repartition(); E.refreshAll(); E.updWStats(); }, 80); },
      handles:() => { let k = 0; E.walls.forEach(w => {
        w.pts.forEach((_, i) => E.addHandle('v', () => w.pts[i], (x, z) => { const r = E.wSnap(x, z, w); w.pts[i] = [r[0], r[1]]; }, {idx:k++, w, vi:i}));
        for (let i = 0; i < w.pts.length - 1; i++) E.addHandle('m', () => w.pts[i+1] ? [(w.pts[i][0] + w.pts[i+1][0])/2, (w.pts[i][1] + w.pts[i+1][1])/2] : null, null, {show:() => w.pts[i+1] && E.segPx(w.pts[i], w.pts[i+1]) > 70, insertIn:w, insert:i + 1}); }); },
      canDel:() => !!wsel(),
      del:() => { const h = wsel(); if (!h) return; if (h.w.pts.length > 2) h.w.pts.splice(h.vi, 1); else E.walls = E.walls.filter(w => w !== h.w); E.selIdx = null; E.rebuildHandles(); s.changed(); E.commit(); },
      delWall:() => { const h = wsel(); if (!h) return; E.walls = E.walls.filter(w => w !== h.w); E.selIdx = null; E.rebuildHandles(); s.changed(); E.commit(); },
      cancel:() => { if (E.wcur) { E.wcur = null; E.cursorPt = null; E.wDraw(); return; }
        const b = JSON.parse(backup); E.walls = b.walls; E.props = b.props; E.wClear(); restoreCont(); E.reAll(); E.endSession(); },
      save:() => { E.finishWall(); clearTimeout(E.wTimer); E.wClear(); restoreCont(); E.reAll(); E.saveTerraces(); E.endSession(); } };
    E.startSession('wall', 'wpanel', E.ringPose(E.fincaRing, 1.1), s); E.wDraw(); E.updWStats();
  };
  document.querySelectorAll('.delw').forEach(b => b.onclick = () => E.sess && E.sess.delWall && E.sess.delWall());
  $('wCancel').onclick = () => { if (E.sess) { E.wcur = null; E.sess.cancel(); } };
  $('wSave').onclick = () => E.sess && E.sess.save && E.sess.save();
  E.updPExt = () => { if (E.drawLine) { E.scene.remove(E.drawLine); E.disposeObj(E.drawLine); E.drawLine = null; }
    const q = E.sess && E.sess.q; if (!q || !E.cursorPt || E.hDrag) return; const a = q.pts[q.pts.length - 1];
    E.drawLine = new THREE.Line(new THREE.BufferGeometry().setFromPoints(E.drape([a, E.cursorPt], .5, false).map(([x, z]) => new THREE.Vector3(x, E.heightAt(x, z) + .3, z))), new THREE.LineDashedMaterial({color:0xffffff, dashSize:.6, gapSize:.4, depthTest:false}));
    E.drawLine.computeLineDistances(); E.drawLine.renderOrder = 10; E.scene.add(E.drawLine); };
    }],
    [1352, () => {
  // ---- ressaltat temporal (mur o tros sense bancal)
  E.hiObj = null;
  E.focusOn = (c, size) => { const y = E.heightAt(c[0], c[1]), d = Math.max(30, size*2.4);
    E.flyTo({p:new THREE.Vector3(c[0] + d*.7*Math.cos(E.AXIS + 2.1), y + d*.6, c[1] + d*.7*Math.sin(E.AXIS + 2.1)), t:new THREE.Vector3(c[0], y, c[1])}); };
  // ---- tros sense bancal: l'app ho detecta i proposa
  E.gapList = [];
    }],
    [2072, () => {
  // ---- bordes de bancal: se ven clicables al pasar por encima
  document.body.insertAdjacentHTML('beforeend', '<div id="wTip" hidden></div>');
  E.wHi = null; E.hvT = 0;
  E.wHiClear = () => { if (E.wHi) { E.scene.remove(E.wHi); E.disposeObj(E.wHi); E.wHi = null; } };
  E.canvas.addEventListener('pointermove', e => { if (e.buttons) return; const t = performance.now(); if (t - E.hvT < 60) return; E.hvT = t;
    const tip = $('wTip'); let key = null, wall = null;
    if (!E.sess && !E.anim) { E.setRay(e);
      const mh = E.ray.intersectObjects(Object.entries(E.mG).filter(([l]) => !E.HID[l]).map(a => a[1]), true)[0], mk = mh && E.marks.find(o => o.id === mh.object.userData.mark);
      if (mk) key = E.CATL[mk.cat] + mk.id;
      else if (!document.body.classList.contains('playmode')) { const wh = E.ray.intersectObjects(E.tLayer.children, true)[0]; if (wh && wh.object.userData.wall) { const tt = E.terraces.find(x => x.id === wh.object.userData.wall); if (tt) wall = {t:tt, w:E.wallInfo(tt, wh.point)}; } }
      if (!key) { const g = E.groundHit(e); if (g) { const z = E.zones.filter(o => o.ring.length > 2 && inPoly(g.x, g.z, o.ring)).sort((a, b) => areaOf(a.ring) - areaOf(b.ring))[0];
        const pq = E.paths.find(q => q.pts.some((_, i) => i && (E.nearestOn(g.x, g.z, [q.pts[i-1], q.pts[i]]) || [0, 0, 99])[2] < 2));
        const f = E.faces.find(o => inPoly(g.x, g.z, o.ring)); key = pq ? 'p' + pq.id : z ? 'z' + z.id : f ? 't' + f.id : null; } } }
    E.hoverKey = key;
    E.wHiClear(); if (wall) { const [a, b] = wall.w.e, P = [a, b].map(([x, z]) => new THREE.Vector3(x, E.tH(wall.t, x, z) + .15, z));
      E.wHi = new THREE.Mesh(new THREE.TubeGeometry(new THREE.LineCurve3(P[0], P[1]), 2, .22, 6), new THREE.MeshBasicMaterial({color:0xffb347, depthTest:false})); E.wHi.renderOrder = 15; E.scene.add(E.wHi);
      E.canvas.style.cursor = 'pointer'; tip.textContent = `Borde de ${wall.t.name} · clic para la altura, piedra o talud`; tip.style.left = e.clientX + 'px'; tip.style.top = e.clientY + 'px'; tip.hidden = false; }
    else { if (!E.sess && E.canvas.style.cursor === 'pointer') E.canvas.style.cursor = ''; tip.hidden = true; } });
  E.canvas.addEventListener('pointerleave', () => { E.wHiClear(); $('wTip').hidden = true; E.hoverKey = null; });
  // al acabar un bancal: ventana con 2 pasos para cambiar sus muros (se puede silenciar)
  E.tipMuros = (faces, force) => { if (!force && (!faces || !faces.length || load('finca3d.v13.tipmuros', false))) return; store('finca3d.v13.tipmuros', true);   // solo la primera vez (y desde Ayuda › Guías)
    const f = faces && faces.length ? faces.slice().sort((a, b) => areaOf(b.ring) - areaOf(a.ring))[0] : null; let d = $('tipMuros');
    if (!d) { d = document.createElement('div'); d.id = 'tipMuros'; document.body.appendChild(d); }
    d.innerHTML = `<div class="cbox" role="dialog" aria-label="Muros del bancal"><h3>Prueba a cambiar los muros del bancal</h3><p class="tmsub">Los bancales nuevos nacen con talud de tierra. Puedes ponerles muro de piedra en 2 pasos:</p>
      <ol class="tmsteps"><li><b>Toca el bancal</b> en el mapa.</li><li>Pulsa <b>«Editar suelo y muros»</b>, pon el suelo en <b>Llano</b> o <b>Inclinado</b> y elige <b>Todos con muro</b> o <b>Todos en talud</b>.</li></ol>
      <div class="tmrow"><button class="btn ghost" id="tmNot">Cerrar</button><button class="btn pri" id="tmGo">${f ? 'Enséñame' : 'Entendido'}</button></div></div>`;
    d.hidden = false; const close = () => { d.hidden = true; };
    $('tmNot').onclick = close;
    $('tmGo').onclick = () => { close(); if (!f) return; try { E.endSession(); } catch (e) {} E.showTerrace(f); E.openBedEd(); }; };
  $('cArb').onclick = () => { E.KEEPTRAY = true; E.closeLight(); E.KEEPTRAY = false; E.kPlant = E.cTipo === 'herbaceos'; E.openMark('arbol'); const t = $('tl').querySelector('.tile[data-st="5"]'); if (t) t.classList.add('on'); };
    }],
    [2128, () => {
  // ---- bancal nuevo sobre cosas ya colocadas: avisar y decidir
  document.body.insertAdjacentHTML('beforeend', `<div id="bwDlg" hidden><div class="wl card"><h2 id="bwT"></h2><p id="bwP"></p>
    <div class="row" style="margin-top:10px"><button class="btn ghost" id="bwKeep">Mantenerlos</button><button class="btn pri" id="bwDel">Eliminarlos</button></div></div></div>`);
  document.head.insertAdjacentHTML('beforeend', '<style>#bwDlg{position:fixed;inset:0;display:grid;place-items:center;background:rgba(0,0,0,.35);z-index:30}#bwDlg[hidden]{display:none}#bwDlg .wl{max-width:380px;padding:20px}</style>');
  E.bancalHits = P => { const hit = [];
    E.marks.forEach(m => { const d = m.shape === 'rect' ? Math.min(...m.pts.map(q => E.segDist(q[0], q[1], P)), E.segDist(...centroid(m.pts), P)) : Math.min(...m.pts.map(q => E.segDist(q[0], q[1], P))); if (d < (m.shape === 'rect' ? 2 : 1.5)) hit.push(['m', m]); });
    E.zones.forEach(z => { if (z.allFinca || z.of) return; const cut = P.some((q, i) => i && z.ring.some((a, j) => { const b = z.ring[(j + 1) % z.ring.length]; const d = (p1, p2, p3) => (p2[0]-p1[0])*(p3[1]-p1[1]) - (p2[1]-p1[1])*(p3[0]-p1[0]); const A = P[i-1]; return d(A, q, a)*d(A, q, b) < 0 && d(a, b, A)*d(a, b, q) < 0; })); if (cut) hit.push(['z', z]); });
    E.paths.forEach(q => { if (q.pts.some(r => E.segDist(r[0], r[1], P) < 1)) hit.push(['p', q]); });
    if (!hit.length) return;
    $('bwT').textContent = `Este bancal afecta a ${hit.length} ${hit.length === 1 ? 'objeto' : 'objetos'}`;
    $('bwP').textContent = hit.map(a => a[1].name).slice(0, 6).join(', ') + (hit.length > 6 ? '…' : '') + '. Si los eliminas, los vuelves a poner donde toque. Si los mantienes, se recolocan sobre el terreno nuevo.';
    $('bwDlg').hidden = false;
    $('bwKeep').onclick = () => { $('bwDlg').hidden = true; };
    $('bwDel').onclick = () => { $('bwDlg').hidden = true;
      hit.forEach(([k, it]) => { if (k === 'm') { E.marks = E.marks.filter(o => o !== it); E.dropMark(it); } else if (k === 'z') { E.zones = E.zones.filter(o => o !== it); E.dropZone(it); } else { const o = E.pObjs.get(it.id); if (o) { E.pLayer.remove(o); E.disposeObj(o); } E.pObjs.delete(it.id); E.delLabel('p' + it.id); E.paths = E.paths.filter(o => o !== it); } });
      E.saveMarks(); E.saveZones(); E.savePaths(); E.refreshAll(); E.showToast(`${hit.length} ${hit.length === 1 ? 'objeto eliminado' : 'objetos eliminados'}.`); }; };
    }],
  ];

  function closeDraw() {
    if (E.drawPts.length < 3) { E.showHint('Hacen falta al menos 3 esquinas.', 4000); return; }
    const ring0 = E.drawPts.map(q => [...q]), ring = E.clipRing(ring0);
    if (!ring || areaOf(ring) < 2) { E.showHint('Este trozo ya es de otro bancal o queda fuera de la finca.', 5000); return; }
    E.drawPts = []; E.cursorPt = null; if (E.drawLine) { E.scene.remove(E.drawLine); E.drawLine = null; }
    const h = +E.meanInside(ring).toFixed(2);
    const t = {id:'t' + Date.now().toString(36), name:E.nextName(), ring, sloped:false, ha:h, hb:h, a:null, b:null, crop:''};
    E.terraces.push(t); t.bb = E.bbox(ring); E.drawMask(); E.buildTerrace(t);
    E.terraceSession(t, null);
  }

  function defaultAB(t) {
    const r = t.ring, bb = E.bbox(r), P = [];
    for (let x = bb[0]; x <= bb[1]; x += 1) for (let z = bb[2]; z <= bb[3]; z += 1) if (inPoly(x, z, r)) P.push([x, z, heightN(x, z)]);
    if (P.length < 3) r.forEach(([x, z]) => P.push([x, z, heightN(x, z)]));
    const n = P.length, mx = P.reduce((a, q) => a + q[0], 0)/n, mz = P.reduce((a, q) => a + q[1], 0)/n, mh = P.reduce((a, q) => a + q[2], 0)/n;
    let sxx = 0, szz = 0, sxz = 0, sxh = 0, szh = 0;
    P.forEach(([x, z, h]) => { const dx = x - mx, dz = z - mz, dh = h - mh; sxx += dx*dx; szz += dz*dz; sxz += dx*dz; sxh += dx*dh; szh += dz*dh; });
    const det = sxx*szz - sxz*sxz || 1, gx = (sxh*szz - szh*sxz)/det, gz = (szh*sxx - sxh*sxz)/det, gl = Math.hypot(gx, gz) || 1;
    const ux = gx/gl, uz = gz/gl, proj = r.map(([x, z]) => (x - mx)*ux + (z - mz)*uz), hi = Math.max(...proj), lo = Math.min(...proj);
    const plane = (x, z) => mh + gx*(x - mx) + gz*(z - mz);
    t.a = [mx + ux*hi, mz + uz*hi]; t.b = [mx + ux*lo, mz + uz*lo];
    t.ha = +plane(...t.a).toFixed(2); t.hb = +plane(...t.b).toFixed(2);
  }

  // alçada del veí (o del terreny) just a fora del bancal, en la direcció de B cap a A (o al revés)
  function neighbourLevel(t, from, away) {
    let dx = from[0] - away[0], dz = from[1] - away[1]; const l = Math.hypot(dx, dz) || 1; dx /= l; dz /= l;
    let x = from[0], z = from[1]; for (let k = 0; k < 400 && inPoly(x, z, t.ring); k++) { x += dx*.25; z += dz*.25; }
    x += dx*.5; z += dz*.5; const nb = E.terraceAt(x, z, t.id); return nb ? E.tH(nb, x, z) : heightN(x, z);
  }

  function syncTForm(t) {
    $('tName').value = t.name; E.setPressed('tFlat', !t.sloped); E.setPressed('tSlope', !!t.sloped);
    $('tFlatBox').style.display = t.sloped ? 'none' : 'block'; $('tSlopeBox').style.display = t.sloped ? 'block' : 'none';
    const {lo} = E.outsideRange(t); $('tWall').value = (t.ha - lo).toFixed(1);
    if (t.sloped) { $('tOa').value = (t.ha - E.heightAt(...t.a, t.id)).toFixed(1); $('tOb').value = (t.hb - E.heightAt(...t.b, t.id)).toFixed(1); }
  }

  function updTStats(t) { const st = E.terraceStats(t);
    $('tsA').textContent = fmt(st.area) + ' m²'; $('tsW').textContent = fmt(st.wmax, 1) + ' m';
    $('tsP').textContent = t.sloped ? fmt(st.slope) + ' %' : 'Llano'; $('tsM').textContent = '≈ ' + Math.round(st.vol).toLocaleString('es-ES') + ' m³'; }

  function terraceSession(t, backup) {
    E.tDrawUI(false); $('tTitle').textContent = backup ? 'Editar bancal' : 'Nuevo bancal';
    const s = {
      hint:'Arrastra las esquinas' + ' · + añade un punto · Ajusta el muro con − y +',
      ring:() => t.ring, minPts:3, snap:() => E.strip(t), restore:x => { Object.assign(t, JSON.parse(x)); },
      changed:() => { t.bb = E.bbox(t.ring); E.drawMask(); E.buildTerrace(t); E.updTStats(t); },
      sync:() => E.syncTForm(t),
      handles:() => { E.ringHandles(() => t.ring, true, 'v', t.id); if (t.sloped) { E.addHandle('A', () => t.a, (x, z) => { t.a = [x, z]; }); E.addHandle('B', () => t.b, (x, z) => { t.b = [x, z]; }); } },
      cancel:() => { if (backup) Object.assign(t, JSON.parse(backup)); else { E.terraces = E.terraces.filter(o => o !== t); const o = E.tObjs.get(t.id); if (o) { E.tLayer.remove(o); E.disposeObj(o); } E.tObjs.delete(t.id); E.delLabel('t' + t.id); } E.refreshAll(); E.endSession(); },
      t };
    if (E.mode === 'tdraw') { E.mode = 'tedit'; E.sess = s; E.clearHandles(); s.handles(); E.histReset(); E.showHint(s.hint); }
    else E.startSession('tedit', 'tpanel', E.ringPose(t.ring, 1.5), s);
    s.changed(); s.sync();
  }

  function wSnap(x, z, skip) {   // [x, z, enganxat?] al límit o a un altre mur
    const [sx, sy] = E.screenOf(x, E.heightAt(x, z), z); let best = null, bd = 18;
    E.fincaRing.concat(...E.walls.filter(w => w !== skip).map(w => w.pts)).forEach(([vx, vz]) => { const [a, b] = E.screenOf(vx, E.heightAt(vx, vz), vz), d = Math.hypot(a - sx, b - sy); if (d < bd) { bd = d; best = [vx, vz]; } });
    if (best) return [best[0], best[1], true]; bd = 14;
    E.wallSegs(skip).forEach(([p, q]) => { const dx = q[0]-p[0], dz = q[1]-p[1], l2 = dx*dx + dz*dz || 1, k = Math.max(0, Math.min(1, ((x-p[0])*dx + (z-p[1])*dz)/l2)), px = p[0] + dx*k, pz = p[1] + dz*k, [a, b] = E.screenOf(px, E.heightAt(px, pz), pz), d = Math.hypot(a - sx, b - sy); if (d < bd) { bd = d; best = [px, pz]; } });
    return best ? [best[0], best[1], true] : [x, z, false];
  }

  function extendEnd(P, i, j) {   // un extrem solt s'allarga fins al límit o al mur més proper
    const [x, z] = P[i], dx = x - P[j][0], dz = z - P[j][1], l = Math.hypot(dx, dz) || 1, ux = dx/l, uz = dz/l; let best = 60;
    E.wallSegs(null).forEach(([p, q]) => { const ex = q[0]-p[0], ez = q[1]-p[1], den = ux*ez - uz*ex; if (Math.abs(den) < 1e-9) return;
      const t = ((p[0]-x)*ez - (p[1]-z)*ex)/den, u = ((p[0]-x)*uz - (p[1]-z)*ux)/den; if (t > .05 && u >= 0 && u <= 1 && t < best) best = t; });
    if (best < 60) P[i] = [x + ux*best, z + uz*best]; }

  function wDraw() {
    if (E.wLines) { E.scene.remove(E.wLines); E.disposeObj(E.wLines); } E.wLines = new THREE.Group();
    const line = (P, col) => { const L = new THREE.Line(new THREE.BufferGeometry().setFromPoints(E.drape(P, .5, false).map(([x, z]) => new THREE.Vector3(x, E.heightAt(x, z) + .35, z))), new THREE.LineBasicMaterial({color:col, depthTest:false})); L.renderOrder = 12; E.wLines.add(L); };
    E.walls.forEach(w => line(w.pts, 0xff8a3d)); if (E.wcur) line(E.cursorPt ? [...E.wcur.pts, E.cursorPt] : E.wcur.pts, 0xffffff);
    E.scene.add(E.wLines); }

  function wallMove(g) { if (!E.wcur) return; const r = E.wSnap(g.x, g.z); E.cursorPt = [r[0], r[1]]; E.wDraw(); }

  function wallClick(g) {
    E.selIdx = null; const [x, z, sn] = E.wSnap(g.x, g.z);
    if (!E.wcur) E.wcur = {pts:[[x, z]], snap:[sn]};
    else { const L = E.wcur.pts[E.wcur.pts.length - 1]; if (Math.hypot(x - L[0], z - L[1]) < .4) { E.finishWall(); return; }
      E.wcur.pts.push([x, z]); E.wcur.snap.push(sn); if (sn) { E.finishWall(); return; } }
    E.wDraw(); E.updUndo();
  }

  function finishWall() {
    if (!E.wcur || !E.sess) return; const P = E.wcur.pts;
    let before; if (P.length >= 2) { const n = P.length - 1;
      // v13.2: si un extremo queda cerca (≤ 8 m) del límite o de otra línea, se engancha solo
      const near = q => { let best = null, bd = 8; E.wallSegs(null).forEach(([a, b]) => { const dx = b[0]-a[0], dz = b[1]-a[1], l2 = dx*dx + dz*dz || 1, k = Math.max(0, Math.min(1, ((q[0]-a[0])*dx + (q[1]-a[1])*dz)/l2)), px = a[0] + dx*k, pz = a[1] + dz*k, d = Math.hypot(px - q[0], pz - q[1]); if (d < bd) { bd = d; best = [px, pz]; } }); return best; };
      [[0, 'snap0'], [n, 'snapN']].forEach(([i]) => { if (!E.wcur.snap[i]) { const b = near(P[i]); if (b) { P[i] = b; E.wcur.snap[i] = true; } } });
      const open = !E.wcur.snap[0] || !E.wcur.snap[n];   // una línea que no llega a los dos lados no parte la finca
      // un muro tiene que cerrar un bancal: si no llega a los dos lados, se sigue dibujando (Esc lo descarta)
      if (open) { E.showHint('Un muro tiene que ir de un borde a otro (el límite u otra línea) para formar un bancal. Sigue dibujando hasta tocar un borde, o pulsa Esc para descartarla.', 7000); E.wDraw(); return; }
      before = new Set(E.faces.map(f => f.id));
      E.walls.push({id:'w' + Date.now().toString(36), pts:P});
      if (typeof E.bancalHits === 'function') E.bancalHits(P);
      if (!load('finca3d.v13.aviso.muro', false)) { store('finca3d.v13.aviso.muro', true); E.showHint('¡Primer muro! Toca un bancal para cambiarle la altura, o toca un borde (muro) para ponerlo con muro o en talud.', 9000); } }
    E.wcur = null; E.cursorPt = null; E.rebuildHandles(); E.sess.changed(); E.commit();
    if (before) setTimeout(() => E.tipMuros(E.faces.filter(f => !before.has(f.id))), 700);
  }

  function clearHi() { if (E.hiObj) { E.scene.remove(E.hiObj); E.disposeObj(E.hiObj); E.hiObj = null; } if (E.hiRing) { E.hiRing = null; E.schedPaint(); } }

  function highlight(pts, closed, color=0xffffff) { E.clearHi();
    const P = E.drape(pts, .5, closed).map(([x, z]) => new THREE.Vector3(x, E.heightAt(x, z) + .4, z));
    E.hiObj = new THREE.Line(new THREE.BufferGeometry().setFromPoints(P), new THREE.LineDashedMaterial({color, dashSize:.8, gapSize:.5, depthTest:false}));
    E.hiObj.computeLineDistances(); E.hiObj.renderOrder = 15; E.scene.add(E.hiObj); }

  function showGap(r) {
    E.hideInfo(); E.highlight(r, true, 0xffd9c4);
    $('infoBody').innerHTML = `<h2>Trozo sin bancal</h2><p class="sub">Queda entre los bancales o el límite. ¿Qué hay?</p>
      <div class="stats">${E.stat(fmt(areaOf(r)) + ' m²', 'Superficie')}${E.stat(fmt(S.zmin + E.meanInside(r)) + ' m', 'Altitud media')}</div>
      <button class="btn pri" id="gapT" style="width:100%">Hacer un bancal</button>
      <button class="btn ghost" id="gapNo" style="width:100%;margin-top:8px">Es un margen o un talud: dejarlo así</button>`;
    $('info').style.display = 'block';
    $('gapT').onclick = () => { E.hideInfo(); const h = +E.meanInside(r).toFixed(2);
      const t = {id:'t' + Date.now().toString(36), name:E.nextName(), ring:r.map(q => [...q]), sloped:false, ha:h, hb:h, a:null, b:null, crop:''};
      E.terraces.push(t); t.bb = E.bbox(t.ring); E.drawMask(); E.buildTerrace(t); E.terraceSession(t, null); };
    $('gapNo').onclick = E.hideInfo;
  }

  // ---- mur: alçada amb − i +, o rampa
  function wallInfo(t, pt) {
    const R = t.ring, sgn = Math.sign(R.reduce((a, [x, z], i) => { const [x2, z2] = R[(i+1) % R.length]; return a + x*z2 - x2*z; }, 0)) || 1;
    let best = null;
    R.forEach(([x0, z0], i) => { const [x1, z1] = R[(i+1) % R.length], dx = x1-x0, dz = z1-z0, l2 = dx*dx + dz*dz || 1, k = Math.max(0, Math.min(1, ((pt.x-x0)*dx + (pt.z-z0)*dz)/l2));
      const mx = x0 + dx*k, mz = z0 + dz*k, d = Math.hypot(pt.x - mx, pt.z - mz); if (!best || d < best.d) { const l = Math.sqrt(l2); best = {d, i, m:[mx, mz], n:[sgn*dz/l, -sgn*dx/l], e:[[x0, z0], [x1, z1]]}; } });
    const [mx, mz] = best.m, ox = mx + best.n[0]*.4, oz = mz + best.n[1]*.4, nb = E.terraceAt(ox, oz, t.id);
    return {...best, hi:E.tH(t, mx, mz), go:nb ? E.tH(nb, ox, oz) : heightN(ox, oz), nb};
  }

  function showWall(t, pt) {
    E.hideInfo(); const w = E.wallInfo(t, pt); E.highlight(w.e, false, 0xff8a3d);
    const owner = w.hi >= w.go || !w.nb ? t : w.nb;   // la vora és del bancal de dalt
    w.tal = E.isTal(w.m[0], w.m[1]);
    const other = w.nb ? E.esc(w.nb.name) : 'el terreno';
    $('infoBody').innerHTML = `<h2>Muro de ${E.esc(t.name)}</h2><p class="sub">Separa ${E.esc(t.name)} de ${other}</p>
      <div class="lbl">Altura del muro en este punto (m)</div>
      <div class="step"><button class="btn" id="wDn" aria-label="Más bajo">−</button><input id="wH" type="number" step="0.1" inputmode="decimal" value="${Math.abs(w.hi - w.go).toFixed(1)}"><button class="btn" id="wUp" aria-label="Más alto">+</button></div>
      <p class="note">${w.hi >= w.go ? `Mueve ${E.esc(t.name)} arriba o abajo.` : `${E.esc(t.name)} queda por debajo: el muro aguanta la tierra de arriba.`}</p>
      <div class="lbl" style="margin-top:10px">Este borde</div>
      <div class="seg" role="group"><button class="btn sm" id="vMur" aria-pressed="${!w.tal}">Muro de piedra</button><button class="btn sm" id="vTal" aria-pressed="${!!w.tal}">Talud de tierra</button></div>
      <p class="note">Talud: en lugar de muro, una pendiente de tierra suave hasta el terreno de al lado.</p>
      <button class="btn ghost" id="wRamp" style="width:100%;margin-top:6px">Sin muro: hacer rampa hasta aquí</button>
      <button class="btn ghost" id="wEdit" style="width:100%;margin-top:8px">Ver ${E.esc(t.name)}</button>`;
    $('info').style.display = 'block';
    const sign = w.hi >= w.go ? 1 : -1;
    const apply = v => { const cur = Math.abs(w.hi - w.go), d = (v - cur)*sign; t.ha += d; t.hb += d; t.auto = false; E.saveTerraces(); E.refreshAll(); E.showWall(t, pt); };
    $('wUp').onclick = () => apply(Math.abs(w.hi - w.go) + .1);
    $('wDn').onclick = () => apply(Math.max(0, Math.abs(w.hi - w.go) - .1));
    $('wH').onchange = () => { const v = parseFloat($('wH').value); if (isFinite(v) && v >= 0) apply(v); };
    $('wRamp').onclick = () => {   // el bancal fa pendent fins a l'alçada del veí en aquest mur
      const [mx, mz] = w.m, nx = w.n[0], nz = w.n[1];
      const far = Math.max(...t.ring.map(([x, z]) => (mx - x)*nx + (mz - z)*nz));
      const A = [mx - nx*far, mz - nz*far], hA = E.tH(t, A[0], A[1]);
      Object.assign(t, {mode:'incl', auto:false, sloped:true, a:A, b:[mx - nx*.2, mz - nz*.2], ha:+hA.toFixed(2), hb:+w.go.toFixed(2)});
      E.saveTerraces(); E.refreshAll(); E.showTerrace(t); E.showHint('Ahora ' + t.name + ' hace rampa hasta el muro.', 5000); };
    $('wEdit').onclick = () => E.showTerrace(t);
    const side = () => {   // totes les vores seguides que toquen el mateix veí
      const R = t.ring, n = R.length, key = i => { const [x0, z0] = R[i], [x1, z1] = R[(i+1) % n], wi = E.wallInfo(t, {x:(x0+x1)/2, z:(z0+z1)/2}); return wi.nb ? wi.nb.id : '-'; };
      // només el tros recte: s'atura al primer cantó (gir de més de 40°) o on canvia de veí
      const dir = i => { const [x0, z0] = R[i], [x1, z1] = R[(i+1) % n]; return Math.atan2(z1 - z0, x1 - x0); };
      const turn = (i, j) => { let d = Math.abs(dir(i) - dir(j)) % (2*Math.PI); if (d > Math.PI) d = 2*Math.PI - d; return d; };
      const MAXT = 40*Math.PI/180, k0 = key(w.i), out = [w.i];
      for (let d = 1; d < n; d++) { const i = (w.i + d) % n, prev = (w.i + d - 1) % n; if (key(i) !== k0 || turn(i, prev) > MAXT) break; out.push(i); }
      for (let d = 1; d < n; d++) { const i = (w.i - d + n) % n, prev = (w.i - d + 1 + n) % n; if (out.includes(i) || key(i) !== k0 || turn(i, prev) > MAXT) break; out.push(i); }
      return out.map(i => [R[i].slice(), R[(i+1) % n].slice()]); };
    $('vTal').onclick = () => { if (w.tal) return; E.manualTal(owner); const S = side(); owner.tal = [...(owner.tal || []), ...S]; E.saveTerraces(); E.refreshAll(); E.showWall(t, pt); E.showHint('Borde en talud de tierra.', 3000); };
    $('vMur').onclick = () => { if (!w.tal) return; E.manualTal(t); E.manualTal(w.nb); const S = side(), near = ([a, b]) => S.some(([c]) => E.segD(c[0], c[1], a, b)[0] < .35);
      [t, w.nb].forEach(o => { if (!o) return; if (o.talAll) { o.talAll = false; o.tal = E.talSegs({...o, talAll:true}).filter(sg => !near(sg)); } else if (o.tal) o.tal = o.tal.filter(sg => !near(sg) && !S.some(([c, d]) => E.segD((sg[0][0]+sg[1][0])/2, (sg[0][1]+sg[1][1])/2, c, d)[0] < .35)); });
      E.saveTerraces(); E.refreshAll(); E.showWall(t, pt); };
  }

  // ---- quitar un bancal = quitar el muro que más comparte con él (se une al vecino), con deshacer
  function removeBancal(t) {
    const R = [...t.ring, t.ring[0]], shared = w => { let s = 0; for (let i = 0; i < w.pts.length - 1; i++) { const a = w.pts[i], b = w.pts[i+1], L = Math.hypot(b[0]-a[0], b[1]-a[1]), n = Math.max(1, Math.ceil(L)); for (let k = 0; k < n; k++) { const x = a[0] + (b[0]-a[0])*(k+.5)/n, z = a[1] + (b[1]-a[1])*(k+.5)/n; if (E.segD2(x, z, R) < .6) s += L/n; } } return s; };
    const w = E.walls.filter(o => !o.open).map(o => [o, shared(o)]).filter(a => a[1] > .5).sort((a, b) => b[1] - a[1])[0];
    if (!w) { E.showHint('Este bancal no tiene ningún muro que se pueda quitar.', 4000); return; }
    E.hideInfo(); const it = w[0]; E.walls = E.walls.filter(o => o !== it); E.reAll(); E.saveTerraces();
    E.showToast(`«${t.name}» quitado: se ha unido al bancal de al lado.`, () => { E.walls.push(it); E.reAll(); E.saveTerraces(); }); }
}
