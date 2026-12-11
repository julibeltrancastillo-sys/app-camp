// @ts-nocheck — part de l'editor portat del prototip v13.5. E és l'estat compartit de l'editor;
// les peces comunes són a comu.js. L'ordre d'execució el marca el número de cada pas (línia original).
import {THREE, OrbitControls, TessellateModifier, polygonClipping, History, exportJSON, exportFileName, parseImport,
  $, PKIND, fmt, CLEAR, KEY, KEY_T, KEY_W, KEY_L, inPoly, areaOf, centroid, msg, tools, FS, onboarding, load, store,
  S, HALF, STEP, N, H, heightN} from '../comu.js';

export default function (E) {
  E.buildGameTrees = buildGameTrees;
  return [
    [1762, () => {
  // ---- vista
  $('vDrone').onclick = () => { E.setPressed('vDrone', true); E.setPressed('vTop', false); E.flyTo(E.sess ? {p:E.controls.target.clone().add(new THREE.Vector3(60, 70, 60)), t:E.controls.target.clone()} : E.dronePose()); };
  $('vTop').onclick = () => { E.setPressed('vTop', true); E.setPressed('vDrone', false); E.flyTo(E.sess && E.sess.ring ? E.ringPose(E.sess.ring().length > 1 ? E.sess.ring() : E.fincaRing, 1.3) : E.topPose()); };
  // ---- pell «Juego» (esbós): mateixes dades, un altre aspecte
  E.gameTrees = null;
  E.segD2 = (x, z, P) => { let d = 1e9; for (let i = 0; i < P.length - 1; i++) d = Math.min(d, E.segD(x, z, P[i], P[i+1])[0]); return d; };
  // dentro del límite de la finca no hay árboles de adorno (solo los que pone el usuario)
  E.treeBlocked = (x, z) => inPoly(x, z, E.fincaRing) || E.zones.some(o => (o.kind === 'agua' || o.tipo === 'herbaceos' || o.tipo === 'ganaderia') && inPoly(x, z, o.ring))
    || E.beds.some(b => Math.abs(x - b.x) < b.L/2 + 1.5 && Math.abs(z - b.z) < b.L/2 + 1.5)
    || E.paths.some(q => E.segD2(x, z, q.pts) < (q.w || 1.2)/2 + 1.2) || E.walls.some(w => E.segD2(x, z, w.pts) < 1.2)
    || E.marks.some(m => m.shape === 'rect' ? inPoly(x, z, m.pts) || E.segD2(x, z, [...m.pts, m.pts[0]]) < 1.5 : m.pts.length > 1 ? E.segD2(x, z, m.pts) < 1.5 : Math.hypot(x - m.pts[0][0], z - m.pts[0][1]) < 2.5);
  E.setLook = m => { E.U.uMode.value = m; E.setPressed('sFoto', m === 0); E.setPressed('sMaq', m === 1); E.setPressed('sJoc', m === 2);
    document.body.classList.toggle('game', m === 2);
    if (m === 2) { if (E.gameTrees) { E.scene.remove(E.gameTrees); E.disposeObj(E.gameTrees); } E.gameTrees = E.buildGameTrees(); } if (E.gameTrees) E.gameTrees.visible = m === 2; };
  $('sFoto').onclick = () => E.setLook(0);
  $('sMaq').onclick = () => E.setLook(1);
  $('sJoc').onclick = () => E.setLook(2);
  $('vCont').onchange = e => { E.U.uCont.value = e.target.checked ? 1 : 0; };
  $('north').onclick = () => { const t = E.controls.target, o = E.camera.position.clone().sub(t); const r = Math.hypot(o.x, o.z);
    E.flyTo({p:new THREE.Vector3(t.x, E.camera.position.y, t.z + Math.max(r, .01)), t:t.clone()}, 700); };
  E.zoom = f => { const t = E.controls.target, o = E.camera.position.clone().sub(t); const d = THREE.MathUtils.clamp(o.length()*f, E.controls.minDistance, E.controls.maxDistance);
    E.flyTo({p:t.clone().add(o.setLength(d)), t:t.clone()}, 350); };
  $('zin').onclick = () => E.zoom(0.6);
  $('zout').onclick = () => E.zoom(1.6);
    }],
    [1812, () => {
  // ---- vista Satélite / Juego, siempre a mano
  E.KEY_LOOK = 'finca3d.v12.look';
  document.body.insertAdjacentHTML('beforeend', `<div id="lookT" class="card" role="group" aria-label="Aspecto"><button class="btn sm" data-lk="0">Satélite</button><button class="btn sm" data-lk="2">Mi finca</button></div>
    <div id="coachB" class="card"></div><div id="xLayer"></div><div id="delTip" class="card"></div>
    <div id="welcome" hidden><div class="wl card"><div id="wLoad"><div class="spin"></div><b>Dibujando tu finca…</b></div>
      <div id="wCard" hidden><h2>Así se verá tu finca</h2><p>Es un dibujo hecho con el relieve real de tu terreno. Para dibujar, la guía usa la <b>foto satélite</b> como ayuda; lo que se queda es el dibujo. No hace falta que sea exacto.</p>
      <p class="note">Puedes cambiar cuando quieras con el botón <b>Satélite / Mi finca</b> de arriba.</p>
      <h3 class="wq">¿Cómo quieres montar tu finca?</h3>
      <div class="wmodes"><button class="wm" id="wGo" data-mode="rapido"><b>Modo rápido</b><span>Solo el límite y los huertos. Para empezar enseguida.</span><i aria-hidden="true">Límite · Bancales · Zonas de cultivo</i></button>
      <button class="wm" id="wGoFlex" data-mode="flexible"><b>Modo flexible</b><span>Con caminos, lugares, agua y todos los detalles.</span><i aria-hidden="true">Todo el terreno y la finca</i></button></div>
      <p class="note">Es solo la guía: puedes cambiar de modo cuando quieras desde «Ayuda».</p>
      <div class="row"><button class="btn ghost" id="wLater">Explorar primero</button></div></div></div></div>`);
  E.lookBtns = () => document.querySelectorAll('#lookT [data-lk]').forEach(b => b.setAttribute('aria-pressed', String(+b.dataset.lk === E.U.uMode.value || (b.dataset.lk === '0' && E.U.uMode.value === 1))));
  E.look = m => { E.setLook(m); store(E.KEY_LOOK, m); E.lookBtns(); };
  document.querySelectorAll('#lookT [data-lk]').forEach(b => b.onclick = () => E.look(+b.dataset.lk));
  ['sFoto', 'sMaq', 'sJoc'].forEach((id, i) => $(id).addEventListener('click', () => { store(E.KEY_LOOK, i); E.lookBtns(); }));
  { const st = load(E.KEY_LOOK, null); E.look(st != null ? st : (E.G.off || E.G.fin) ? 2 : 0); }
    }],
  ];

  function buildGameTrees() {
    const cv = document.createElement('canvas'), R = 768; cv.width = cv.height = R; const g2 = cv.getContext('2d'); g2.drawImage(E.img, 0, 0, R, R);
    const px = g2.getImageData(0, 0, R, R).data, pts = [];
    const lim = Math.min(HALF - 4, 260), st = 2.6;
    for (let z = -lim; z < lim; z += st) for (let x = -lim; x < lim; x += st) {
      const jx = x + (Math.random() - .5)*st, jz = z + (Math.random() - .5)*st;
      const c = Math.floor((jx + HALF)/(2*HALF)*R), r = Math.floor((HALF - jz)/(2*HALF)*R); if (c < 0 || r < 0 || c >= R || r >= R) continue;
      const k = (r*R + c)*4, R0 = px[k]/255, G0 = px[k+1]/255, B0 = px[k+2]/255, L = .299*R0 + .587*G0 + .114*B0;
      if (L < .27 && G0 >= R0*.98 && G0 > B0 && Math.random() < .75 && !E.treeBlocked(jx, jz)) pts.push([jx, jz, L]);
      if (pts.length > 4500) break; }
    const grp = new THREE.Group();
    const crownG = new THREE.IcosahedronGeometry(1, 0), trunkG = new THREE.CylinderGeometry(.12, .18, 1, 5);
    const crown = new THREE.InstancedMesh(crownG, new THREE.MeshStandardMaterial({roughness:.9, flatShading:true}), pts.length);
    const trunk = new THREE.InstancedMesh(trunkG, new THREE.MeshStandardMaterial({color:0x7a5a3a, roughness:1}), pts.length);
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), sc = new THREE.Vector3(), ps = new THREE.Vector3(), col = new THREE.Color();
    const pal = [0x5f8f3a, 0x4f7d34, 0x6f9a43, 0x467233, 0x7aa24b];
    pts.forEach(([x, z, L], i) => { const y = E.heightAt(x, z), s = 1.1 + Math.random()*1.3;
      q.setFromEuler(new THREE.Euler(0, Math.random()*6.28, 0));
      m4.compose(ps.set(x, y + s*1.25, z), q, sc.set(s, s*.85, s)); crown.setMatrixAt(i, m4);
      m4.compose(ps.set(x, y + s*.4, z), q, sc.set(1, s*.9, 1)); trunk.setMatrixAt(i, m4);
      crown.setColorAt(i, col.setHex(pal[i % pal.length]).multiplyScalar(.85 + L)); });
    crown.castShadow = true; grp.add(crown, trunk); E.scene.add(grp); return grp; }
}
