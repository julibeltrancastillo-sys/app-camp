// @ts-nocheck — part de l'editor portat del prototip v13.5. E és l'estat compartit de l'editor;
// les peces comunes són a comu.js. L'ordre d'execució el marca el número de cada pas (línia original).
import {THREE, OrbitControls, TessellateModifier, polygonClipping, History, exportJSON, exportFileName, parseImport,
  $, PKIND, fmt, CLEAR, KEY, KEY_T, KEY_W, KEY_L, inPoly, areaOf, centroid, msg, tools, FS, onboarding, load, store,
  S, HALF, STEP, N, H, heightN} from '../comu.js';

export default function (E) {
  E.setLabel = setLabel;
  return [
    [306, () => {
  // ---- etiquetes
  E.labels = new Map();
  E.delLabel = id => { E.labels.get(id)?.el.remove(); E.labels.delete(id); };
    }],
    [2065, () => {
  // ---- etiquetas: siempre solo lo importante (huertos, edificios, árboles); el resto al pasar el ratón
  E.hoverKey = null;
  E.lblOk = id => { if (id === E.hoverKey) return true; const c = id[0], rest = id.slice(1);
    if (c === 'z') { const z = E.zones.find(o => o.id === rest); return !!z && z.kind === 'cultivo'; }
    if (c === 'A') return true;
    if (c === 'L' || c === 'W') { const m = E.marks.find(o => o.id === rest); return !!m && m.shape === 'rect'; }
    return false; };
    }],
  ];

  function setLabel(id, text, posFn, cls='') { let l = E.labels.get(id); if (!l) { const el = document.createElement('div'); el.className = 'lab ' + cls; document.body.appendChild(el); l = {el}; E.labels.set(id, l); } l.el.textContent = text; l.pos = posFn; }
}
