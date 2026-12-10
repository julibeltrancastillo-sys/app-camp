// @ts-nocheck — part de l'editor portat del prototip v13.5. E és l'estat compartit de l'editor;
// les peces comunes són a comu.js. L'ordre d'execució el marca el número de cada pas (línia original).
import {THREE, OrbitControls, TessellateModifier, polygonClipping, History, exportJSON, exportFileName, parseImport,
  $, PKIND, fmt, CLEAR, KEY, KEY_T, KEY_W, KEY_L, inPoly, areaOf, centroid, msg, tools, FS, onboarding, load, store,
  S, HALF, STEP, N, H, heightN} from '../comu.js';

export default function (E) {
  E.renderLegend = renderLegend; E.placeLegend = placeLegend;
  return [
    [1424, () => {
  // ---- llegenda: tot el que hi ha, a un clic
  E.hex = c => '#' + c.toString(16).padStart(6, '0');
  E.V11 = false; E.V12 = false; E.V13 = false; E.marks = []; E.rectA = null;
  E.CATCOL = {arbol:'#4d7a33', lugar:'#5d7488', agua:'#3d86c6'};
    }],
    [2213, () => {
  // ---- al acabar la guía, la leyenda (capas) se queda a la izquierda
  document.body.insertAdjacentHTML('beforeend', '<aside id="legL" class="card"><div class="ttl">Leyenda</div></aside>');
  window.__f3d = {marksInScene:() => ({marks:E.marks.length, objs:E.mObjs.size, kids:Object.values(E.mG).map(g => g.children.length)}), ring:() => E.fincaRing.map(q => [...q]), nameDlg:() => E.openNameDlg(), st:() => ({mode: E.mode, sess:!!E.sess, light:!!(E.sess && E.sess.light), ctl:E.controls.enabled, anim:!!E.anim, dock:[...document.querySelectorAll("#dock .db")].map(b => b.disabled ? 1 : 0).join("")})};
  E.V13 = true;
  E.placeLegend();
  E.renderLegend();
    }],
  ];

  function renderLegend() {
    if (!E.V11) return; if (E.V13) E.v13Refresh();
    E.gapList = [];
    const tr = (k, id) => `<button class="ico del" data-del="${k}:${id}" aria-label="Borrar" title="Borrar"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v6M14 11v6"/></svg></button>`;
    const row = (k, id, col, name, extra, del=true) => `<div class="lay"><button class="li" data-k="${k}:${id}"><i class="dot" style="background:${col}"></i><b>${E.esc(name)}</b><span>${extra}</span></button>${del ? tr(k, id) : ''}</div>`;
    const eye = (l, n) => `<button class="eye" data-l="${l}" aria-pressed="${!E.HID[l]}" aria-label="${E.HID[l] ? 'Mostrar' : 'Ocultar'} ${n}">${E.HID[l] ? 'mostrar' : 'ocultar'}</button>`;
    const none = t => `<p class="empty">${t}</p>`;
    const cult = E.zones.filter(z => z.kind !== 'agua'), agua = E.zones.filter(z => z.kind === 'agua');
    const mk = c => E.marks.filter(m => m.cat === c), mrow = m => row('m', m.id, E.CATCOL[m.cat], m.name, m.shape === 'rect' ? fmt(areaOf(m.pts), 0) + ' m²' : m.pts.length > 1 ? fmt(m.pts.reduce((a, q, i) => i ? a + Math.hypot(q[0] - m.pts[i-1][0], q[1] - m.pts[i-1][1]) : 0, 0), 0) + ' m' : (m.type !== m.name.replace(/ \d+$/, '') ? m.type : ''));
    const zx = z => fmt(areaOf(z.ring), 0) + ' m²' + (z.kind === 'agua' ? '' : ' · ' + ({herbaceos:'herbáceos', lenosos:'leñosos', ganaderia:'ganadería'}[z.tipo] || 'zona') + (z.cub ? ' · cubierta' : ''));
    const GR = [['todo', 'Todo'], ['terreno', 'Terreno'], ['cultivos', 'Cultivos'], ['arboles', 'Árboles'], ['lugares', 'Lugares'], ['agua', 'Agua']];
    let h = `<div class="lhead"><b>Capas</b><button class="fchip" id="lAll" title="Volver a mostrar todo lo oculto y quitar el filtro">Mostrar todo</button></div>`
      + `<div class="lbody"><details class="lhelp"><summary>¿Qué es esto?</summary><p>Todo lo que hay en tu finca. Toca un nombre para ir a él y ver su ficha. «ocultar» lo esconde del mapa sin borrarlo; la papelera sí lo borra.</p></details>`
      + `<div class="lchips" role="group" aria-label="Filtrar">${GR.map(([k, n]) => `<button class="fchip" data-g="${k}" aria-pressed="${(E.legF || 'todo') === k}">${n}</button>`).join('')}</div>`;
    h += `<section data-g="terreno"><h3>Terreno</h3>` + row('f', '', '#ff8a3d', 'Límite de la finca', Math.round(areaOf(E.fincaRing)).toLocaleString('es-ES') + ' m²', false);
    h += `<h4>Bancales (${E.faces.length})</h4>` + (E.faces.length ? E.faces.map(t => row('t', t.id, t.mode === 'natural' ? '#93a96f' : '#b9a88a', t.name, (t.mode === 'natural' ? 'natural · ' : t.mode === 'incl' ? 'inclinado · ' : 'llano · ') + Math.round(areaOf(t.ring)) + ' m²', E.faces.length > 1)).join('') : none('Pon muros para dividir la finca en bancales.'));
    if (E.walls.length) h += `<h4>Líneas de bancal (${E.walls.length})</h4>` + E.walls.map((w, i) => row('w', i, '#8b7a62', 'Línea ' + (i + 1), fmt(w.pts.reduce((a, q, k) => k ? a + Math.hypot(q[0] - w.pts[k-1][0], q[1] - w.pts[k-1][1]) : 0, 0), 0) + ' m')).join('');
    h += `<h4>Caminos (${E.paths.length})${eye('p', 'caminos')}</h4>` + (E.paths.length ? E.paths.map(q => row('p', q.id, '#d9c7a0', q.name, fmt(E.pathPlan(q).len, 0) + ' m')).join('') : none('Ninguno todavía.'));
    h += `</section><section data-g="cultivos"><h3>Cultivos (${cult.length + E.beds.length})${eye('z', 'zonas')}</h3>` + (cult.length ? cult.map(z => row('z', z.id, z.color, z.name, zx(z))).join('') : none('Ninguna zona de cultivo todavía.'));
    if (E.beds.length) h += E.beds.map(b => row('b', b.id, '#6b4a30', b.name, Math.round(b.L*b.W) + ' m²')).join('');
    h += `</section><section data-g="arboles"><h3>Árboles (${mk('arbol').length})${eye('A', 'árboles')}</h3>` + (mk('arbol').length ? mk('arbol').map(mrow).join('') : none('Ninguno todavía.'));
    h += `</section><section data-g="lugares"><h3>Lugares (${mk('lugar').length})${eye('L', 'lugares')}</h3>` + (mk('lugar').length ? mk('lugar').map(mrow).join('') : none('Ninguno todavía.'));
    h += `</section><section data-g="agua"><h3>Agua (${mk('agua').length + agua.length})${eye('W', 'agua')}</h3>` + (mk('agua').length + agua.length ? mk('agua').map(mrow).join('') + agua.map(z => row('z', z.id, z.color, z.name, zx(z))).join('') : none('Ninguna todavía.'));
    h += '</section></div>';
    $('legend').innerHTML = h; $('legend').classList.toggle('collapsed', !!E.legMin);
    const applyF = () => { const f = E.legF || 'todo'; $('legend').querySelectorAll('section[data-g]').forEach(x => { x.hidden = f !== 'todo' && x.dataset.g !== f; });
      $('legend').querySelectorAll('.fchip').forEach(c => c.setAttribute('aria-pressed', String(c.dataset.g === f))); };
    $('legend').querySelectorAll('.fchip').forEach(c => c.onclick = () => { E.legF = c.dataset.g; applyF(); }); applyF();
    $('lAll').onclick = () => { E.HID = {}; E.legF = 'todo'; E.legC = {}; E.applyHid(); E.renderLegend(); };
    E.legC = E.legC || {};   // cada apartado se pliega con su flecha (como en una hoja de cálculo)
    $('legend').querySelectorAll('section[data-g]').forEach(x => { const g = x.dataset.g, h3 = x.querySelector('h3'); if (!h3) return;
      h3.insertAdjacentHTML('afterbegin', `<button class="car" aria-label="Plegar o desplegar" aria-expanded="${!E.legC[g]}">${E.legC[g] ? '▸' : '▾'}</button>`);
      x.classList.toggle('folded', !!E.legC[g]);
      h3.querySelector('.car').onclick = ev => { ev.stopPropagation(); E.legC[g] = !E.legC[g]; E.renderLegend(); }; });
    $('legend').querySelectorAll('.eye').forEach(e => e.onclick = ev => { ev.stopPropagation(); E.HID[e.dataset.l] = !E.HID[e.dataset.l]; E.applyHid(); E.renderLegend(); });
    $('legend').querySelectorAll('[data-del]').forEach(b => b.onclick = ev => { ev.stopPropagation(); if (E.sess) return; const [k, id] = b.dataset.del.split(':');
      if (k === 't') { const t = E.faces.find(x => x.id === id); if (t) E.removeBancal(t); return; }
      const it = k === 'w' ? E.walls[+id] : k === 'm' ? E.marks.find(x => x.id === id) : k === 'z' ? E.zones.find(x => x.id === id) : k === 'p' ? E.paths.find(x => x.id === id) : E.beds.find(x => x.id === id); if (it) E.delItem(k, it); });
    $('legend').querySelectorAll('.li').forEach(b => b.onclick = () => { if (E.sess) return; E.closePops(); const [k, id] = b.dataset.k.split(':');
      if (k === 't') { const t = E.faces.find(x => x.id === id); E.focusOn(centroid(t.ring), Math.sqrt(areaOf(t.ring))); E.showTerrace(t); }
      else if (k === 'p') { const q = E.paths.find(x => x.id === id); E.focusOn(centroid(q.pts), E.pathPlan(q).len/2); E.showPath(q); }
      else if (k === 'z') { const z = E.zones.find(x => x.id === id); E.focusOn(centroid(z.ring), Math.sqrt(areaOf(z.ring))); E.showZone(z); }
      else if (k === 'b') { const bd = E.beds.find(x => x.id === id); E.focusOn([bd.x, bd.z], Math.max(bd.L, bd.W)); E.showBed(bd); }
      else if (k === 'w') { const w = E.walls[+id]; E.focusOn(centroid(w.pts), 20); }
      else if (k === 'm') { const m = E.marks.find(x => x.id === id); E.focusOn(m.pts.length > 1 ? centroid(m.pts) : m.pts[0], 18); }
      else { E.focusOn(centroid(E.fincaRing), E.ext); E.showParcel(); } });
    if (typeof E.renderGuide === 'function') E.renderGuide();
  }

  function placeLegend() { const off = E.G.off; document.body.classList.toggle('legleft', off); (off ? $('legL') : $('capPop')).appendChild($('legend')); if (!$('capNote')) $('capPop').insertAdjacentHTML('afterbegin', '<p class="note" id="capNote">La lista está a la izquierda.</p>'); $('capNote').style.display = off ? '' : 'none'; }
}
