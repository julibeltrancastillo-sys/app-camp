// @ts-nocheck — part de l'editor portat del prototip v13.5. E és l'estat compartit de l'editor;
// les peces comunes són a comu.js. L'ordre d'execució el marca el número de cada pas (línia original).
import {THREE, OrbitControls, TessellateModifier, polygonClipping, History, exportJSON, exportFileName, parseImport,
  $, PKIND, fmt, CLEAR, KEY, KEY_T, KEY_W, KEY_L, inPoly, areaOf, centroid, msg, tools, FS, onboarding, load, store,
  S, HALF, STEP, N, H, heightN} from '../comu.js';

export default function (E) {
  return [
    [1505, () => {
  // ---- avisos con «Deshacer»
  E.toast = document.createElement('div');
  E.toast.id = 'toast';
  E.toast.className = 'card';
  E.toast.innerHTML = '<span id="toastT"></span><button class="btn ghost sm" id="toastU">Deshacer</button>';
  document.body.appendChild(E.toast);
  E.toastTimer = null; E.undoFn = null;
  E.showToast = (t, undo) => { $('toastT').textContent = t; E.undoFn = undo; $('toastU').style.display = undo ? '' : 'none'; E.toast.classList.add('on'); clearTimeout(E.toastTimer); E.toastTimer = setTimeout(() => E.toast.classList.remove('on'), 4000); };
  $('toastU').onclick = () => { if (E.undoFn) E.undoFn(); E.undoFn = null; E.toast.classList.remove('on'); };
    }],
  ];
}
