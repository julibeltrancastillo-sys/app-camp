// @ts-nocheck — part de l'editor portat del prototip v13.5. E és l'estat compartit de l'editor;
// les peces comunes són a comu.js. L'ordre d'execució el marca el número de cada pas (línia original).
import {THREE, OrbitControls, TessellateModifier, polygonClipping, History, exportJSON, exportFileName, parseImport,
  $, PKIND, fmt, CLEAR, KEY, KEY_T, KEY_W, KEY_L, inPoly, areaOf, centroid, msg, tools, FS, onboarding, load, store,
  S, HALF, STEP, N, H, heightN} from '../comu.js';

export default function (E) {
  E.dropMark = dropMark; E.buildMark = buildMark; E.suggestK = suggestK; E.pickK = pickK; E.openMark = openMark; E.addMark = addMark; E.previewLine = previewLine; E.editMark = editMark; E.rotMark = rotMark; E.ribbon = ribbon;
  return [
    [1464, () => {
  // ===================== v11 · Construye tu primera finca =====================
  // dock (Terreno / Zonas / Borrar + Capas, Vista, Ajustes, Ayuda), guía de 8 pasos, zonas de cultivo, árboles, lugares, agua y borrar
  E.KEY_M = 'finca3d.v11.marcas'; E.KEY_G = 'finca3d.v11.guia';
  E.CATL = {arbol:'A', lugar:'L', agua:'W'};
  E.marks = load(E.KEY_M, []);
  if (!Array.isArray(E.marks)) E.marks = [];
  E.marks = E.marks.filter(m => m && Array.isArray(m.pts) && m.pts.length && E.CATL[m.cat]);
  E.saveMarks = () => store(E.KEY_M, E.marks);
  E.G = Object.assign({skip:[], ok:[], off:false}, load(E.KEY_G, {}) || {});
  E.saveG = () => store(E.KEY_G, E.G);
  E.mLayer = new THREE.Group();
  E.scene.add(E.mLayer);
  E.mObjs = new Map();
  E.mG = {};
  Object.values(E.CATL).forEach(l => { E.mG[l] = new THREE.Group(); E.mLayer.add(E.mG[l]); });
  E.CAT = {arbol:{col:'#3f6b2a', nom:'Árbol'}, lugar:{col:'#5d7488', nom:'Lugar'}, agua:{col:'#3d86c6', nom:'Agua'}};
  E.LUGARES = ['Casa', 'Caseta de herramientas', 'Almacén', 'Garaje', 'Corral', 'Aparcamiento', 'Bomba de agua', 'Compost', 'Grifo', 'Pozo', 'Cuadro eléctrico', 'Leñera', 'Barbacoa', 'Mesa', 'Banco', 'Portón de entrada', 'Placas solares', 'Contenedor', 'Colmenas (próximamente)', 'Gallinero (próximamente)'];
  E.ARBOLES = ['Olivo', 'Almendro', 'Higuera', 'Nogal', 'Cerezo', 'Melocotonero', 'Albaricoquero', 'Ciruelo', 'Manzano', 'Peral', 'Membrillero', 'Granado', 'Caqui', 'Algarrobo', 'Avellano', 'Limonero', 'Naranjo', 'Kiwi', 'Vid (parra)', 'Pino', 'Encina', 'Chopo'];
  E.PLANTAS = ['Tomatera', 'Pimiento', 'Berenjena', 'Calabacín', 'Calabaza', 'Pepino', 'Lechuga', 'Col', 'Brócoli', 'Coliflor', 'Judía', 'Guisante', 'Habas', 'Cebolla', 'Puerro', 'Ajo', 'Zanahoria', 'Patata', 'Fresa', 'Maíz', 'Girasol', 'Albahaca', 'Romero', 'Lavanda', 'Alcachofa'];
  E.kPlant = false; E.kList = () => E.kCat === 'arbol' ? (E.kPlant ? E.PLANTAS : E.ARBOLES) : E.LUGARES;
  E.mkMat = c => new THREE.MeshStandardMaterial({color:c, roughness:.85});
  E.trunkM = E.mkMat(0x6d5236); E.leafM = E.mkMat(0x4d7a33); E.pinM = E.mkMat(0xfffaf0); E.waterM = new THREE.MeshStandardMaterial({color:0x3d86c6, roughness:.3, metalness:.1});
  E.marks.forEach(m => { if (m.shape !== 'rect') E.buildMark(m); });   // los edificios se dibujan más tarde (paso 1956), cuando ya existen sus estilos
  E.applyHidM = () => { Object.entries(E.mG).forEach(([l, g]) => g.visible = !E.HID[l]); };
  E.applyHidM();
    }],
    [1583, () => {
  // ---- árboles, lugares y agua (puntos y líneas)
  E.kCat = 'lugar'; E.kType = ''; E.kLine = null;
  E.norm = s => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
  $('kQ').oninput = () => { E.kType = ''; E.suggestK(); };
  $('kQ').onfocus = E.suggestK;
  $('kQ').onblur = () => setTimeout(() => { $('kSug').hidden = true; }, 150);
  $('kQ').onkeydown = e => { if (e.key === 'Enter') { const f = $('kSug').querySelector('li'); E.pickK(f ? f.dataset.v : $('kQ').value.trim()); } };
  E.lineObj = null;
  E.rPrev = null;
  $('aAce').onclick = () => { E.sess = null; E.openMark('agua', 'Acequia', true); };
  $('aDep').onclick = () => { E.sess = null; E.openMark('agua', 'Depósito'); };
  $('aRio').onclick = () => { E.sess = null; E.openMark('agua', 'Río', true); };
  $('aPis').onclick = () => E.aZone('piscina');
  $('aOtr').onclick = () => { E.sess = null; E.openMark('agua', ''); $('kQ').parentElement.style.display = ''; $('kQ').placeholder = 'Fuente, aljibe, abrevadero…'; };
  $('aBal').onclick = () => E.aZone('balsa');
  // Agua: el botón elegido queda marcado (como en Zona de cultivo)
  E.AGUA_BTNS = ['aAce', 'aDep', 'aRio', 'aPis', 'aBal', 'aOtr'];
  E.AGUA_BTNS.forEach(id => $(id).addEventListener('click', () => E.AGUA_BTNS.forEach(i => E.setPressed(i, i === id))));
  E.openAgua = () => { E.QD.make = null; E.QD.pts = []; E.startSession('apick', 'apanel', null, {light:true, hint:'Elige qué quieres marcar', snap:() => '', restore:() => {}, cancel:E.qdCancel, save:() => E.endSession()}); $('aNote').textContent = ''; E.AGUA_BTNS.forEach(i => E.setPressed(i, false)); };
    }],
    [1956, () => {
  // marcas ya existentes que ahora se dibujan distinto
  E.marks.forEach(m => { if (m.shape === 'rect' || m.type === 'Río' || m.cat === 'arbol') E.buildMark(m); });
    }],
  ];

  function dropMark(m) { const o = E.mObjs.get(m.id); if (o) { o.parent && o.parent.remove(o); E.disposeObj(o); E.mObjs.delete(m.id); } E.delLabel(E.CATL[m.cat] + m.id); }

  function buildMark(m) {
    E.dropMark(m); const g = new THREE.Group(), [x, z] = m.pts[0], y = E.heightAt(x, z);
    if (m.shape === 'rect') { g.add(E.buildHouse(m)); E.setLabel(E.CATL[m.cat] + m.id, m.name, () => { const c = centroid(m.pts); return [c[0], E.heightAt(c[0], c[1]) + 4.2, c[1]]; }, 'z'); }   // la etiqueta sigue al edificio
    else if (m.type === 'Río' && m.pts.length > 1) { g.add(E.ribbon(m.pts, m.w || 3.2)); E.setLabel(E.CATL[m.cat] + m.id, m.name, () => { const c = m.pts[Math.floor(m.pts.length/2)]; return [c[0], E.heightAt(c[0], c[1]) + 1.6, c[1]]; }, 'z'); }
    else if (m.pts.length > 1) {   // línea (acequia)
      const P = E.drape(m.pts, .5, false).map(([a, b]) => new THREE.Vector3(a, E.heightAt(a, b) + .15, b));
      if (P.length > 1) { const tube = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(P), Math.max(8, P.length*2), .28, 6), E.waterM); g.add(tube); }
      E.setLabel(E.CATL[m.cat] + m.id, m.name, () => { const c = m.pts[Math.floor(m.pts.length/2)]; return [c[0], E.heightAt(c[0], c[1]) + 1.6, c[1]]; }, 'z');
    } else if (m.cat === 'arbol' && m.planta) {   // planta individual (herbáceos): mata baja con hojas
      [[0, 0, .5], [.28, .1, .38], [-.25, -.12, .4], [.05, -.3, .34]].forEach(([dx, dz, r]) => { const l = new THREE.Mesh(new THREE.IcosahedronGeometry(r, 0), E.mkMat(0x6fae3e)); l.position.set(x + dx, y + r*.8, z + dz); l.scale.set(1, .8, 1); l.castShadow = true; g.add(l); });
      E.setLabel(E.CATL[m.cat] + m.id, m.name, () => [m.pts[0][0], E.heightAt(m.pts[0][0], m.pts[0][1]) + 1.8, m.pts[0][1]], 'z');
      const circ = [...Array(32)].map((_, i) => [x + .9*Math.cos(i/32*6.2832), z + .9*Math.sin(i/32*6.2832)]); circ.push(circ[0]);
      const cl = new THREE.Line(new THREE.BufferGeometry().setFromPoints(circ.map(([a, b]) => new THREE.Vector3(a, E.heightAt(a, b) + .2, b))), new THREE.LineDashedMaterial({color:0x7cd23a, dashSize:.35, gapSize:.25}));
      cl.computeLineDistances(); g.add(cl);
    } else if (m.cat === 'arbol') {
      const t = new THREE.Mesh(new THREE.CylinderGeometry(.25, .35, 2.2, 6), E.trunkM); t.position.set(x, y + 1.1, z); t.castShadow = true; g.add(t);
      const c = new THREE.Mesh(new THREE.IcosahedronGeometry(2.1, 0), E.leafM); c.position.set(x, y + 3.2, z); c.scale.set(1, .85, 1); c.castShadow = true; g.add(c);
      E.setLabel(E.CATL[m.cat] + m.id, m.name, () => [m.pts[0][0], E.heightAt(m.pts[0][0], m.pts[0][1]) + 5.6, m.pts[0][1]], 'z');
      const circ = [...Array(40)].map((_, i) => [x + 2.6*Math.cos(i/40*6.2832), z + 2.6*Math.sin(i/40*6.2832)]); circ.push(circ[0]);
      const cl = new THREE.Line(new THREE.BufferGeometry().setFromPoints(circ.map(([a, b]) => new THREE.Vector3(a, E.heightAt(a, b) + .25, b))), new THREE.LineDashedMaterial({color:0x7cd23a, dashSize:.7, gapSize:.45}));
      cl.computeLineDistances(); g.add(cl);
    } else if (m.type === 'Depósito') {
      const d = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.1, 1.8, 16), E.waterM); d.position.set(x, y + .9, z); d.castShadow = true; g.add(d);
      E.setLabel(E.CATL[m.cat] + m.id, m.name, () => [m.pts[0][0], E.heightAt(m.pts[0][0], m.pts[0][1]) + 2.8, m.pts[0][1]], 'z');
    } else {
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(.06, .06, 1.8, 6), E.pinM); pole.position.set(x, y + .9, z); g.add(pole);
      const head = new THREE.Mesh(new THREE.SphereGeometry(.42, 14, 10), E.mkMat(new THREE.Color(E.CAT[m.cat].col))); head.position.set(x, y + 2, z); head.castShadow = true; g.add(head);
      E.setLabel(E.CATL[m.cat] + m.id, m.name, () => [m.pts[0][0], E.heightAt(m.pts[0][0], m.pts[0][1]) + 3, m.pts[0][1]], 'z');
    }
    g.userData.mark = m.id; g.traverse(o => o.userData.mark = m.id); E.mObjs.set(m.id, g); E.mG[E.CATL[m.cat]].add(g);
  }

  function suggestK() {
    const v = $('kQ').value.trim(), n = E.norm(v), list = E.kList();
    const opts = n ? list.filter(o => E.norm(o).includes(n)).slice(0, 6) : [];
    if (v && !list.some(o => E.norm(o) === n)) opts.push('＋ ' + v);
    $('kSug').innerHTML = opts.map((o, i) => `<li role="option" data-v="${E.esc(o.replace(/^＋ /, ''))}"${i ? '' : ' aria-selected="true"'}>${E.esc(o)}</li>`).join('');
    $('kSug').hidden = !opts.length || document.activeElement !== $('kQ'); $('kQ').setAttribute('aria-expanded', String(!$('kSug').hidden));
    $('kSug').querySelectorAll('li').forEach(li => li.onpointerdown = ev => { ev.preventDefault(); E.pickK(li.dataset.v); });
  }

  function pickK(v) { E.kType = v.replace(/ \(próximamente\)$/, ''); $('kQ').value = E.kType; $('kSug').hidden = true;
    $('kNote').textContent = E.isBuild(E.kType) ? 'Toca en el mapa dónde está. Luego lo puedes mover, girar o cambiar de tamaño.' : E.kLine ? `Clic en el mapa para ir poniendo puntos de la ${E.kType.toLowerCase()} · Doble clic para terminar y empezar otra.` : `Ahora toca en el mapa dónde está. Puedes poner varios seguidos.`; }

  function openMark(cat, type, line) {
    E.kCat = cat; E.kType = type || ''; E.kLine = line ? [] : null;
    $('kTitle').textContent = cat === 'arbol' ? (E.kPlant ? 'Planta individual' : 'Árbol importante') : cat === 'agua' ? (line ? 'Acequia' : type || 'Punto de agua') : 'Nuevo lugar';
    $('kSub').textContent = cat === 'arbol' && E.kPlant ? 'Una planta que quieres seguir por separado: la tomatera del invernadero, el romero de la entrada. Para muchas plantas juntas, mejor una zona de cultivo.' : cat === 'arbol' ? 'Algunos árboles merecen su propia ficha: la higuera vieja, el nogal de la entrada. Si son muchos en filas, mejor una zona de cultivo de leñosos.' : cat === 'agua' ? 'Se guardará como agua de la finca.' : 'Lo que te ayuda a orientarte o necesita mantenimiento: la casa, la caseta, la bomba de agua…';
    $('kQ').value = E.kType; $('kQ').placeholder = cat === 'arbol' ? (E.kPlant ? 'Planta (tomatera, romero…)' : 'Especie (olivo, higuera…)') : 'Escribe o elige: casa, compost, pozo…';
    $('kQ').parentElement.style.display = cat === 'agua' && type ? 'none' : '';
    $('kNote').textContent = E.kType ? (line ? 'Clic en el mapa para ir poniendo puntos · Doble clic para terminar y empezar otra.' : 'Toca en el mapa dónde está. Puedes poner varios seguidos.') : 'Escribe o elige de la lista y después toca en el mapa.';
    $('kWr').hidden = type !== 'Río'; $('kDone').hidden = !line;
    E.startSession(line ? 'mline' : 'mark', 'kpanel', null, {light:true, snap:() => JSON.stringify(E.kLine), restore:x => { E.kLine = JSON.parse(x); E.previewLine(E.kLine); }, hint:line ? 'Clic para poner puntos · Doble clic para terminar' : 'Toca en el mapa dónde está',
      cancel:() => { if (E.kLine && E.kLine.length) { E.kLine = []; E.previewLine(null); E.showHint('Línea descartada.', 2000); return; } E.previewLine(null); E.endSession(); },
      save:() => { if (E.kLine && E.kLine.length > 1) E.addMark(E.kLine, E.kType === 'Río' ? {w:+$('kW').value} : null); E.previewLine(null); E.endSession(); }});
    if (!E.kType) setTimeout(() => $('kQ').focus(), 60);
  }

  function addMark(pts, extra) {
    const base = E.kType || (E.kPlant && E.kCat === 'arbol' ? 'Planta' : E.CAT[E.kCat].nom); let k = 1; while (E.marks.some(m => m.name === base + (k > 1 ? ' ' + k : ''))) k++;
    const m = {id:'m' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5), cat:E.kCat, type:base, name:base + (k > 1 ? ' ' + k : ''), pts:pts.map(q => [...q]), ...(E.kPlant && E.kCat === 'arbol' ? {planta:true} : {}), ...(extra || {})};
    E.marks.push(m); E.buildMark(m); E.saveMarks(); E.renderLegend(); if (E.sess && E.sess.light && E.sess.handles && typeof E.moveHandles === 'function') { E.clearHandles(); E.sess.handles(); } return m;
  }

  function previewLine(P) { if (E.rPrev) { E.scene.remove(E.rPrev); E.disposeObj(E.rPrev); E.rPrev = null; }
    if (E.lineObj) { E.scene.remove(E.lineObj); E.disposeObj(E.lineObj); E.lineObj = null; }
    if (E.mode === 'mline' && E.kType === 'Río' && P && P.length > 1) { E.rPrev = E.ribbon(P, +$('kW').value); E.scene.add(E.rPrev); return; }   // el riu, amb el seu ample real
    if (E.setDots) E.setDots(P && P.length ? P : null, 0x2f8de4);
    if (!P || P.length < 2) return;
    if (E.mode === 'mline') { E.rPrev = E.ribbon(P, 1, new THREE.MeshBasicMaterial({color:0x2f8de4, transparent:true, opacity:.85, depthTest:false})); E.rPrev.renderOrder = 13; E.scene.add(E.rPrev); return; }   // la acequia se ve mientras la dibujas
    E.lineObj = new THREE.Line(new THREE.BufferGeometry().setFromPoints(E.drape(P.length > 1 ? P : [P[0], P[0]], .5, false).map(([a, b]) => new THREE.Vector3(a, E.heightAt(a, b) + .3, b))), new THREE.LineBasicMaterial({color:0x3d86c6, depthTest:false})); E.lineObj.renderOrder = 12; E.scene.add(E.lineObj); }

  // ---- tocar un edificio, árbol o lugar: moverlo, girarlo o cambiar su tamaño (como en un juego)
  function editMark(m) {
    const backup = JSON.stringify(m.pts), isR = m.shape === 'rect', isL = m.pts.length > 1 && !isR;
    $('mkTitle').textContent = m.name; $('mkRot').style.display = isR ? '' : 'none'; $('mkWr').hidden = m.type !== 'Río';
    if (m.type === 'Río') { $('mkW').value = m.w || 3.2; $('mkWv').textContent = m.w || 3.2; $('mkW').oninput = () => { m.w = +$('mkW').value; $('mkWv').textContent = m.w; E.buildMark(m); }; }
    $('mkSub').textContent = isR ? 'Arrastra ✥ para moverlo y la esquina para cambiar su tamaño.' : isL ? 'Arrastra los puntos para cambiar el recorrido, o ✥ para moverlo entero.' : 'Arrastra ✥ para moverlo.';
    const cen = () => isR ? centroid(m.pts) : isL ? m.pts[Math.floor(m.pts.length/2)] : m.pts[0];
    const s = {mk:m, hint:isR ? 'Arrastra ✥ para mover · Esquina para el tamaño' : 'Arrastra ✥ para mover', ring:() => m.pts, minPts:1,
      snap:() => JSON.stringify(m.pts), restore:x => { m.pts = JSON.parse(x); }, changed:() => E.buildMark(m),
      handles:() => { E.addHandle('mv', cen, (x, z) => { const c = cen(), dx = x - c[0], dz = z - c[1]; m.pts = m.pts.map(q => [q[0] + dx, q[1] + dz]); });
        if (isL) m.pts.forEach((_, i) => { if (i !== Math.floor(m.pts.length/2)) E.addHandle('v', () => m.pts[i], (x, z) => { m.pts[i] = [x, z]; }); });
        if (isR) E.addHandle('v', () => m.pts[2], (x, z) => { const c = centroid(m.pts), ang = Math.atan2(m.pts[1][1] - m.pts[0][1], m.pts[1][0] - m.pts[0][0]), u = [Math.cos(ang), Math.sin(ang)], v = [-u[1], u[0]];
          const dx = x - c[0], dz = z - c[1], ha = Math.max(.6, Math.abs(dx*u[0] + dz*u[1])), hb = Math.max(.6, Math.abs(dx*v[0] + dz*v[1]));
          const P = (p, q) => [c[0] + u[0]*p*ha + v[0]*q*hb, c[1] + u[1]*p*ha + v[1]*q*hb]; m.pts = [P(-1, -1), P(1, -1), P(1, 1), P(-1, 1)]; }); },
      cancel:() => { m.pts = JSON.parse(backup); E.buildMark(m); E.endSession(); },
      light:true, save:() => { E.saveMarks(); E.buildMark(m); E.renderLegend(); E.endSession(); } };
    E.startSession('kedit', 'mkpanel', null, s);
  }

  function rotMark(m, d) { const c = centroid(m.pts), co = Math.cos(d), si = Math.sin(d); m.pts = m.pts.map(([x, z]) => [c[0] + (x - c[0])*co - (z - c[1])*si, c[1] + (x - c[0])*si + (z - c[1])*co]); E.buildMark(m); E.clearHandles(); E.sess.handles(); E.commit(); }

  function ribbon(pts, w, mat) {
    const P = E.drape(pts, .8, false); if (P.length < 2) return new THREE.Group(); const pos = [], idx = [];
    P.forEach((q, i) => { const a = P[Math.max(0, i - 1)], b = P[Math.min(P.length - 1, i + 1)], dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz) || 1, nx = -dz/l*w/2, nz = dx/l*w/2;
      [[q[0] + nx, q[1] + nz], [q[0] - nx, q[1] - nz]].forEach(([x, z]) => pos.push(x, E.heightAt(x, z) + .12, z));
      if (i) { const k = (i - 1)*2; idx.push(k, k + 2, k + 1, k + 1, k + 2, k + 3); } });
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
    const m = new THREE.Mesh(g, mat || E.mats().river); m.receiveShadow = true; m.renderOrder = 3; return m; }
}
