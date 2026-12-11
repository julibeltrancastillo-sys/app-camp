// @ts-nocheck — part de l'editor portat del prototip v13.5. E és l'estat compartit de l'editor;
// les peces comunes són a comu.js. L'ordre d'execució el marca el número de cada pas (línia original).
import {THREE, OrbitControls, TessellateModifier, polygonClipping, History, exportJSON, exportFileName, parseImport,
  $, PKIND, fmt, CLEAR, KEY, KEY_T, KEY_W, KEY_L, inPoly, areaOf, centroid, msg, tools, FS, onboarding, load, store,
  S, HALF, STEP, N, H, heightN} from '../comu.js';

export default function (E) {
  E.renderGuide = renderGuide; E.startCoach = startCoach; E.renderCoach = renderCoach;
  return [
    [1703, () => {
  // ---- guía «Construye tu primera finca»
  E.STEPS = [
    {n:1, sec:'Terreno', t:'Marca todo tu terreno', m:'t', st:1, done:() => E.G.ok.includes(1) || FS.has(KEY_L), ok:'Ya está bien así',
      why:'Solo existe lo que queda dentro de la línea naranja. Cógelo todo: aparcamiento, acceso…', how:['Terreno › Límite', 'Arrastra los puntos naranjas', 'Guardar']},
    {n:2, sec:'Terreno', t:'Bancales', m:'t', st:2, done:() => E.walls.some(w => !w.open) || E.G.ok.includes(2), ok:'No tengo bancales',
      why:'Dibuja dónde cambia el nivel: lo que queda entre líneas es un bancal. Las alturas se ponen solas.', how:['Terreno › Bancales', 'Clic donde empieza el cambio de nivel y clics siguiendo la curva', 'Termina en el límite o en otra línea']},
    {n:3, sec:'Terreno', t:'Caminos', m:'t', st:3, done:() => E.paths.length > 0,
      why:'Por dónde pasas a pie o con el coche. Puedes hacer varios seguidos.', how:['Terreno › Camino', 'Elige sendero, coche o escaleras', 'Clic al inicio y al final']},
    {n:5, sec:'Zonas', t:'Zonas de cultivo', m:'z', st:5, done:() => E.zones.some(z => z.kind !== 'agua'),
      why:'Todas las zonas que quieras planificar y llevar al día: cada huerto, los frutales, los olivos, la viña…', how:['Zonas › Zona de cultivo', 'Elige el tipo', 'Dibújala, o coge un bancal o toda la finca. Los árboles importantes: «Árbol individual»'],
      more:'¿Árboles repartidos por toda la finca? Zona de Leñosos con «Toda la finca». El riego y los semilleros se configurarán más adelante, dentro de cada zona. Ganadería: próximamente.'},
    {n:7, sec:'Zonas', t:'Lugares', m:'z', st:7, done:() => E.marks.some(m => m.cat === 'lugar'),
      why:'La casa, la caseta, el aparcamiento, la bomba de agua, el compost…', how:['Zonas › Lugar', 'Escribe qué es', 'Toca dónde está']},
    {n:8, sec:'Zonas', t:'Agua', m:'z', st:8, done:() => E.marks.some(m => m.cat === 'agua') || E.zones.some(z => z.kind === 'agua'),
      why:'La acequia, el depósito, la balsa. El riego vendrá después, dentro de cada cultivo.', how:['Zonas › Agua', 'Elige qué es', 'Dibuja la línea o toca dónde está']},
    {n:9, sec:'Zonas', t:'Retocar el terreno', m:'t', st:4, opt:true, done:() => E.G.ok.includes(9), ok:'Ya está bien así',
      why:'Opcional: si el suelo de algún bancal o zona no queda bien, aquí lo perfilas con el pincel (aplanar, suavizar, subir o bajar).', how:['Terreno › Modelar', 'Elige pincel y pinta sobre el bancal', 'Hecho']}];
  // dos modos, una sola app: el rápido solo guía por límite, bancales y zonas de cultivo; el flexible, por todo
  E.STEPS_ALL = E.STEPS; E.MODES = {rapido:[1, 2, 5], flexible:null};
  E.setMode = m => { E.G.mode = m === 'rapido' ? 'rapido' : 'flexible'; E.STEPS = E.MODES[E.G.mode] ? E.STEPS_ALL.filter(s => E.MODES[E.G.mode].includes(s.n)) : E.STEPS_ALL; E.openStep = null; E.saveG(); };
  E.setMode(E.G.mode);
  E.REQ = () => E.STEPS.filter(s => !s.opt);
  E.resolved = s => s.done() || E.G.skip.includes(s.n);   // un paso saltado también deja acabar la guía
  E.curStep = () => E.STEPS.find(s => !s.done() && !E.G.skip.includes(s.n)) || null;
  E.openStep = null;
  // la guía se actualiza cada vez que cambia algo (renderLegend se llama tras cada cambio)
  E.V11 = true;
  E.renderGuide();
  // al empezar y acabar una edición: cerrar desplegables y bloquear el dock
  $('lSave').addEventListener('click', () => { if (!E.G.ok.includes(1)) { E.G.ok.push(1); E.saveG(); } E.renderGuide(); });
  // vista plegable
  E.setView = open => { $('view').classList.toggle('closed', !open); $('viewHead').setAttribute('aria-expanded', String(open)); $('viewArrow').textContent = open ? 'amagar' : 'mostrar'; store('finca3d.vista', open); };
  $('viewHead').onclick = () => E.setView($('view').classList.contains('closed'));
  E.setView(load('finca3d.vista', true) !== false);
  E.renderLegend();
    }],
    [1839, () => {
  // ---- «Enséñame»: resalta el botón que hay que tocar, paso a paso
  E.coach = null;
  E.bub = $('coachB');
  addEventListener('resize', () => E.renderCoach());
  E.V12 = true;
  addEventListener('keydown', e => { if (e.key === 'Escape' && E.coach && !E.sess) { E.coach = null; E.renderCoach(); } });
    }],
  ];

  function renderGuide() {
    const el = $('guide'); document.body.classList.toggle('guideoff', E.G.off); document.body.classList.toggle('finnamed', !!E.G.fin);
    if (E.G.off) { const nm = load('finca3d.v13.nombre', ''); el.innerHTML = `<div class="fRow"><button class="fName${nm ? '' : ' empty'}" id="fNameB" title="Cambiar el nombre de la finca">${nm ? E.esc(nm) : 'Ponle nombre a tu finca'}<i aria-hidden="true">✎</i></button>${nm ? '<button class="btn pri fGest" id="fGest" title="Vista previa de la gestión de la finca">Gestión</button>' : ''}</div>`;
      $('fNameB').onclick = () => E.openNameDlg(true); if ($('fGest')) $('fGest').onclick = () => E.openGest(); return; }
    const cur = E.curStep(), nd = E.REQ().filter(E.resolved).length; if (E.openStep == null && cur) E.openStep = cur.n;
    const isMin = E.G.min ?? true; el.classList.toggle('min', isMin);
    let h = `<button class="ghd" id="gHd" aria-expanded="${!isMin}"><b>Construye tu primera finca</b><span>${nd} de ${E.REQ().length}</span><i class="gmin">${isMin ? '▾' : '▴'}</i></button><button class="gX" id="gX" aria-label="Cerrar la guía" title="Cerrar la guía">×</button><div class="gbar"><i style="width:${nd/E.REQ().length*100}%"></i></div>${isMin ? '' : '<p class="gtip">Usa la foto satélite como guía: lo que queda es el dibujo. Aproximado es suficiente.</p>'}`
      + (isMin && cur ? `<div class="gnow"><span>Ahora: <b>${E.STEPS.indexOf(cur) + 1}. ${cur.t}</b><small>${cur.why}</small></span><button class="btn pri sm gg" data-n="${cur.n}">Enséñame</button><button class="btn ghost sm gnx" data-n="${cur.n}" title="Pasar al siguiente paso">Siguiente ›</button></div>` : '') + `<div class="gl">`;
    let sec = '';
    E.STEPS.forEach((s, ix) => { if (s.sec !== sec) { sec = s.sec; h += `<div class="gsec${s.n === 1 ? '' : ' z'}">${s.n === 1 ? '1 · Terreno' : '2 · Zonas'}</div>`; }
      const d = s.done(), sk = !d && E.G.skip.includes(s.n), now = cur && cur.n === s.n, op = E.openStep === s.n;
      h += `<div class="gm${d ? ' done' : ''}${now ? ' now' : ''}${op ? ' open' : ''}"><button class="gh" data-n="${s.n}" aria-expanded="${op}"><span class="st"></span><b>${ix + 1}. ${s.t}</b><small>${d ? 'Hecho' : sk ? 'Pendiente' : now ? 'Ahora' : s.opt ? 'Opcional' : ''}</small></button>
        <div class="gb"><p class="why">${s.why}</p><p class="how">${s.how.join(' <span>›</span> ')}</p>${s.more ? `<details class="more2"><summary>Más info</summary><p class="ex">${s.more}</p></details>` : ''}
        <div class="row"><button class="btn pri gg" data-n="${s.n}">${d ? 'Hacer otro' : 'Enséñame'}</button>${!d ? `<button class="btn ghost gs" data-n="${s.n}">${s.ok || (sk ? 'Volver a este paso' : 'Saltar')}</button>` : ''}</div></div></div>`; });
    const allDone = E.REQ().every(E.resolved);
    setTimeout(() => { const x = $('gX'); if (x) x.onclick = () => { E.G.off = true; E.coach = null; E.renderCoach(); E.saveG(); E.renderGuide(); E.showHint('Guía cerrada. La vuelves a abrir con «Ayuda».', 4000); }; }, 0);
    h += `</div>${allDone && !E.G.fin ? '<div class="gfin"><b>¿Has acabado con tu finca?</b><span>Podrás retocarla más adelante.</span><button class="btn pri" id="gFin">Sí, he terminado</button></div>' : ''}${E.G.fin ? '<span id="gOff" hidden></span>' : '<button class="skipT" id="gOff">Omitir tutorial <span>(no recomendado si es tu primera vez)</span></button>'}`;
    el.innerHTML = h;
    $('gHd').onclick = () => { E.G.min = !isMin; E.saveG(); E.renderGuide(); };
    el.querySelectorAll('.gh').forEach(b => b.onclick = () => { E.openStep = E.openStep === +b.dataset.n ? -1 : +b.dataset.n; E.renderGuide(); });
    el.querySelectorAll('.gg').forEach(b => b.onclick = () => { if (E.sess) return; const s = E.STEPS.find(x => x.n === +b.dataset.n); E.startCoach(s); });
    el.querySelectorAll('.gnx').forEach(b => b.onclick = () => { const n = +b.dataset.n; if (!E.G.skip.includes(n)) E.G.skip.push(n); E.saveG(); E.openStep = null; E.renderGuide(); });
    el.querySelectorAll('.gs').forEach(b => b.onclick = () => { const n = +b.dataset.n, s = E.STEPS.find(x => x.n === n);
      if (s.ok) { if (!E.G.ok.includes(n)) E.G.ok.push(n); } else if (E.G.skip.includes(n)) E.G.skip = E.G.skip.filter(x => x !== n); else E.G.skip.push(n);
      E.saveG(); E.openStep = null; E.renderGuide(); });
    if ($('gFin')) $('gFin').onclick = () => E.openNameDlg();
    $('gOff').onclick = () => { E.G.off = true; E.saveG(); E.renderGuide(); };
    if (E.dMode && E.dMode !== 'b') { const c = E.G.off ? null : E.curStep(); $('tl').querySelectorAll('.tile').forEach(t => t.classList.toggle('hl', !!c && +t.dataset.st === c.n)); }
    if (E.V12) E.checkFin();
    if (E.V13) E.placeLegend();
  }

  function startCoach(s) { E.coach = s; E.closePops(); if (matchMedia('(max-width:760px)').matches) { E.G.min = true; E.renderGuide(); } if (E.dMode && E.dMode !== s.m) E.setDock(E.dMode); E.renderCoach(); }

  function renderCoach() {
    document.querySelectorAll('.coach').forEach(e => e.classList.remove('coach'));
    if (!E.coach || E.sess || E.G.off) { E.bub.classList.remove('on'); return; }
    let el, txt;
    if (E.dMode !== E.coach.m) { el = document.querySelector(`.db[data-m="${E.coach.m}"]`); txt = `Toca «${E.coach.m === 't' ? 'Terreno' : 'Zonas'}»`; }
    else { el = $('tl').querySelector(`.tile[data-st="${E.coach.st}"]`); txt = el ? `Ahora «${el.querySelector('span').textContent}»` : ''; }
    if (!el) { E.bub.classList.remove('on'); return; }
    el.classList.add('coach'); E.bub.textContent = txt; const r = el.getBoundingClientRect();
    E.bub.style.left = Math.max(70, Math.min(innerWidth - 70, r.left + r.width/2)) + 'px'; E.bub.style.top = (r.top - 12) + 'px'; E.bub.classList.add('on');
  }
}
