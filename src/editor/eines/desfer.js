// @ts-nocheck — part de l'editor portat del prototip v13.5. E és l'estat compartit de l'editor;
// les peces comunes són a comu.js. L'ordre d'execució el marca el número de cada pas (línia original).
import {THREE, OrbitControls, TessellateModifier, polygonClipping, History, exportJSON, exportFileName, parseImport,
  $, PKIND, fmt, CLEAR, KEY, KEY_T, KEY_W, KEY_L, inPoly, areaOf, centroid, msg, tools, FS, onboarding, load, store,
  S, HALF, STEP, N, H, heightN} from '../comu.js';

export default function (E) {
  E.applySnap = applySnap;
  return [
    [2093, () => {
  // ---- deshacer / rehacer de toda la finca (hasta 15 pasos)
  E.UKEYS = [KEY_L, KEY_W, KEY_T, E.KEY_P, E.KEY_Z, E.KEY_M, KEY];
  // instantànies del model (src/core/history.ts); desfer també desfà la història de l'element
  E.UH = new History(FS.snapshot(), 15);
  E.uT = null; E.uBusy = false;
  E.updU = () => { $('gUndo').disabled = !E.UH.canUndo; $('gRedo').disabled = !E.UH.canRedo; };
  FS.onChange(k => { if (E.uBusy || !E.UKEYS.includes(k)) return; clearTimeout(E.uT); E.uT = setTimeout(() => { if (E.UH.push(FS.snapshot())) E.updU(); }, 350); });
  E.undoG = () => { if (E.sess) return; clearTimeout(E.uT); const s = E.UH.undo(); if (s == null) return; E.applySnap(s); E.updU(); E.showHint('Deshecho.', 1500); };
  E.redoG = () => { if (E.sess) return; const s = E.UH.redo(); if (s == null) return; E.applySnap(s); E.updU(); E.showHint('Rehecho.', 1500); };
  $('gUndo').onclick = E.undoG;
  $('gRedo').onclick = E.redoG;
  addEventListener('keydown', e => { if (E.sess || /INPUT|TEXTAREA/.test(document.activeElement.tagName)) return; if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') { e.preventDefault(); e.shiftKey ? E.redoG() : E.undoG(); } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'y') { e.preventDefault(); E.redoG(); } });
  document.head.insertAdjacentHTML('beforeend', '<style>.db.hU{font-size:22px;font-weight:700}.db.hU:disabled{opacity:.4;cursor:default}body.playmode .db.hU{display:none}</style>');
    }],
  ];

  function applySnap(s) { E.uBusy = true; const oldRing = JSON.stringify(load(KEY_L, null));
    FS.restore(s);
    const L = (k, d) => load(k, d);
    if (JSON.stringify(load(KEY_L, null)) !== oldRing) { const r = L(KEY_L, null) || E.catRing; E.fincaRing.length = 0; r.forEach(q => E.fincaRing.push([...q])); E.buildFine(); }
    E.walls = L(KEY_W, []); E.props = L(KEY_T, []);
    E.paths.forEach(q => { const o = E.pObjs.get(q.id); if (o) { E.pLayer.remove(o); E.disposeObj(o); } E.pObjs.delete(q.id); E.delLabel('p' + q.id); }); E.paths = L(E.KEY_P, []);
    E.zones.forEach(E.dropZone); E.zones = L(E.KEY_Z, []).filter(z => z && Array.isArray(z.ring) && z.ring.length >= 3);
    E.marks.forEach(E.dropMark); E.marks = L(E.KEY_M, []); E.marks.forEach(m => { m._y = null; });
    E.beds.slice().forEach(b => E.removeBed(b.id)); FS.restore(s); E.beds = L(KEY, []);
    E.reAll(); E.marks.forEach(E.buildMark); E.renderLegend(); E.uBusy = false; }
}
