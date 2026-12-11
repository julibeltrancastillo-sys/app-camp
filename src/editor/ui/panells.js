// @ts-nocheck — part de l'editor portat del prototip v13.5. E és l'estat compartit de l'editor;
// les peces comunes són a comu.js. L'ordre d'execució el marca el número de cada pas (línia original).
import {THREE, OrbitControls, TessellateModifier, polygonClipping, History, exportJSON, exportFileName, parseImport,
  $, PKIND, fmt, CLEAR, KEY, KEY_T, KEY_W, KEY_L, inPoly, areaOf, centroid, msg, tools, FS, onboarding, load, store,
  S, HALF, STEP, N, H, heightN} from '../comu.js';

export default function (E) {
  return [
    [1537, () => {
  // ---- paneles nuevos
  E.panelHTML = `
  <div id="cpanel" class="panel card"><h2>Nueva zona de cultivo</h2><p class="sub">Marca todas las zonas que quieras planificar y llevar al día: puedes hacer tantas como quieras.</p>
    <div class="cRow"><div class="seg" role="group" style="flex-wrap:wrap"><button class="btn" id="cH" aria-pressed="true">Herbáceos</button><button class="btn" id="cL" aria-pressed="false">Leñosos</button><button class="btn" id="cG" aria-pressed="false">Ganadería</button></div>
    <label class="chk"><input type="checkbox" id="cCub"> Invernadero o túnel</label></div>
    <p class="note" id="cNote"></p>
    <div class="pick3"><button class="btn ghost" id="cDraw">Dibujarla</button><button class="btn ghost" id="cBancal">Todo un bancal</button><button class="btn ghost" id="cFinca">Toda la finca</button><button class="btn ghost" id="cArb">Planta individual</button></div>
    <p class="note lpHide">¿Árboles repartidos por toda la finca? Crea una zona de Leñosos con «Toda la finca» o «Todo un bancal». Después solo tendrás que marcar dónde está cada árbol.</p>
    </div>
  <div id="apanel" class="panel card"><h2>Agua</h2><p class="sub">Marca por dónde pasa y dónde se guarda el agua. El riego de cada cultivo se configurará más adelante, dentro de las zonas de cultivo.</p>
    <div class="pick2"><button class="btn ghost" id="aRio">Río<small>línea ancha</small></button><button class="btn ghost" id="aPis">Piscina<small>zona</small></button><button class="btn ghost" id="aAce">Acequia<small>línea</small></button><button class="btn ghost" id="aDep">Depósito<small>punto</small></button><button class="btn ghost" id="aBal">Balsa<small>zona</small></button><button class="btn ghost" id="aOtr">Otro punto de agua<small>fuente, aljibe…</small></button><button class="btn ghost" id="aRie" disabled title="Próximamente">Regadío<small>próximamente</small></button></div>
    <p class="note" id="aNote"></p></div>
  <div id="kpanel" class="panel card"><h2 id="kTitle">Nuevo lugar</h2><p class="sub" id="kSub"></p>
    <div class="combo"><input id="kQ" autocomplete="off" role="combobox" aria-expanded="false" aria-controls="kSug" aria-label="¿Qué quieres marcar?"><ul id="kSug" role="listbox" hidden></ul></div>
    <div id="kWr" hidden><div class="lbl">Ancho del río: <b id="kWv">3</b> m</div><input type="range" id="kW" min="1" max="15" step="0.5" value="3"></div>
    <p class="note" id="kNote"></p><button class="btn pri" id="kDone" hidden style="width:100%;margin-top:8px">Terminar esta línea</button></div>`;
  document.body.insertAdjacentHTML('beforeend', E.panelHTML);
  document.body.insertAdjacentHTML('beforeend', `<div id="mkpanel" class="panel card"><h2 id="mkTitle"></h2><p class="sub" id="mkSub"></p>
    <div id="mkWr" hidden><div class="lbl">Ancho del río: <b id="mkWv">3</b> m</div><input type="range" id="mkW" min="1" max="15" step="0.5" value="3"></div>
    <div class="row" id="mkRot"><button class="btn ghost" id="mkL">↺ Girar</button><button class="btn ghost" id="mkR">Girar ↻</button></div>
    <div class="row"><button class="btn ghost" id="mkDel">Borrar</button><button class="btn pri" id="mkOk">Hecho</button></div></div>`);
  E.PANELS.push('cpanel', 'apanel', 'kpanel', 'mkpanel');
  $('mkOk').onclick = () => E.sess && E.sess.save && E.sess.save();
  $('mkL').onclick = () => { const m = E.sess && E.marks.find(o => o.pts === E.sess.ring()); if (m) E.rotMark(m, -Math.PI/12); };
  $('mkR').onclick = () => { const m = E.sess && E.marks.find(o => o.pts === E.sess.ring()); if (m) E.rotMark(m, Math.PI/12); };
  $('mkDel').onclick = () => { const m = E.sess && E.marks.find(o => o.pts === E.sess.ring()); if (!m) return; E.sess.save(); E.delItem('m', m); };
    }],
  ];
}
