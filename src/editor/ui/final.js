// @ts-nocheck — part de l'editor portat del prototip v13.5. E és l'estat compartit de l'editor;
// les peces comunes són a comu.js. L'ordre d'execució el marca el número de cada pas (línia original).
import {THREE, OrbitControls, TessellateModifier, polygonClipping, History, exportJSON, exportFileName, parseImport,
  $, PKIND, fmt, CLEAR, KEY, KEY_T, KEY_W, KEY_L, inPoly, areaOf, centroid, msg, tools, FS, onboarding, load, store,
  S, HALF, STEP, N, H, heightN} from '../comu.js';

export default function (E) {
  E.openNameDlg = openNameDlg; E.celebrate = celebrate;
  return [
    [2160, () => {
  // ---- vista previa del rectángulo del edificio
  // ---- final de la guía: nombre de la finca
  document.body.insertAdjacentHTML('beforeend', `<div id="nameDlg" hidden><div class="wl card"><h2>¿Has terminado tu finca?</h2><p>Ponle un nombre. Podrás editarla más adelante, y seguiremos con la gestión de la finca.</p>
    <input id="nmIn" maxlength="40" placeholder="Por ejemplo, El Mas de Berenguer" aria-label="Nombre de la finca">
    <div class="row" style="margin-top:10px"><button class="btn ghost" id="nmBack">Aún no</button><button class="btn pri" id="nmOk">Sí, terminada</button></div></div></div>`);
  $('nmBack').onclick = () => { $('nameDlg').hidden = true; };
  E.finish = () => { const v = $('nmIn').value.trim(); if (!v) { $('nmIn').focus(); return; } store('finca3d.v13.nombre', v); $('nameDlg').hidden = true;
    if (E.G.fin) { E.renderGuide(); E.showToast(`Nombre cambiado a «${v}».`); return; }
    E.G.fin = true; E.G.off = true; E.wasOff = true; E.saveG(); E.renderGuide(); E.look(2); E.celebrate(v); E.setPlay(true); };
  $('nmOk').onclick = E.finish;
  $('nmIn').onkeydown = e => { if (e.key === 'Enter') E.finish(); };
    }],
  ];

  function openNameDlg(rename) { if (rename === true) { $('nmOk').textContent = 'Guardar'; $('nameDlg').querySelector('h2').textContent = 'Nombre de la finca'; } $('nameDlg').hidden = false; $('nmIn').value = load('finca3d.v13.nombre', '') || ''; setTimeout(() => $('nmIn').focus(), 50); }

  // ---- animación final: todo brota desde el suelo, salen flores y la cámara da una vuelta a la finca
  function celebrate(name) {
    const done = () => E.showToast(`«${name}» guardada. Ahora empieza la gestión: lo que se hace en cada bancal, mes a mes. Puedes volver a editar la finca cuando quieras.`);
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) { E.flyTo(E.dronePose(), 1); done(); return; }
    const fc = centroid(E.fincaRing), R0 = Math.max(20, ...E.fincaRing.map(([x, z]) => Math.hypot(x - fc[0], z - fc[1]))), yC = E.heightAt(fc[0], fc[1]);
    // qué brota: marcas (casas, árboles, agua…) y extras (vallas, invernaderos, muros sueltos)
    const items = [...E.mObjs.values(), ...E.xGroup.children].map(o => { const b = new THREE.Box3().setFromObject(o), c = b.getCenter(new THREE.Vector3());
      return {o, y0:o.position.y, d:Math.hypot(c.x - fc[0], c.z - fc[1]), drop:Math.min(12, (b.max.y - b.min.y) + 1.5)}; });
    // flores dentro de las zonas de cultivo (o por toda la finca si no hay)
    const zs = E.zones.filter(z => z.kind === 'cultivo' && z.ring.length >= 3), fl = [];
    const sprinkle = (ring, n) => { const bb = E.bbox(ring); let t = 0; while (fl.length < 900 && n > 0 && t++ < n*20) { const x = bb[0] + Math.random()*(bb[1] - bb[0]), z = bb[2] + Math.random()*(bb[3] - bb[2]); if (inPoly(x, z, ring)) { fl.push([x, z]); n--; } } };
    if (zs.length) zs.forEach(z => sprinkle(z.ring, Math.min(260, Math.ceil(areaOf(z.ring)/5)))); sprinkle(E.fincaRing, 140);
    const fG = new THREE.IcosahedronGeometry(.32, 0), fM = new THREE.MeshStandardMaterial({roughness:.6, flatShading:true}), flowers = new THREE.InstancedMesh(fG, fM, fl.length), pal = [0xf6d23c, 0xf28cb1, 0xffffff, 0xb07cd8, 0xf2793c, 0xe84a5f], col = new THREE.Color(), m4 = new THREE.Matrix4();
    const fd = fl.map(([x, z], i) => { flowers.setColorAt(i, col.setHex(pal[i % pal.length])); return {x, z, y:E.heightAt(x, z) + .3, d:Math.hypot(x - fc[0], z - fc[1])}; });
    const setF = (i, s) => { const f = fd[i]; m4.makeScale(s, s, s).setPosition(f.x, f.y, f.z); flowers.setMatrixAt(i, m4); };
    fd.forEach((_, i) => setF(i, .0001)); flowers.instanceMatrix.needsUpdate = true; E.scene.add(flowers);
    items.forEach(it => { it.o.position.y = it.y0 - it.drop; });
    // título
    const tt = document.createElement('div'); tt.id = 'celeb'; tt.innerHTML = `<small>Tu finca</small><b>${E.esc(name)}</b>`; document.body.append(tt); requestAnimationFrame(() => tt.classList.add('on'));
    const T = 9000, GROW = 4200, t1 = performance.now(), a0 = Math.atan2(E.camera.position.z - fc[1], E.camera.position.x - fc[0]);
    const easeB = k => { const c = 1.6; k = Math.min(1, Math.max(0, k)); return 1 + (c + 1)*(k - 1)**3 + c*(k - 1)**2; };
    let ended = false;
    const end = () => { if (ended) return; ended = true; items.forEach(it => { it.o.position.y = it.y0; }); fd.forEach((_, i) => setF(i, 1)); flowers.instanceMatrix.needsUpdate = true;
      tt.classList.remove('on'); setTimeout(() => tt.remove(), 800); removeEventListener('pointerdown', skip, true); removeEventListener('keydown', skip, true); E.anim = null; E.flyTo(E.dronePose(), 1600, done); };
    const skip = () => end(); addEventListener('pointerdown', skip, true); addEventListener('keydown', skip, true);
    E.controls.enabled = false;
    E.anim = now => { const t = now - t1, k = Math.min(1, t/T);
      items.forEach(it => { const kk = easeB((t - 600 - it.d/R0*GROW*.7)/700); it.o.position.y = it.y0 - it.drop*(1 - kk); });
      fd.forEach((f, i) => setF(i, Math.max(.0001, easeB((t - 1400 - f.d/R0*GROW*.8)/500)))); flowers.instanceMatrix.needsUpdate = true;
      // vuelta de cámara: baja y gira ~200° alrededor de la finca
      const e = k < .5 ? 2*k*k : 1 - (-2*k + 2)**2/2, ang = a0 + e*Math.PI*1.1, dist = R0*(3.2 - 1.2*Math.sin(k*Math.PI)), hgt = R0*(2.2 - 1.1*Math.sin(k*Math.PI));
      E.camera.position.set(fc[0] + Math.cos(ang)*dist, yC + hgt, fc[1] + Math.sin(ang)*dist); E.controls.target.set(fc[0], yC, fc[1]);
      if (k >= 1) end(); };
  }
}
