// @ts-nocheck — part de l'editor portat del prototip v13.5. E és l'estat compartit de l'editor;
// les peces comunes són a comu.js. L'ordre d'execució el marca el número de cada pas (línia original).
import {THREE, OrbitControls, TessellateModifier, polygonClipping, History, exportJSON, exportFileName, parseImport,
  $, PKIND, fmt, CLEAR, KEY, KEY_T, KEY_W, KEY_L, inPoly, areaOf, centroid, msg, tools, FS, onboarding, load, store,
  S, HALF, STEP, N, H, heightN} from '../comu.js';

export default function (E) {
  E.buildBoundary = buildBoundary;
  return [
    [199, () => {
  // ---- límit de la finca (editable; per defecte, el del Catastro)
  E.fincaRing = load(KEY_L, null); E.limitEdited = !!E.fincaRing;
  E.simplify = (ring, tol=0.3, minD=1.0) => {
    let r = ring.filter((q, i) => i === 0 || Math.hypot(q[0]-ring[i-1][0], q[1]-ring[i-1][1]) >= minD);
    if (r.length > 3 && Math.hypot(r[0][0]-r[r.length-1][0], r[0][1]-r[r.length-1][1]) < minD) r.pop();
    const dp = (pts) => { if (pts.length < 3) return pts; const [a, b] = [pts[0], pts[pts.length-1]]; let md = 0, mi = 0;
      for (let i = 1; i < pts.length-1; i++) { const [x, z] = pts[i], dx = b[0]-a[0], dz = b[1]-a[1], l = Math.hypot(dx, dz) || 1, d = Math.abs((x-a[0])*dz - (z-a[1])*dx)/l; if (d > md) { md = d; mi = i; } }
      return md > tol ? [...dp(pts.slice(0, mi+1)).slice(0, -1), ...dp(pts.slice(mi))] : [a, b]; };
    const out = dp([...r, r[0]]); out.pop(); return out.length >= 3 ? out : r; };
  E.catRing = E.simplify(E.tr, 0.6, 4);
  if (!Array.isArray(E.fincaRing) || E.fincaRing.length < 3) E.fincaRing = E.catRing.map(q => [...q]);
  E.fenceTex = (() => { const cv = document.createElement('canvas'); cv.width = 4; cv.height = 64; const cx = cv.getContext('2d');
    const gr = cx.createLinearGradient(0, 64, 0, 0); gr.addColorStop(0, '#fff'); gr.addColorStop(.25, '#999'); gr.addColorStop(1, '#000');
    cx.fillStyle = gr; cx.fillRect(0, 0, 4, 64); return new THREE.CanvasTexture(cv); })();
  E.fenceMat = new THREE.MeshBasicMaterial({color:0xff8a3d, alphaMap:E.fenceTex, transparent:true, opacity:.75, side:THREE.DoubleSide, depthWrite:false});
  E.fenceLine = new THREE.LineBasicMaterial({color:0xff6a1a});
  E.fence = null;
  E.catRef = new THREE.Line(new THREE.BufferGeometry().setFromPoints(E.drape(E.tr, 1).map(([x, z]) => new THREE.Vector3(x, heightN(x, z) + .35, z))), new THREE.LineDashedMaterial({color:0xffffff, dashSize:1.2, gapSize:.8, depthTest:false, transparent:true, opacity:.9}));
  E.catRef.computeLineDistances();
  E.catRef.renderOrder = 9;
  E.catRef.visible = false;
  E.scene.add(E.catRef);
  E.disposeObj = o => o && o.traverse(m => m.geometry && m.geometry.dispose());
    }],
    [805, () => {
  // ---- 1. límit
  E.updLimit = () => { $('lA').textContent = Math.round(areaOf(E.fincaRing)).toLocaleString('es-ES') + ' m²'; $('lO').textContent = Math.round(E.outArea()).toLocaleString('es-ES') + ' m²'; };
  $('lC').textContent = E.target.area.toLocaleString('es-ES') + ' m²';
  $('limit').onclick = () => {
    const backup = JSON.stringify(E.fincaRing); E.catRef.visible = true;
    const restore = s => { E.fincaRing.length = 0; JSON.parse(s).forEach(q => E.fincaRing.push(q)); };
    E.startSession('limit', 'lpanel', E.ringPose(E.fincaRing), {
      hint:'Arrastra los puntos · + añade un punto · Arrastra el terreno para moverte',
      ring:() => E.fincaRing, minPts:3, snap:() => JSON.stringify(E.fincaRing), restore,
      changed:() => { E.updLimit(); E.buildBoundary(); }, handles:() => E.ringHandles(() => E.fincaRing, true),
      cancel:() => { restore(backup); E.buildBoundary(); E.endSession(); E.schedPaint(); } });
    E.updLimit(); E.schedPaint();
  };
  $('lReset').onclick = () => { E.fincaRing.length = 0; E.catRing.forEach(q => E.fincaRing.push([...q])); E.selIdx = null; E.rebuildHandles(); E.sess.changed(); E.commit(); };
  $('lCancel').onclick = () => { E.sess.cancel(); E.afterLimit(); };
  $('lSave').onclick = () => { store(KEY_L, E.fincaRing); E.limitEdited = true; if (E.gameTrees) E.setLook(+E.U.uMode.value); E.buildFine(); E.reAll(); E.endSession(); E.schedPaint(); E.afterLimit(); };
  // si se llegó aquí desde «Quiero ajustar el límite» (primera entrada), después viene la bienvenida
  E.afterLimit = () => { if (E.api && E.api.pendingWelcome) { E.api.pendingWelcome = false; setTimeout(() => E.welcome && E.welcome(), 500); } };
    }],
  ];

  function buildBoundary() {
    if (E.fence) { E.scene.remove(E.fence); E.disposeObj(E.fence); }
    E.fence = new THREE.Group();
    const R = E.drape(E.fincaRing, 0.5), fp = [], fi = [];
    const fc = centroid(E.fincaRing), yIn = (x, z) => { const dx = fc[0] - x, dz = fc[1] - z, l = Math.hypot(dx, dz) || 1; return Math.max(E.heightAt(x + dx/l*.35, z + dz/l*.35), heightN(x, z)); };
    R.forEach(([x, z], i) => { const y = yIn(x, z); fp.push(x, y, z, x, y + 1.6, z); if (i) { const a = (i-1)*2; fi.push(a, a+1, a+2, a+2, a+1, a+3); } });
    const fu = []; R.forEach(() => fu.push(0, 0, 0, 1));
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(fp, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(fu, 2)); g.setIndex(fi);
    E.fence.add(new THREE.Mesh(g, E.fenceMat));
    E.fence.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(R.map(([x, z]) => new THREE.Vector3(x, yIn(x, z) + .3, z))), E.fenceLine));
    E.scene.add(E.fence);
  }
}
