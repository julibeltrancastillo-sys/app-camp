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
  E.resize();
  E.v3 = new THREE.Vector3(); E.needle = $('needle');
  E.renderer.setAnimationLoop(now => {
    if (E.anim) E.anim(now); else E.controls.update();
    E.clampView(); E.camera.lookAt(E.controls.target);
    const az = Math.atan2(E.camera.position.x - E.controls.target.x, E.camera.position.z - E.controls.target.z);
    E.needle.style.transform = `rotate(${az*180/Math.PI}deg)`;
    E.updateHandles();
    E.renderer.render(E.scene, E.camera);
    E.labels.forEach((l, id) => { if (E.sess || E.HID[id[0]] || (typeof E.lblOk === 'function' && !E.lblOk(id))) { l.el.style.display = 'none'; return; } const [x, y, z] = l.pos(); E.v3.set(x, y, z); const d = E.camera.position.distanceTo(E.v3); E.v3.project(E.camera);
      if (E.v3.z > 1 || d > 320) { l.el.style.display = 'none'; return; }
      l.el.style.display = 'block'; l.el.style.left = ((E.v3.x + 1)/2*innerWidth) + 'px'; l.el.style.top = ((1 - E.v3.y)/2*innerHeight) + 'px'; });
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
