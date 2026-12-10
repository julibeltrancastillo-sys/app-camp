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
  $('wGo').onclick = () => { E.closeWelcome(); E.look(0); E.G.off = false; E.G.min = false; E.saveG(); E.renderGuide(); };
  $('wLater').onclick = () => { E.closeWelcome(); E.showHint('Cuando quieras, abre la guía «Construye tu primera finca». Arrastra para mover la vista.', 8000); };
  // al terminar la guía (o al omitirla), pasa sola al modo juego
  E.wasFin = E.G.fin;
  E.wasOff = E.G.off;
  E.checkFin = () => { if (E.G.off && !E.wasOff) { E.look(2); E.showToast('Ahora ves tu finca en modo juego. Puedes seguir editando cuando quieras.'); } E.wasOff = E.G.off; };
    }],
  ];

  // ---- bienvenida tras confirmar la finca: enseña el modo juego y deja la guía en satélite
  function welcome() {
    $('welcome').hidden = false; $('wLoad').hidden = false; $('wCard').hidden = true; document.body.classList.add('welc');
    setTimeout(() => { E.look(2); E.flyTo(E.dronePose(), 1600); setTimeout(() => { $('wLoad').hidden = true; $('wCard').hidden = false; }, 900); }, 700);
  }
}
