// @ts-nocheck — part de l'editor portat del prototip v13.5. E és l'estat compartit de l'editor;
// les peces comunes són a comu.js. L'ordre d'execució el marca el número de cada pas (línia original).
import {THREE, OrbitControls, TessellateModifier, polygonClipping, History, exportJSON, exportFileName, parseImport,
  $, PKIND, fmt, CLEAR, KEY, KEY_T, KEY_W, KEY_L, inPoly, areaOf, centroid, msg, tools, FS, onboarding, load, store,
  S, HALF, STEP, N, H, heightN} from '../comu.js';

export default function (E) {
  return [
    [311, () => {
  // ---- càmera i controls
  E.controls = new OrbitControls(E.camera, E.canvas);
  Object.assign(E.controls, {enableDamping:true, dampingFactor:.08, minDistance:10, maxDistance:620, maxPolarAngle:THREE.MathUtils.degToRad(80), screenSpacePanning:false, zoomToCursor:true});
  E.VIEW_BTNS = {LEFT:THREE.MOUSE.PAN, MIDDLE:THREE.MOUSE.DOLLY, RIGHT:THREE.MOUSE.ROTATE};
  E.controls.mouseButtons = {...E.VIEW_BTNS};
  E.controls.touches = {ONE:THREE.TOUCH.PAN, TWO:THREE.TOUCH.DOLLY_ROTATE};
  E.tgY = heightN(E.tc[0], E.tc[1]);
  E.dronePose = () => { const az = E.AXIS + Math.PI/2 + 0.5, d = 190, pol = 0.95;
    return {p:new THREE.Vector3(E.tc[0] + d*Math.sin(pol)*Math.cos(az), E.tgY + d*Math.cos(pol), E.tc[1] + d*Math.sin(pol)*Math.sin(az)), t:new THREE.Vector3(E.tc[0], E.tgY, E.tc[1])}; };
  E.topPose = (fill=1.35, c=E.tc, r=E.ext) => { const y = heightN(c[0], c[1]); const d = r*fill/Math.tan(THREE.MathUtils.degToRad(E.camera.fov/2)) / Math.min(1, E.camera.aspect);
    const phi = -E.AXIS, e = 0.002*d;
    return {p:new THREE.Vector3(c[0] + e*Math.sin(phi), y + d, c[1] + e*Math.cos(phi)), t:new THREE.Vector3(c[0], y, c[1])}; };
  E.camera.position.set(E.tc[0] + 420, E.tgY + 380, E.tc[1] + 420);
  E.controls.target.set(E.tc[0], E.tgY, E.tc[1]);
  E.anim = null;
  E.flyTo = ({p, t}, ms=1100, done) => {
    const p0 = E.camera.position.clone(), t0 = E.controls.target.clone(), t1 = performance.now();
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) ms = 1;
    E.controls.enabled = false;
    E.anim = now => { let k = Math.min(1, (now - t1)/ms); k = k < .5 ? 4*k*k*k : 1 - (-2*k+2)**3/2;
      E.camera.position.lerpVectors(p0, p, k); E.controls.target.lerpVectors(t0, t, k);
      if (k >= 1) { E.anim = null; E.controls.enabled = true; done && done(); } };
  };
  E.clampView = () => {
    const t = E.controls.target, lim = HALF*0.92;
    t.x = Math.min(lim, Math.max(-lim, t.x)); t.z = Math.min(lim, Math.max(-lim, t.z));
    const g = E.heightAt(E.camera.position.x, E.camera.position.z) + CLEAR;
    if (E.camera.position.y < g) E.camera.position.y = g;
  };
  E.topControls = on => {
    if (on) { E.controls.enableRotate = false; E.controls.minPolarAngle = 0; E.controls.maxPolarAngle = 0.01;
      E.controls.mouseButtons = {LEFT:null, MIDDLE:THREE.MOUSE.DOLLY, RIGHT:THREE.MOUSE.PAN}; E.controls.touches = {ONE:null, TWO:THREE.TOUCH.DOLLY_PAN}; }
    else { E.controls.enableRotate = true; E.controls.minPolarAngle = 0; E.controls.maxPolarAngle = THREE.MathUtils.degToRad(80);
      E.controls.mouseButtons = {...E.VIEW_BTNS}; E.controls.touches = {ONE:THREE.TOUCH.PAN, TWO:THREE.TOUCH.DOLLY_ROTATE}; }
  };
  // ---- ray contra el relleu (amb bancals)
  E.ray = new THREE.Raycaster(); E.ndc = new THREE.Vector2();
  E.setRay = ev => { const r = E.canvas.getBoundingClientRect(); E.ndc.set(((ev.clientX - r.left)/r.width)*2 - 1, -((ev.clientY - r.top)/r.height)*2 + 1); E.ray.setFromCamera(E.ndc, E.camera); };
  E.groundHit = (ev) => {
    E.setRay(ev);
    const o = E.ray.ray.origin, d = E.ray.ray.direction; let t = 0, prev = 0;
    for (let s = 0; s < 3000; s++) { t += 0.4 + t*0.004;
      const x = o.x + d.x*t, z = o.z + d.z*t, y = o.y + d.y*t;
      if (Math.abs(x) > HALF*1.05 || Math.abs(z) > HALF*1.05) { if (t > 4000) return null; prev = t; continue; }
      if (y <= E.heightAt(x, z)) { let a = prev, b = t;
        for (let k = 0; k < 18; k++) { const m = (a+b)/2; (o.y + d.y*m <= E.heightAt(o.x + d.x*m, o.z + d.z*m)) ? b = m : a = m; }
        return new THREE.Vector3(o.x + d.x*b, 0, o.z + d.z*b); }
      prev = t; }
    return null;
  };
    }],
  ];
}
