// @ts-nocheck — part de l'editor portat del prototip v13.5. E és l'estat compartit de l'editor;
// les peces comunes són a comu.js. L'ordre d'execució el marca el número de cada pas (línia original).
import {THREE, OrbitControls, TessellateModifier, polygonClipping, History, exportJSON, exportFileName, parseImport,
  $, PKIND, fmt, CLEAR, KEY, KEY_T, KEY_W, KEY_L, inPoly, areaOf, centroid, msg, tools, FS, onboarding, load, store,
  S, HALF, STEP, N, H, heightN} from '../comu.js';

export default function (E) {
  E.welcome = welcome;
  return [
    [1830, () => {
  E.closeWelcome = () => { $('welcome').hidden = true; document.body.classList.remove('welc'); };
  // mensaje central con los controles (se puede volver a ver en Ayuda)
  E.showControls = after => { let d = $('ctrlDlg'); if (!d) { d = document.createElement('div'); d.id = 'ctrlDlg'; document.body.appendChild(d); }
    d.innerHTML = `<div class="cbox" role="dialog" aria-label="Controles"><button class="pX2" id="ctrlX" aria-label="Cerrar" title="Cerrar">×</button><h3>Controles</h3>${E.controlsHTML()}<h4>Botones de abajo</h4>${E.buttonsHTML()}<button class="btn pri" id="ctrlOk">Entendido</button></div>`;
    d.hidden = false; const close = () => { if (d.hidden) return; d.hidden = true; after && after(); };
    $('ctrlOk').onclick = close; $('ctrlX').onclick = close; d.onclick = e => { if (e.target === d) close(); }; };
  document.querySelectorAll('#wCard .wm').forEach(b => b.onclick = () => { E.setMode(b.dataset.mode); E.closeWelcome(); E.look(0); E.G.off = false; E.G.min = false; E.saveG(); E.renderGuide(); E.showControls(); });
  $('wLater').onclick = () => { E.closeWelcome(); E.showControls(() => E.showHint('Cuando quieras, abre la guía «Construye tu primera finca» desde «Ayuda».', 6000)); };
  // al terminar la guía (o al omitirla), pasa sola al modo juego
  if (localStorage.getItem('finca3d.tras-borrar')) { localStorage.removeItem('finca3d.tras-borrar'); setTimeout(welcome, 1200); }   // tras «Borrar todo» se vuelve al principio
  E.wasFin = E.G.fin;
  E.wasOff = E.G.off;
  E.checkFin = () => { if (E.G.off && !E.wasOff) { E.look(2); E.showToast('Ahora ves «Mi finca», tu dibujo limpio. Puedes seguir editando cuando quieras.'); } E.wasOff = E.G.off; };
    }],
  ];

  // ---- bienvenida tras confirmar la finca: enseña el modo juego y deja la guía en satélite
  function welcome() {
    $('welcome').hidden = false; $('wLoad').hidden = false; $('wCard').hidden = true; document.body.classList.add('welc');
    setTimeout(() => { E.look(2); E.flyTo(E.dronePose(), 1600); setTimeout(() => { $('wLoad').hidden = true; $('wCard').hidden = false; }, 900); }, 700);
  }
}
