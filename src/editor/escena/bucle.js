// @ts-nocheck — part de l'editor portat del prototip v13.5. E és l'estat compartit de l'editor;
// les peces comunes són a comu.js. L'ordre d'execució el marca el número de cada pas (línia original).
import {THREE, OrbitControls, TessellateModifier, polygonClipping, History, exportJSON, exportFileName, parseImport,
  $, PKIND, fmt, CLEAR, KEY, KEY_T, KEY_W, KEY_L, inPoly, areaOf, centroid, msg, tools, FS, onboarding, load, store,
  S, HALF, STEP, N, H, heightN} from '../comu.js';

export default function (E) {
  return [
    [2219, () => {
  // ---- bucle
  E.resize = () => { const w = innerWidth, h = innerHeight; E.renderer.setSize(w, h, false); E.camera.aspect = w/h; E.camera.updateProjectionMatrix(); };
  addEventListener('resize', E.resize);
  new ResizeObserver(() => E.resize()).observe(document.documentElement);   // también cuando cambia el marco (p. ej. al cerrar un panel de la página que lo contiene)
  E.resize();
  E.v3 = new THREE.Vector3(); E.needle = $('needle');
  E.renderer.setAnimationLoop(now => {
    if (E.anim) E.anim(now); else E.controls.update();
    E.clampView(); E.camera.lookAt(E.controls.target);
    const az = Math.atan2(E.camera.position.x - E.controls.target.x, E.camera.position.z - E.controls.target.z);
    E.needle.style.transform = `rotate(${az*180/Math.PI}deg)`;
    E.updateHandles();
    E.renderer.render(E.scene, E.camera);
    // etiquetas: se colocan por prioridad y las que taparían a otra se esconden (la que tocas o señalas siempre se ve)
    const placed = [], vis = [];
    E.labels.forEach((l, id) => { if (E.sess || E.HID[id[0]] || (typeof E.lblOk === 'function' && !E.lblOk(id))) { l.el.style.display = 'none'; return; } const [x, y, z] = l.pos(); E.v3.set(x, y, z); const d = E.camera.position.distanceTo(E.v3); E.v3.project(E.camera);
      if (E.v3.z > 1 || d > 320) { l.el.style.display = 'none'; return; }
      vis.push({l, id, d, sx:(E.v3.x + 1)/2*innerWidth, sy:(1 - E.v3.y)/2*innerHeight, pr:id === E.hoverKey ? 9 : id[0] === 'z' ? 3 : id[0] === 'L' || id[0] === 'W' ? 3 : id[0] === 'A' ? 2 : 1}); });
    vis.sort((a, b) => b.pr - a.pr).forEach(v => { const el = v.l.el; if (v.l.w == null || v.l.txt !== el.textContent) { el.style.display = 'block'; v.l.w = el.offsetWidth || 80; v.l.h = el.offsetHeight || 24; v.l.txt = el.textContent; }
      const r = [v.sx - v.l.w/2 - 3, v.sy - v.l.h*1.4 - 3, v.sx + v.l.w/2 + 3, v.sy + 3];
      const hit = v.pr < 9 && placed.some(q => r[0] < q[2] && r[2] > q[0] && r[1] < q[3] && r[3] > q[1]);
      if (hit) { el.style.display = 'none'; return; }
      placed.push(r); el.style.opacity = v.pr >= 9 ? 1 : Math.max(.55, Math.min(1, 1.3 - v.d/260)).toFixed(2); el.style.display = 'block'; el.style.left = v.sx + 'px'; el.style.top = v.sy + 'px'; });
  });
  E.updUndo();
  E.api = {hint:(t, ms) => E.showHint(t, ms), limit:() => $('limit').click(), welcome: E.welcome};
  if (E.fresh && onboarding.hasConfirm) onboarding.confirm(E.api); else E.showHint(E.HINT_VIEW, 9000);
  $('load').style.opacity = 0;
  setTimeout(() => $('load').remove(), 700);
  E.flyTo(E.dronePose(), 2200);
    }],
  ];
}
