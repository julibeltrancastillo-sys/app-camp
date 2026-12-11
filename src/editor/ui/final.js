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
    const cta = () => { let b = $('gestCta'); if (!b) { b = document.createElement('div'); b.id = 'gestCta'; document.body.appendChild(b); }
      b.innerHTML = '<button class="btn pri" id="gestGo">Empieza a gestionar ya</button><button class="pX2" id="gestNo" aria-label="Cerrar" title="Cerrar">×</button>'; b.hidden = false;
      $('gestGo').onclick = () => { b.hidden = true; $('modeGest').click(); }; $('gestNo').onclick = () => { b.hidden = true; }; };
    const done = () => { cta(); E.showToast(`«${name}» guardada. Ahora empieza la gestión: lo que se hace en cada bancal, mes a mes. Puedes volver a editar la finca cuando quieras.`); };
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) { E.flyTo(E.dronePose(), 1); done(); return; }
    const fc = centroid(E.fincaRing), R0 = Math.max(20, ...E.fincaRing.map(([x, z]) => Math.hypot(x - fc[0], z - fc[1]))), yC = E.heightAt(fc[0], fc[1]);
    // qué brota, por fases: primero los espacios (zonas de cultivo y agua, una a una), luego edificios, árboles y lo demás
    const zl = [...E.zObjs.values()];
    const items = [...zl.map((o, i) => ({o, y0:o.position.y, at:500 + i*450, drop:2.2})), ...[...E.mObjs.values(), ...E.xGroup.children].map(o => { const b = new THREE.Box3().setFromObject(o), c = b.getCenter(new THREE.Vector3());
      return {o, y0:o.position.y, at:700 + zl.length*450 + Math.hypot(c.x - fc[0], c.z - fc[1])/R0*1800, drop:Math.min(12, (b.max.y - b.min.y) + 1.5)}; })];
    items.forEach(it => { it.o.position.y = it.y0 - it.drop; });
    // título
    const tt = document.createElement('div'); tt.id = 'celeb'; tt.innerHTML = `<small>Tu finca</small><b>${E.esc(name)}</b>`; document.body.append(tt); requestAnimationFrame(() => tt.classList.add('on'));
    const T = Math.max(7000, 2600 + items.reduce((m, it) => Math.max(m, it.at), 0)), GROW = 4200, t1 = performance.now(), a0 = Math.atan2(E.camera.position.z - fc[1], E.camera.position.x - fc[0]);
    const easeB = k => { const c = 1.6; k = Math.min(1, Math.max(0, k)); return 1 + (c + 1)*(k - 1)**3 + c*(k - 1)**2; };
    let ended = false;
    const end = () => { if (ended) return; ended = true; items.forEach(it => { it.o.position.y = it.y0; });       tt.classList.remove('on'); setTimeout(() => tt.remove(), 800); removeEventListener('pointerdown', skip, true); removeEventListener('keydown', skip, true); E.anim = null; E.flyTo(E.dronePose(), 1600, done); };
    const skip = () => end(); addEventListener('pointerdown', skip, true); addEventListener('keydown', skip, true);
    E.controls.enabled = false;
    E.anim = now => { const t = now - t1, k = Math.min(1, t/T);
      items.forEach(it => { const kk = easeB((t - it.at)/800); it.o.position.y = it.y0 - it.drop*(1 - kk); });
      // vuelta de cámara: baja y gira ~200° alrededor de la finca
      const e = k < .5 ? 2*k*k : 1 - (-2*k + 2)**2/2, ang = a0 + e*Math.PI*1.1, dist = R0*(3.2 - 1.2*Math.sin(k*Math.PI)), hgt = R0*(2.2 - 1.1*Math.sin(k*Math.PI));
      E.camera.position.set(fc[0] + Math.cos(ang)*dist, yC + hgt, fc[1] + Math.sin(ang)*dist); E.controls.target.set(fc[0], yC, fc[1]);
      if (k >= 1) end(); };
  }
}
