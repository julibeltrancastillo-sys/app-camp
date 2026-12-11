// @ts-nocheck — part de l'editor portat del prototip v13.5. E és l'estat compartit de l'editor;
// les peces comunes són a comu.js. L'ordre d'execució el marca el número de cada pas (línia original).
import {THREE, OrbitControls, TessellateModifier, polygonClipping, History, exportJSON, exportFileName, parseImport,
  $, PKIND, fmt, CLEAR, KEY, KEY_T, KEY_W, KEY_L, inPoly, areaOf, centroid, msg, tools, FS, onboarding, load, store,
  S, HALF, STEP, N, H, heightN} from '../comu.js';

export default function (E) {
  E.setDock = setDock; E.dockSet = dockSet;
  return [
    [1649, () => {
  // ---- dock
  E.ico = {terr:'<path d="M2 19l6-9 4 5 3-4 7 8z"/><path d="M8 10l2-3"/>', zona:'<rect x="4" y="5" width="16" height="14" rx="2" stroke-dasharray="3 2.5"/><path d="M8 15c2-4 6-4 8 0"/>', borr:'<path d="M7 20h11"/><path d="M4.5 14.5l8-8a2 2 0 012.8 0l3.2 3.2a2 2 0 010 2.8L13 18H8z"/><path d="M9 10l5 5"/>',
    cap:'<path d="M12 3l9 5-9 5-9-5 9-5z"/><path d="M3 13l9 5 9-5"/>', vis:'<path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>', aj:'<circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M4.2 4.2l2.1 2.1M17.7 17.7l2.1 2.1M2 12h3M19 12h3M4.2 19.8l2.1-2.1M17.7 6.3l2.1-2.1"/>', ay:'<circle cx="12" cy="12" r="9"/><path d="M9.5 9.5a2.5 2.5 0 114 2c-1 .7-1.5 1.2-1.5 2.5"/><path d="M12 17h.01"/>',
    lim:'<path d="M4 6l6-2 8 3 2 9-7 4-8-3z" stroke-dasharray="3 2"/>', mur:'<path d="M3 17h18M3 13h18M6 13v4M12 13v4M18 13v4M9 9v4M15 9v4M3 9h18"/>', cam:'<path d="M7 21c0-6 10-6 10-12 0-3-2-5-4-6"/><path d="M11 21c0-4 8-5 8-11"/>', mod:'<path d="M4 20c3-8 6-8 8-4s5 3 8-6"/><circle cx="17" cy="6" r="2"/>',
    cul:'<path d="M12 21V11"/><path d="M12 11c0-4 3-6 7-6 0 4-3 6-7 6zM12 13c0-3-2-5-6-5 0 3 2 5 6 5z"/>', arb:'<circle cx="12" cy="9" r="6"/><path d="M12 15v6"/>', lug:'<path d="M12 21s-6-6-6-11a6 6 0 0112 0c0 5-6 11-6 11z"/><circle cx="12" cy="10" r="2"/>', agu:'<path d="M12 3s6 7 6 11a6 6 0 01-12 0c0-4 6-11 6-11z"/>'};
  E.sv = (k, w=1.9) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round">${E.ico[k]}</svg>`;
  E.TOOLS = {t:['Terreno · la forma de la finca', [['lim', 'Límite', 1, () => $('limit').click()], ['mur', 'Bancales', 2, () => $('addT').click()], ['cam', 'Camino', 3, () => $('addP').click()], ['mod', 'Modelar (avanzado)', 4, () => $('addM').click()]]],
    z:['Zonas · qué haces en la finca', [['cul', 'Zona de cultivo', 5, E.openCultivo], ['lug', 'Lugar', 7, () => E.openMark('lugar')], ['agu', 'Agua', 8, E.openAgua]]]};
  document.body.insertAdjacentHTML('beforeend', `
    <div id="tray" class="card" hidden><div id="trayT"></div><div id="tl"></div><div id="keys"></div></div>
    <div id="capPop" class="card pop"></div>
    <div id="viewPop" class="card pop"><div class="ttl" style="margin:0 2px 8px">Vista</div></div>
    <div id="ajPop" class="card pop"><div class="ttl" style="margin:0 2px 8px">Ajustes</div>
      <button class="btn ghost aj" id="ajTut">Ver la guía otra vez</button><button class="btn ghost aj" id="ajCopy">Copiar mis datos (JSON)</button><button class="btn ghost aj" id="ajDown">Descargar mis datos (JSON)</button><button class="btn ghost aj" id="ajImp">Importar datos (JSON)</button><input type="file" id="ajFile" accept="application/json,.json" hidden><button class="btn ghost aj" id="ajClear">Borrar todo lo dibujado</button><button class="btn ghost aj" id="ajReset">Reiniciar demo</button>
      <p class="note">Idioma: español · Català (próximamente) · Unidades: m, m², ha</p></div>
    <div id="helpPop" class="card pop"><div class="ttl" style="margin:0 2px 8px">Ayuda</div><div id="helpBody"></div></div>
    <nav id="dock" aria-label="Herramientas">
      <div class="dg"><button class="db" data-m="t" aria-pressed="false">${E.sv('terr')}<span>Terreno</span></button><button class="db" data-m="z" aria-pressed="false">${E.sv('zona')}<span>Zonas</span></button><button class="db" data-m="b" aria-pressed="false">${E.sv('borr')}<span>Borrar</span></button><button class="db sm hU" id="gUndo" disabled aria-label="Deshacer">↶<span>Deshacer</span></button><button class="db sm hU" id="gRedo" disabled aria-label="Rehacer">↷<span>Rehacer</span></button></div>
      <div class="dg"><button class="db sm" data-p="capPop">${E.sv('cap')}<span>Capas</span></button><button class="db sm" data-p="viewPop">${E.sv('vis')}<span>Vista</span></button><button class="db sm" data-p="ajPop">${E.sv('aj')}<span>Ajustes</span></button><button class="db sm" data-p="helpPop" id="dHelp">${E.sv('ay')}<span>Ayuda</span></button></div>
    </nav>
    <aside id="guide" class="card"></aside>`);
  $('viewPop').append(...[...$('view').querySelector('.vbody').children]);
  $('capPop').append($('legend'));
  E.dMode = null; E.delMode = false;
  E.closePops = () => { document.querySelectorAll('.pop:not(.pinned)').forEach(q => q.classList.remove('on')); document.querySelectorAll('.db[data-p]').forEach(q => q.setAttribute('aria-pressed', String(!!$(q.dataset.p)?.classList.contains('pinned')))); };
  document.querySelectorAll('.db[data-m]').forEach(x => x.onclick = () => { if (E.sess) { if (!E.sess.light) return; E.closeLight(); } E.setDock(x.dataset.m); });
  document.querySelectorAll('.db[data-p]').forEach(x => x.onclick = () => { const p = $(x.dataset.p), on = !p.classList.contains('on'); E.closePops(); if (E.dMode) E.setDock(E.dMode); p.classList.toggle('on', on); x.setAttribute('aria-pressed', String(on)); if (on && p.id === 'helpPop') E.renderHelp(); });
  // cada desplegable tiene su ×, y se cierra al tocar fuera
  document.querySelectorAll('.pop').forEach(p => p.insertAdjacentHTML('afterbegin', '<button class="pX" aria-label="Cerrar" title="Cerrar">×</button>'));
  document.querySelectorAll('.pop .pX').forEach(b => b.onclick = () => { const p = b.closest('.pop'); p.classList.remove('pinned', 'on'); E.closePops(); });
  // Capas se puede fijar (📌 no se cierra al tocar fuera) y mover arrastrando su título
  $('capPop').insertAdjacentHTML('afterbegin', '<button class="pPin" id="capPin" aria-pressed="false" aria-label="Fijar" title="Fijar: no se cierra al tocar fuera">📌</button>');
  $('capPin').onclick = () => { const on = !$('capPop').classList.contains('pinned'); $('capPop').classList.toggle('pinned', on); $('capPin').setAttribute('aria-pressed', String(on)); };
  { let dr = null; $('capPop').addEventListener('pointerdown', e => { if (!e.target.closest('.lhead b, .ttl')) return; const r = $('capPop').getBoundingClientRect(); dr = {dx:e.clientX - r.left, dy:e.clientY - r.top}; $('capPop').setPointerCapture(e.pointerId); });
    $('capPop').addEventListener('pointermove', e => { if (!dr) return; const p = $('capPop'); p.style.left = Math.max(0, Math.min(innerWidth - 120, e.clientX - dr.dx)) + 'px'; p.style.top = Math.max(0, Math.min(innerHeight - 60, e.clientY - dr.dy)) + 'px'; p.style.right = 'auto'; p.style.bottom = 'auto'; });
    $('capPop').addEventListener('pointerup', () => { dr = null; }); }
  document.addEventListener('pointerdown', e => { if (!document.querySelector('.pop.on')) return; if (e.target.closest('.pop, .db[data-p], #toast')) return; E.closePops(); }, true);
  // controles: una sola fuente para la ayuda y para el mensaje central
  const row = (a, b) => `<div class="crow"><span>${a}</span><b>${b}</b></div>`;
  E.controlsHTML = () => `<div class="cgrid">
      <section class="cc"><h5>Moverte por el mapa</h5>${row('Mover la vista', '<kbd>Arrastrar</kbd>')}${row('Girar e inclinar', '<kbd>Clic der.</kbd> + arrastrar')}${row('Acercar', '<kbd>Rueda</kbd>')}</section>
      <section class="cc"><h5>Dibujar y colocar</h5>${row('Poner un punto o elemento', '<kbd>Clic</kbd>')}${row('Cerrar una línea o zona', '<kbd>Doble clic</kbd>')}${row('Mover algo', 'arrastra su <kbd>✥</kbd>')}</section>
      <section class="cc"><h5>Cancelar y corregir</h5>${row('Cancelar lo que haces', '<kbd>Esc</kbd> o <kbd>Clic der.</kbd>')}${row('Cerrar la herramienta', 'la <kbd>×</kbd>')}${row('Deshacer', '<kbd>Ctrl</kbd> + <kbd>Z</kbd>')}</section>
      <section class="cc"><h5>En el móvil</h5>${row('Mover la vista', '1 dedo')}${row('Girar, inclinar, acercar', '2 dedos')}${row('Poner o elegir', 'tocar')}</section></div>`;
  E.buttonsHTML = () => `<div class="cbl">${[['Terreno', 'forma de la finca: límite, bancales, caminos'], ['Zonas', 'cultivos, árboles, lugares y agua'], ['Borrar', 'toca algo para quitarlo'], ['Capas', 'qué se ve y lista de todo'], ['Vista', 'mostrar u ocultar información'], ['Ajustes', 'copias, exportar y empezar de cero']].map(([a, b]) => `<div><b>${a}</b><span>${b}</span></div>`).join('')}</div>`;
  E.renderHelp = () => { const n = E.REQ().filter(E.resolved).length, tot = E.REQ().length, pc = Math.round(100 * n / tot);
    $('helpBody').innerHTML = `<details class="hd"><summary>Guía «Construye tu primera finca»</summary><div class="hrow"><div><b>${n} de ${tot} pasos · ${pc} %${E.G.fin ? ' · terminada' : ''}</b><div class="hbar"><i style="width:${pc}%"></i></div></div><button class="btn sm pri" id="hGuide">${E.G.off ? 'Abrir' : 'Ver'}</button></div>
        <div class="hrow"><div><b>Modo ${E.G.mode === 'rapido' ? 'rápido' : 'flexible'}</b><span class="note" style="display:block">${E.G.mode === 'rapido' ? 'La guía solo pide límite, bancales y zonas de cultivo.' : 'La guía incluye caminos, lugares y agua.'}</span></div><button class="btn sm" id="hMode">Pasar a ${E.G.mode === 'rapido' ? 'flexible' : 'rápido'}</button></div>
        <button class="btn ghost aj" id="hTut">Ver la guía otra vez desde el principio</button></details>
      <details class="hd"><summary>Muros de un bancal</summary><p class="note" style="margin:4px 0 8px">Cómo cambiar un bancal de talud a muro de piedra.</p><button class="btn pri aj" id="hMuros">Ver cómo se hace</button></details>
      <details class="hd"><summary>Controles</summary><p class="note" style="margin:4px 0 8px">Cómo se maneja el mapa y qué hace cada botón.</p><button class="btn pri aj" id="hCtrl">Ver los controles</button></details>`;
    $('hMode').onclick = () => { E.setMode(E.G.mode === 'rapido' ? 'flexible' : 'rapido'); E.renderGuide(); E.renderHelp(); E.showHint('Guía en modo ' + (E.G.mode === 'rapido' ? 'rápido' : 'flexible') + '.', 3000); };
    $('hCtrl').onclick = () => { E.closePops(); E.showControls(); };
    $('hMuros').onclick = () => { E.closePops(); E.tipMuros(E.faces.length > 1 ? E.faces.slice(1) : null, true); };
    $('hGuide').onclick = () => { E.G.off = false; E.G.min = false; E.saveG(); E.renderGuide(); E.closePops(); };
    $('hTut').onclick = () => { E.G.off = false; E.G.min = false; E.G.skip = []; E.saveG(); E.renderGuide(); E.closePops(); }; };
  $('ajTut').onclick = () => { E.G.off = false; E.G.skip = []; E.saveG(); E.renderGuide(); E.closePops(); };
  $('ajReset').onclick = () => { E.closePops(); $('rst').hidden = false; };
  $('ajClear').onclick = () => { E.closePops(); $('clr').hidden = false; };
  // exportació: el document del model (src/model/export.ts), amb dates i història
  $('ajCopy').onclick = async () => { E.closePops();
    try { await navigator.clipboard.writeText(exportJSON(FS.doc)); E.showToast('Datos copiados. Pégalos en un archivo para guardarlos.'); } catch { E.showToast('No se ha podido copiar en este navegador.'); } };
  $('ajDown').onclick = () => { E.closePops(); const a = document.createElement('a'), url = URL.createObjectURL(new Blob([exportJSON(FS.doc)], {type:'application/json'}));
    a.href = url; a.download = exportFileName(FS.doc); document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 1000); E.showToast('Archivo descargado.'); };
  $('ajImp').onclick = () => { E.closePops(); $('ajFile').value = ''; $('ajFile').click(); };
  $('ajFile').onchange = async () => { const f = $('ajFile').files[0]; if (!f) return;
    try { const d = parseImport(await f.text()); FS.replaceAll(d); E.showToast('Datos importados. Recargando…'); setTimeout(() => location.reload(), 900); }
    catch (e) { E.showToast(e.message || 'No se ha podido importar.'); } };
  addEventListener('keydown', e => { if (e.key === 'Escape' && !E.sess) { if (E.dMode) E.setDock(E.dMode); E.closePops(); } });
  E.lockDock = on => document.querySelectorAll('#dock .db[data-m]').forEach(b => b.disabled = on);
    }],
  ];

  function setDock(m) { E.dockSet(m); E.renderCoach(); if (!E.delMode) E.delHover(null); }

  function dockSet(m) {
    E.closePops(); E.dMode = E.dMode === m ? null : m; E.delMode = E.dMode === 'b'; document.body.classList.toggle('delmode', E.delMode);
    document.querySelectorAll('.db[data-m]').forEach(x => x.setAttribute('aria-pressed', String(x.dataset.m === E.dMode)));
    $('tray').hidden = !E.dMode; if (!E.dMode) return;
    if (E.dMode === 'b') { $('trayT').textContent = 'Borrar · toca lo que quieras quitar'; $('tl').innerHTML = '<p class="note" style="max-width:340px;margin:2px 4px">Toca una línea de bancal, un camino, una zona, un árbol o un lugar y se borra. Si te equivocas, «Deshacer». El límite y los bancales no se borran.</p>'; $('keys').innerHTML = '<span><kbd>Esc</kbd> salir de borrar</span>'; return; }
    const [t, list] = E.TOOLS[E.dMode], cur = E.G.off ? null : E.curStep();
    $('trayT').textContent = t;
    $('tl').innerHTML = list.map(([k, n, st]) => `<button class="tile${cur && cur.n === st ? ' hl' : ''}" data-st="${st}">${E.sv(k, 1.8)}<span>${n}</span></button>`).join('');
    $('keys').innerHTML = E.dMode === 't' ? '<span><kbd>Clic</kbd> poner punto</span><span><kbd>Doble clic</kbd> terminar</span><span><kbd>Esc</kbd> cancelar</span>' : '<span><kbd>Clic</kbd> colocar</span><span><kbd>Esc</kbd> cancelar</span>';
    $('tl').querySelectorAll('.tile').forEach(b => b.onclick = () => { const it = list.find(x => x[2] === +b.dataset.st); E.closePops();
      const was = b.classList.contains('on'); if (E.sess && E.sess.light) { E.KEEPTRAY = true; E.closeLight(); E.KEEPTRAY = false; } if (was) return; it[3](); if (E.sess && E.sess.light) b.classList.add('on'); });
  }
}
