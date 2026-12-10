// @ts-nocheck — part de l'editor portat del prototip v13.5. E és l'estat compartit de l'editor;
// les peces comunes són a comu.js. L'ordre d'execució el marca el número de cada pas (línia original).
import {THREE, OrbitControls, TessellateModifier, polygonClipping, History, exportJSON, exportFileName, parseImport,
  $, PKIND, fmt, CLEAR, KEY, KEY_T, KEY_W, KEY_L, inPoly, areaOf, centroid, msg, tools, FS, onboarding, load, store,
  S, HALF, STEP, N, H, heightN} from '../comu.js';

export default function (E) {
  return [
    [1164, () => {
  // ---- modelar amb pinzell
  E.bMode = 'aplanar'; E.bRing = null;
  E.BM = {aplanar:['bmA', 'Allanar: deja el terreno a ras, a la altura de donde empiezas a pintar.'], suavitzar:['bmS', 'Suavizar: redondea los saltos y los bordes.'], pujar:['bmU', 'Subir: añade tierra poco a poco.'], baixar:['bmD', 'Bajar: quita tierra poco a poco.']};
  E.setBM = m => { E.bMode = m; Object.entries(E.BM).forEach(([k, [id]]) => E.setPressed(id, k === m)); $('bmNote').textContent = E.BM[m][1]; };
  Object.entries(E.BM).forEach(([k, [id]]) => $(id).onclick = () => E.setBM(k));
  $('bmR').oninput = () => { $('bmRv').textContent = $('bmR').value; };
  $('bmF').oninput = () => { $('bmFv').textContent = $('bmF').value; };
  E.bCursor = (x, z) => { if (E.bRing) { E.scene.remove(E.bRing); E.disposeObj(E.bRing); E.bRing = null; } if (x == null) return; const r = +$('bmR').value, P = [];
    for (let a = 0; a <= 48; a++) { const t = a/48*Math.PI*2, px = x + Math.cos(t)*r, pz = z + Math.sin(t)*r; P.push(new THREE.Vector3(px, E.heightAt(px, pz) + .25, pz)); }
    E.bRing = new THREE.Line(new THREE.BufferGeometry().setFromPoints(P), new THREE.LineBasicMaterial({color:0xffffff, depthTest:false})); E.bRing.renderOrder = 12; E.scene.add(E.bRing); };
  $('addM').onclick = () => {
    const backup = JSON.stringify(E.strokes); E.setBM(E.bMode);
    const s = { hint:'Arrastra con el botón izquierdo para modelar · Botón derecho o Shift para moverte', stroke:null,
      snap:() => JSON.stringify(E.strokes), restore:x => { E.strokes = JSON.parse(x); }, changed:() => E.schedFine(),
      cancel:() => { E.strokes = JSON.parse(backup); s.stroke = null; E.bCursor(); E.recomputeFine(); E.refreshAll(); E.endSession(); },
      save:() => { s.stroke = null; E.bCursor(); store(E.KEY_B, E.strokes); E.refreshAll(); E.endSession(); } };
    E.startSession('brush', 'mpanel', null, s);
  };
  $('bmClear').onclick = () => { if (!E.sess || E.mode !== 'brush') return; E.strokes = []; E.sess.changed(); E.commit(); };
  $('mCancel').onclick = () => E.sess && E.sess.cancel();
  $('mSave').onclick = () => E.sess && E.sess.save && E.sess.save();
  addEventListener('pointerdown', e => {   // abans que la càmera: el botó esquerre pinta
    if (E.mode !== 'brush' || e.target !== E.canvas || e.button !== 0 || e.shiftKey || E.anim) return;
    const g = E.groundHit(e); if (!g || !inPoly(g.x, g.z, E.fincaRing)) return; e.stopImmediatePropagation(); e.preventDefault(); E.controls.enabled = false; E.canvas.setPointerCapture(e.pointerId);
    E.sess.stroke = {mode:E.bMode, r:+$('bmR').value, s:+$('bmF').value/100, h:E.heightAt(g.x, g.z), pts:[[g.x, g.z]]}; E.schedFine();
  }, true);
  E.canvas.addEventListener('pointermove', e => { if (E.mode !== 'brush') return; const g = E.groundHit(e); E.bCursor(g ? g.x : null, g ? g.z : null);
    const st = E.sess && E.sess.stroke; if (!st || !g) return; const L = st.pts[st.pts.length - 1]; if (Math.hypot(g.x - L[0], g.z - L[1]) > st.r*.3) { st.pts.push([g.x, g.z]); E.schedFine(); } });
  addEventListener('pointercancel', () => { E.controls.enabled = true; });
  addEventListener('pointerup', () => { if (E.mode !== 'brush' || !E.sess || !E.sess.stroke) { if (!E.anim && !E.hDrag) E.controls.enabled = true; return; } E.strokes.push(E.sess.stroke); E.sess.stroke = null; E.controls.enabled = true; E.schedFine(); E.commit(); });
    }],
  ];
}
