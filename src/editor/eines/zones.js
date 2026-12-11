// @ts-nocheck — part de l'editor portat del prototip v13.5. E és l'estat compartit de l'editor;
// les peces comunes són a comu.js. L'ordre d'execució el marca el número de cada pas (línia original).
import {THREE, OrbitControls, TessellateModifier, polygonClipping, History, exportJSON, exportFileName, parseImport,
  $, PKIND, fmt, CLEAR, KEY, KEY_T, KEY_W, KEY_L, inPoly, areaOf, centroid, msg, tools, FS, onboarding, load, store,
  S, HALF, STEP, N, H, heightN} from '../comu.js';

export default function (E) {
  E.dropZone = dropZone; E.buildZone = buildZone; E.zPrev = zPrev; E.zClose = zClose; E.zoneSession = zoneSession; E.inside = inside; E.showZone = showZone; E.openCultivo = openCultivo; E.qdPrev = qdPrev; E.qdHandles = qdHandles; E.qdReset = qdReset; E.qdClose = qdClose; E.qdCancel = qdCancel; E.qdActive = qdActive; E.setCMode = setCMode; E.aZone = aZone; E.closeLight = closeLight; E.showFaceOutlines = showFaceOutlines;
  return [
    [535, () => {
  // ---- zones lliures (capa d'etiquetes: es poden solapar)
  E.KEY_Z = 'finca3d.v5.zonesl'; E.ZCOL = ['#e0703a', '#3a8fe0', '#8a5cd6', '#2fa36b', '#d6a21e', '#d64f8a'];
  E.zones = load(E.KEY_Z, []);
  if (!Array.isArray(E.zones)) E.zones = [];
  E.zones = E.zones.filter(z => z && Array.isArray(z.ring) && z.ring.length >= 3);
  E.saveZones = () => store(E.KEY_Z, E.zones.map(({_c, ...z}) => z));
  E.zObjs = new Map(); E.zLayer = new THREE.Group();
  E.scene.add(E.zLayer);
  E.HID = load('finca3d.v5.capes', {}) || {};
  E.zones.forEach(E.buildZone);
  E.applyHid = () => { if (E.V11) E.applyHidM(); E.zLayer.visible = !E.HID.z; E.pLayer.visible = !E.HID.p; E.bedLayer.visible = !E.HID.b; store('finca3d.v5.capes', E.HID); if (E.FG) E.schedPaint(); };
  E.applyHid();
    }],
    [1117, () => {
  // ---- zones: dibuixar (clic, clic... i clic al primer punt) i editar
  E.zLine = null;
  E.zPrevClear = () => { if (E.zLine) { E.scene.remove(E.zLine); E.disposeObj(E.zLine); E.zLine = null; } };
  E.swatches = (cur, on) => { $('zCols').innerHTML = E.ZCOL.map(c => `<button class="sw" style="background:${c}" aria-label="Color" aria-pressed="${c === cur}" data-c="${c}"></button>`).join('');
    $('zCols').querySelectorAll('.sw').forEach(b => b.onclick = () => on(b.dataset.c)); };
  E.zNext = () => { let k = E.zones.length + 1; while (E.zones.some(z => z.name === 'Zona ' + k)) k++; return 'Zona ' + k; };
  $('addZ').onclick = () => E.zoneSession({id:'z' + Date.now().toString(36), name:E.zNext(), color:E.ZCOL[E.zones.length % E.ZCOL.length], ring:[]}, true);
  $('zName').oninput = () => { if (E.sess && E.sess.z) E.sess.z.name = $('zName').value; };
  $('zCancel').onclick = () => E.sess && E.sess.cancel();
  $('zSave').onclick = () => E.sess && E.sess.save && E.sess.save();
    }],
    [1564, () => {
  // ---- zona de cultivo
  E.TIPOS = {herbaceos:['cH', 'Herbáceos (huerto): hortalizas y cultivos de ciclo corto.', '#f2b233'], lenosos:['cL', 'Leñosos: frutales, olivos, almendros y viña.', '#e0623a'], ganaderia:['cG', 'Ganadería (próximamente): corral, gallinero, colmenas. Ya puedes marcar dónde están.', '#b07cd8']};
  E.cTipo = 'herbaceos';
  Object.values(E.TIPOS).forEach(([id,, col]) => { $(id).style.borderBottom = '4px solid ' + col; });   // el color de cada tipo se ve en su botón
  E.setTipo = t => { E.cTipo = t; Object.entries(E.TIPOS).forEach(([k, [id]]) => E.setPressed(id, k === t)); $('cNote').textContent = E.TIPOS[t][1]; if ($('cArb')) $('cArb').textContent = t === 'herbaceos' ? 'Planta individual' : 'Árbol individual'; };
  Object.entries(E.TIPOS).forEach(([k, [id]]) => $(id).onclick = () => E.setTipo(k));
  E.tipoNom = z => z.kind === 'agua' ? 'Agua' : ({herbaceos:'Herbáceos', lenosos:'Leñosos', ganaderia:'Ganadería'})[z.tipo] || 'Zona';
  E.zName = base => { let k = 1; while (E.zones.some(z => z.name === base + (k > 1 ? ' ' + k : ''))) k++; return base + (k > 1 ? ' ' + k : ''); };
  E.newCultivo = extra => ({id:'z' + Date.now().toString(36), kind:'cultivo', tipo:E.cTipo, cub:$('cCub').checked, color:E.TIPOS[E.cTipo][2], name:E.zName(E.cTipo === 'herbaceos' ? 'Huerto' : E.cTipo === 'lenosos' ? 'Leñosos' : 'Ganadería'), ring:[], ...extra});
  E.finishZone = z => { E.zones.push(z); E.buildZone(z); E.saveZones(); E.renderLegend(); E.showHint(`«${z.name}» hecha · ${fmt(areaOf(z.ring), 0)} m². Puedes seguir con otra.`, 4000); };
  $('cDraw').onclick = () => E.setCMode('draw');
  $('cFinca').onclick = () => E.finishZone(E.newCultivo({allFinca:true, ring:E.fincaRing.map(q => [...q])}));
  $('cBancal').onclick = () => { if (E.faces.length <= 1) { E.showHint('Todavía no hay bancales separados por muros: la zona ocupa toda la finca.', 5000); $('cFinca').click(); return; } E.setCMode('bancal'); };
    }],
    [1808, () => {
  // ===================== v12 · más rápido, como un esbozo =====================
  // zonas antiguas con colores que no se veían sobre la foto
  { const OLDC = {'#7a9a3a':'#f2b233', '#4f7a3a':'#e0623a', '#a0703a':'#b07cd8'}; let ch = false;
    E.zones.forEach(z => { if (OLDC[z.color]) { z.color = OLDC[z.color]; ch = true; E.buildZone(z); } }); if (ch) E.saveZones(); }
    }],
    [2002, () => {
  // ---- dibujar zonas como en el Paint: eliges la herramienta y vas haciendo, sin «Hecho»
  E.KEEPTRAY = false;
  E.QD = {make:null, color:() => '#f2b233', pts:[], line:null, cur:null}; E.cMode = 'draw';
  // cerrar con la × de cada panel
  // × también en los paneles de dibujo (equivale a «Cancelar»)
  [['lpanel', 'lCancel'], ['tpanel', 'tCancel'], ['wpanel', 'wCancel'], ['mpanel', 'mCancel'], ['zpanel', 'zCancel'], ['ppanel', 'pCancel']].forEach(([id, c]) => { const x = document.createElement('button'); x.className = 'pX'; x.setAttribute('aria-label', 'Cerrar sin guardar'); x.title = 'Cerrar sin guardar'; x.textContent = '×'; x.onclick = () => $(c).click(); $(id).prepend(x); });
  ['cpanel', 'apanel', 'kpanel', 'mkpanel'].forEach(id => { const x = document.createElement('button'); x.className = 'pX'; x.setAttribute('aria-label', 'Cerrar'); x.textContent = '×'; x.onclick = () => tools.exit('x'); $(id).prepend(x); });
  // l'única porta de sortida de qualsevol eina (×, canvi d'eina, Guardar…): src/core/tools.ts
  tools.setCloser(() => { if (!E.sess) return; if (E.sess.light) E.closeLight(); else if (E.sess.cancel) E.sess.cancel(); });
  document.head.insertAdjacentHTML('beforeend', '<style>.pX{position:absolute;top:8px;right:10px;width:32px;height:32px;border-radius:50%;border:0;background:rgba(0,0,0,.06);font-size:20px;line-height:1;cursor:pointer;color:inherit}.pX:hover{background:rgba(0,0,0,.12)}#cpanel h2,#apanel h2,#kpanel h2,#mkpanel h2{padding-right:34px}#cpanel,#apanel,#kpanel,#mkpanel{position:relative}</style>');
  E.canvas.addEventListener('pointerup', e => {
    if (e._v11 || !E.sess || !E.sess.light || E.hDrag) return;
    if (!E.down || Math.hypot(e.clientX - E.down.x, e.clientY - E.down.y) > 5 || e.button !== 0 || E.anim) return;
    const g = E.groundHit(e), out = !g || !inPoly(g.x, g.z, E.fincaRing);
    if (E.qdActive()) { e._v11 = true;
      if (out && !E.QD.pts.length) { E.closeLight(); return; }
      if (!g) return; if (E.QD.pts.length >= 3) { const [sx, sy] = E.screenOf(E.QD.pts[0][0], E.heightAt(...E.QD.pts[0]), E.QD.pts[0][1]); if (Math.hypot(sx - e.clientX, sy - e.clientY) < 16) { E.qdClose(); return; } }
      const sn = E.wSnap(g.x, g.z); E.QD.pts.push([sn[0], sn[1]]); E.qdHandles(); E.qdPrev(); return; }
    // clic fuera de la finca (sin nada a medias) = cerrar la herramienta
    if (out && !(E.mode === 'mline' && E.kLine && E.kLine.length)) { e._v11 = true; E.closeLight(); }
  }, true);
  E.canvas.addEventListener('dblclick', () => { if (E.qdActive() && E.QD.pts.length) { if (E.QD.pts.length > 3) { E.QD.pts.pop(); } E.qdClose(); } });
  E.canvas.addEventListener('pointermove', e => { if (!E.qdActive() || !E.QD.pts.length || e.buttons) return; const g = E.groundHit(e); if (g) { E.QD.cur = [g.x, g.z]; E.qdPrev(); } });
  addEventListener('keydown', e => { if (!E.qdActive() || /INPUT|TEXTAREA/.test(document.activeElement.tagName)) return;
    if (e.key === 'Enter') E.qdClose(); else if ((e.key === 'Backspace' || e.key === 'Delete') && E.QD.pts.length) { e.stopImmediatePropagation(); e.preventDefault(); E.QD.pts.pop(); E.qdHandles(); E.qdPrev(); } }, true);
  // vista previa del río con su ancho real mientras se dibuja
  $('kW').oninput = () => { $('kWv').textContent = $('kW').value; if (E.kLine) E.previewLine(E.kLine); };
    }],
    [2145, () => {
  // ---- «Todo un bancal»: se resaltan todos para elegir
  E.fOut = null;
  E.pfT = 0; E.pfLast = null;
  E.canvas.addEventListener('pointermove', e => { if (E.mode !== 'pickface' || e.buttons) return; const t = performance.now(); if (t - E.pfT < 80) return; E.pfT = t;
    const g = E.groundHit(e), f = g && E.faces.find(o => inPoly(g.x, g.z, o.ring)); if (f === E.pfLast) return; E.pfLast = f; if (f) E.highlightFace(f.ring, E.heightAt); else E.clearHi(); });
    }],
  ];

  function dropZone(z) { const o = E.zObjs.get(z.id); if (o) { E.zLayer.remove(o); E.disposeObj(o); E.zObjs.delete(z.id); } E.delLabel('z' + z.id); if (typeof E.schedPaint === 'function') E.schedPaint(); }

  function buildZone(z) {
    E.dropZone(z); if (z.of) { const f = E.faces.find(o => o.id === z.of); if (f) z.ring = f.ring.map(q => [...q]); }   // zona lligada a un bancal: el segueix
    if (z.ring.length < 3) return;
    if (E.FG) { z._c = E.interiorPt(z.ring); E.setLabel('z' + z.id, z.name, () => [z._c[0], E.heightAt(z._c[0], z._c[1]) + 2.5, z._c[1]], 'z'); E.schedPaint(); return; }
    const grp = new THREE.Group(), col = new THREE.Color(z.color);
    let pieces = [];   // retallada per bancal perquè les vores quedin netes als murs
    try { E.faces.forEach(fc => E.PCv.intersection([z.ring], [fc.ring]).forEach(pl => { const r = E.opn(pl[0]); if (r.length >= 3 && areaOf(r) > .5) pieces.push([r, fc.mode === 'natural' ? heightN : (x, q) => E.tH(fc, x, q)]); })); } catch (e) { pieces = []; }
    if (!pieces.length) pieces = [[z.ring, E.heightAt]];
    pieces.forEach(([r, hf]) => { const f = E.faceFill(r, col, hf); f.material.opacity = .4; f.position.y = .05; grp.add(f); });
    const L = new THREE.Line(new THREE.BufferGeometry().setFromPoints(E.drape(z.ring, .5, true).map(([x, q]) => new THREE.Vector3(x, E.heightAt(x, q) + .3, q))), new THREE.LineBasicMaterial({color:col, depthTest:false})); L.renderOrder = 11; grp.add(L);
    E.zObjs.set(z.id, grp); E.zLayer.add(grp); z._c = E.interiorPt(z.ring);
    E.setLabel('z' + z.id, z.name, () => [z._c[0], E.heightAt(z._c[0], z._c[1]) + 2.5, z._c[1]], 'z'); }

  function zPrev() { E.zPrevClear(); const s = E.sess; if (!s || !s.z) return; const z = s.z;
    $('zsA').textContent = z.ring.length >= 3 ? fmt(areaOf(z.ring), 0) + ' m²' : '–'; $('zsN').textContent = String(z.ring.length);
    if (!s.drawing) return; const P = E.cursorPt ? [...z.ring, E.cursorPt] : z.ring; if (P.length < 2) return;
    E.zLine = new THREE.Line(new THREE.BufferGeometry().setFromPoints(E.drape(P, .5, P.length > 2).map(([x, q]) => new THREE.Vector3(x, E.heightAt(x, q) + .35, q))), new THREE.LineBasicMaterial({color:z.color, depthTest:false})); E.zLine.renderOrder = 12; E.scene.add(E.zLine); }

  function zClose() { const s = E.sess; if (!s || !s.z) return false; const z = s.z;
    if (z.ring.length < 3) { E.showHint('Hacen falta al menos 3 puntos.', 3000); return false; }
    s.drawing = false; E.mode = 'zedit'; s.minPts = 3; E.cursorPt = null; $('zSub').textContent = 'Arrastra los puntos para ajustarla. Los + añaden un punto.';
    if (!E.zones.includes(z)) E.zones.push(z); E.buildZone(z); E.rebuildHandles(); E.zPrev(); E.commit(); return true; }

  function zoneSession(z, isNew) {
    if (!isNew) z.of = null;   // si en canvies la forma, ja no segueix el bancal
    const backup = JSON.stringify({...z, _c:undefined});
    $('zTitle').textContent = isNew ? 'Nueva zona' : 'Editar zona'; $('zName').value = z.name;
    $('zSub').textContent = isNew ? 'Clic para poner puntos. Clic en el primer punto (o doble clic) para cerrarla. Se pueden solapar.' : 'Arrastra los puntos para ajustarla, ✥ para moverla entera. Los + añaden un punto.';
    const pick = c => { z.color = c; E.swatches(c, pick); if (!E.sess.drawing) E.buildZone(z); E.zPrev(); }; E.swatches(z.color, pick);
    const s = { z, drawing:isNew, hint:isNew ? 'Clic para poner puntos · Clic en el primer punto o doble clic para cerrar la zona' : 'Arrastra los puntos · + añade un punto',
      ring:() => z.ring, minPts:isNew ? 1 : 3, snap:() => JSON.stringify(z.ring), restore:x => { z.ring = JSON.parse(x); },
      changed:() => { E.zPrev(); if (!s.drawing) E.buildZone(z); },
      handles:() => { if (s.drawing) z.ring.forEach((_, i) => E.addHandle(i ? 'v' : 'first', () => z.ring[i], (x, q) => { const sn = E.wSnap(x, q); z.ring[i] = [sn[0], sn[1]]; }, {idx:i, click:i ? null : () => E.zClose()})); else { E.ringHandles(() => z.ring, true, 'v', '');
        if (!z.allFinca) { let cen = E.interiorPt(z.ring); E.addHandle('mv', () => cen, (x, q) => { const dx = x - cen[0], dz = q - cen[1]; z.ring = z.ring.map(p => [p[0] + dx, p[1] + dz]); cen = [x, q]; }); }   // ✥ para mover la zona entera
        E.moveHandles(z.kind === 'agua' ? 'a' : 'c', z); } },
      cancel:() => { E.zPrevClear(); if (isNew) { E.zones = E.zones.filter(o => o !== z); E.dropZone(z); } else { Object.assign(z, JSON.parse(backup)); E.buildZone(z); } E.endSession(); },
      save:() => { if (s.drawing && !E.zClose()) return; z.name = ($('zName').value || '').trim() || z.name; E.zPrevClear(); E.saveZones(); E.saveMarks(); E.buildZone(z); E.endSession(null, () => { if (z.kind === 'cultivo' && isNew) E.openCultivo(true); else E.showZone(z); }); } };
    E.startSession(isNew ? 'zdraw' : 'zedit', 'zpanel', E.ringPose(isNew ? E.fincaRing : z.ring, isNew ? 1.1 : 1.5), s); E.zPrev();
  }

  function inside(z) {   // cada element sap sol a quines zones és
    const r = z.ring, has = (x, q) => inPoly(x, q, r);
    return [...E.faces.filter(t => has(t.anchor[0], t.anchor[1])).map(t => t.name), ...E.beds.filter(b => has(b.x, b.z)).map(b => b.name), ...E.paths.filter(q => q.pts.some(([x, y]) => has(x, y))).map(q => q.name)]; }

  function showZone(z) {
    E.hideInfo(); E.highlight(z.ring, true, 0xffffff); const list = E.inside(z);
    $('infoBody').innerHTML = `${E.nameIn(z.name)}<p class="sub">${z.kind === 'agua' ? 'Agua' : z.tipo ? ({herbaceos:'Herbáceos (huerto)', lenosos:'Leñosos', ganaderia:'Ganadería · próximamente'})[z.tipo] + (z.cub ? ' · cubierta' : '') : 'Zona'} · ${fmt(areaOf(z.ring), 0)} m²${z.allFinca ? ' · toda la finca' : z.of ? ' · todo el bancal' : ''}</p>${z.kind === 'cultivo' ? '<p class="note">Los cultivos, el riego y el calendario de esta zona se configurarán más adelante.</p>' : ''}
      <div class="lbl">Color</div><div class="swatches" id="zcCols">${E.ZCOL.map(c => `<button class="sw" style="background:${c}" aria-label="Color" aria-pressed="${c === z.color}" data-c="${c}"></button>`).join('')}</div>
      <div class="lbl" style="margin-top:8px">Dentro hay</div><p class="note" style="margin-top:2px">${list.length ? list.map(E.esc).join(' · ') : 'Nada todavía.'}</p>${E.actions}`;
    $('info').style.display = 'block';
    E.onName(v => { z.name = v; E.saveZones(); E.buildZone(z); });
    $('zcCols').querySelectorAll('.sw').forEach(b => b.onclick = () => { z.color = b.dataset.c; E.saveZones(); E.buildZone(z); E.renderLegend(); E.showZone(z); });
    E.delBtn(() => { E.zones = E.zones.filter(o => o !== z); E.dropZone(z); E.saveZones(); E.hideInfo(); E.renderLegend(); });
    $('edit').onclick = () => E.zoneSession(z, false);
  }

  function openCultivo(keep) {
    if (!keep) { E.setTipo('herbaceos'); $('cCub').checked = false; }
    E.QD.make = r => E.newCultivo({ring:r}); E.QD.color = () => E.TIPOS[E.cTipo][2]; E.QD.pts = [];
    E.startSession('cpick', 'cpanel', null, {light:true, hint:'Clic para poner puntos · Clic en el primer punto o doble clic para cerrar la zona', snap:() => '', restore:() => {}, cancel:E.qdCancel, save:() => E.endSession()});
    E.setCMode('draw');
  }

  function qdPrev() { if (E.QD.line) { E.scene.remove(E.QD.line); E.disposeObj(E.QD.line); E.QD.line = null; } const P = E.QD.cur && E.QD.pts.length ? [...E.QD.pts, E.QD.cur] : E.QD.pts; if (P.length < 2) return;
    E.QD.line = new THREE.Line(new THREE.BufferGeometry().setFromPoints(E.drape(P, .5, P.length > 2).map(([x, q]) => new THREE.Vector3(x, E.heightAt(x, q) + .35, q))), new THREE.LineBasicMaterial({color:E.QD.color(), depthTest:false})); E.QD.line.renderOrder = 12; E.scene.add(E.QD.line); }

  function qdHandles() { E.clearHandles(); E.QD.pts.forEach((_, i) => E.addHandle(i ? 'v' : 'first', () => E.QD.pts[i], (x, z) => { E.QD.pts[i] = [x, z]; E.qdPrev(); }, {click:i ? null : E.qdClose})); if (!E.QD.pts.length) E.moveHandles(); tools.setPhase(E.QD.pts.length ? 'drawing' : 'editing'); }

  function qdReset() { E.QD.pts = []; E.QD.cur = null; E.qdPrev(); E.clearHandles(); E.moveHandles(); tools.setPhase('editing'); }

  function qdClose() { if (!E.QD.make) return; if (E.QD.pts.length < 3) { E.showHint('Hacen falta al menos 3 puntos para cerrar la zona.', 3000); return; } const z = E.QD.make(E.QD.pts.map(q => [...q])); E.QD.pts = []; E.finishZone(z); E.qdReset(); }

  function qdCancel() { if (E.QD.pts.length) { E.qdReset(); E.showHint('Zona descartada.', 2000); return; } E.closeLight(); }

  function qdActive() { return E.sess && E.QD.make && ((E.mode === 'cpick' && E.cMode === 'draw') || E.mode === 'apick'); }

  function setCMode(m) { E.cMode = m; E.setPressed('cDraw', m === 'draw'); E.setPressed('cBancal', m === 'bancal'); E.qdReset();
    if (m === 'bancal') { E.mode = 'pickface'; E.showFaceOutlines(true); E.flyTo(E.dronePose(), 1); } else { if (E.mode === 'pickface') E.mode = 'cpick'; E.showFaceOutlines(false); E.showHint('Clic para poner puntos · Clic en el primer punto o doble clic para cerrar', 6000); } }

  function aZone(sub) { ['aPis', 'aBal'].forEach(i => E.setPressed(i, (i === 'aPis') === (sub === 'piscina'))); E.qdReset();
    E.QD.color = () => sub === 'piscina' ? '#3cc8dc' : '#3d86c6'; E.QD.make = r => ({id:'z' + Date.now().toString(36), kind:'agua', sub:sub === 'piscina' ? 'piscina' : undefined, color:E.QD.color(), name:E.zName(sub === 'piscina' ? 'Piscina' : 'Balsa'), ring:r});
    $('aNote').textContent = `Dibuja la ${sub}: clic para poner puntos y clic en el primero (o doble clic) para cerrarla. Puedes hacer varias.`; }

  function closeLight() { if (!E.sess) return; if (E.mode === 'pdraw') { E.pFinish(); if (E.sess.ext) E.pFinish(); } E.qdReset(); E.showFaceOutlines(false); if (E.mode === 'pickface') E.mode = 'cpick';
    if (E.mode === 'mline' && E.kLine && E.kLine.length > 1) E.addMark(E.kLine, E.kType === 'Río' ? {w:+$('kW').value} : null);
    if (E.mode === 'kedit') return E.sess.save(); E.previewLine(null); E.endSession(); }

  function showFaceOutlines(on) {
    if (E.fOut) { E.scene.remove(E.fOut); E.disposeObj(E.fOut); E.fOut = null; } if (!on) { E.clearHi(); return; }
    E.fOut = new THREE.Group();
    E.faces.forEach(f => { const L = new THREE.Line(new THREE.BufferGeometry().setFromPoints(E.drape(f.ring, .5, true).map(([x, z]) => new THREE.Vector3(x, E.heightAt(x, z) + .45, z))), new THREE.LineDashedMaterial({color:0xffb347, dashSize:1, gapSize:.5, depthTest:false}));
      L.computeLineDistances(); L.renderOrder = 14; E.fOut.add(L); });
    E.scene.add(E.fOut); E.showHint('Toca el bancal que ocupa la zona', 8000); }
}
