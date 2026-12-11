// @ts-nocheck — part de l'editor portat del prototip v13.5. E és l'estat compartit de l'editor;
// les peces comunes són a comu.js. L'ordre d'execució el marca el número de cada pas (línia original).
import {THREE, OrbitControls, TessellateModifier, polygonClipping, History, exportJSON, exportFileName, parseImport,
  $, PKIND, fmt, CLEAR, KEY, KEY_T, KEY_W, KEY_L, inPoly, areaOf, centroid, msg, tools, FS, onboarding, load, store,
  S, HALF, STEP, N, H, heightN} from '../comu.js';

export default function (E) {
  E.setPlay = setPlay;
  return [
    [2044, () => {
  // ---- v13.4: Guardar / Editar. «Guardar» = «Mi finca» (sin satélite ni herramientas de edición)
  // (abans aquests botons tenien l'id «mSave», el mateix que el «Guardar» del panell Modelar: es trepitjaven)
  E.KEY_PLAY = 'finca3d.v13.modo';
  document.body.insertAdjacentHTML('beforeend', '<div id="modeT" role="group" aria-label="Modo"><button class="btn" id="modeEdit">Editar</button><button class="btn" id="modeSave">Guardar</button><button class="btn" id="modeGest">Gestión</button><button class="btn" id="modeFin">He terminado</button></div>');
  $('modeFin').onclick = () => E.openNameDlg();
  $('modeEdit').onclick = () => { if (!document.body.classList.contains('playmode')) return; E.setPlay(false); E.showHint('Modo edición: usa Terreno y Zonas para cambiar la finca. «Guardar» para volver.', 5000); };
  $('modeSave').onclick = () => { if (document.body.classList.contains('playmode')) return; E.setPlay(true); E.showToast('Finca guardada.'); };
  // «Gestión»: vista previa inventada y desenfocada de lo que vendrá (todo «próximamente»)
  $('modeGest').onclick = () => {
    let snap = ''; try { E.renderer.render(E.scene, E.camera); snap = E.canvas.toDataURL('image/jpeg', .8); } catch (e) { snap = ''; }
    let d = $('gestDlg'); if (!d) { d = document.createElement('div'); d.id = 'gestDlg'; document.body.appendChild(d); }
    const nm = load('finca3d.v13.nombre', '') || 'Mi finca', bars = [3, 5, 8, 6, 9, 7, 4, 6, 10, 8, 5, 3];
    d.innerHTML = `<div class="gbox" role="dialog" aria-label="Gestión de la finca (próximamente)"><button class="pX2" id="gestX" aria-label="Cerrar" title="Cerrar">×</button>
      <div class="gdash" aria-hidden="true"><div class="gtop"><b>${E.esc(nm)}</b><span>Gestión · diciembre</span><i>Hoy</i></div>
        <div class="gcols"><div class="gcol"><div class="gc"><h5>Esta semana</h5><p>✓ Podar olivos · Parcela 2</p><p>○ Regar huerto · jueves</p><p>○ Tratar el limonero</p></div><div class="gc"><h5>Incidencias</h5><p>Helada en bancal 3</p><p>Pulgón en tomateras</p></div></div>
          <div class="gmid"><div class="gmap" style="${snap ? `background-image:url(${snap})` : ''}"><em>Huerto</em><em>Olivos</em><em>Balsa</em></div><div class="gc"><h5>Cultivos por mes</h5><div class="gbars">${bars.map(h => `<u style="height:${h*9}%"></u>`).join('')}</div></div></div>
          <div class="gcol"><div class="gc"><h5>Agua y lluvia</h5><p class="big">42 mm</p><p>Riego · 180 L esta semana</p></div><div class="gc"><h5>Calendario</h5><p>Floración almendros · feb</p><p>Cosecha aceituna · nov</p></div></div></div></div>
      <div class="gsoon"><b>Próximamente</b><span>Aquí llevarás al día tu finca: tareas, cultivos, riego, incidencias y calendario.</span></div></div>`;
    d.hidden = false; const close = () => { d.hidden = true; removeEventListener('keydown', esc, true); }; const esc = ev => { if (ev.key === 'Escape') close(); };
    addEventListener('keydown', esc, true); $('gestX').onclick = close; d.onclick = ev => { if (ev.target === d) close(); }; };
  E.setPlay(load(E.KEY_PLAY, '') === 'play' && E.G.fin);
  // en modo juego los clics no editan nada (aquí empezará la gestión del huerto)
  addEventListener('pointerup', e => { if (document.body.classList.contains('playmode') && e.target === E.canvas) e._v11 = true; }, true);
  document.head.insertAdjacentHTML('beforeend', `<style>
#modeT{position:fixed;right:290px;top:16px;display:flex;gap:0;padding:4px;border-radius:14px;background:#fff;box-shadow:0 4px 18px rgba(0,0,0,.18);z-index:6}
#modeT .btn{min-height:38px;padding:0 18px;border-radius:10px;background:#fff;color:#1d1d1b;border:0;font-weight:700}#modeT .btn[aria-pressed=true]{background:#1d1d1b!important;color:#fff!important}#modeT .btn[aria-pressed=false]{background:#fff!important;color:#1d1d1b!important}
body.playmode #modeFin,body.playmode #guide:not(:has(.fName)),body.playmode #lookT,body.playmode #dock .db[data-m],body.playmode #tray,body.playmode #guide .ghd,body.playmode #xLayer{display:none!important}
body.editing #modeT,body.welc #modeT{display:none}
#guide .gX,.pX{position:absolute;top:10px;right:10px;width:32px;height:32px;border-radius:50%;border:1px solid rgba(0,0,0,.08);background:#fff;color:#1d1d1b;font-size:20px;line-height:1;cursor:pointer;box-shadow:0 2px 8px rgba(0,0,0,.12);display:grid;place-items:center;padding:0}
#guide .gX:hover,.pX:hover{background:#f2f2f2}#guide{position:fixed}#guide .ghd{padding-right:52px}#guide .gmin{background:#fff;box-shadow:0 2px 8px rgba(0,0,0,.12);border-radius:50%}
#wTip{position:fixed;z-index:9;pointer-events:none;background:#1d1d1b;color:#fff;font-size:12.5px;font-weight:600;padding:6px 10px;border-radius:9px;transform:translate(14px,14px);white-space:nowrap}#wTip[hidden]{display:none}
</style>`);
    }],
  ];

  function setPlay(on) { if (on && E.sess) { if (E.sess.light) E.closeLight(); else if (E.sess.save) E.sess.save(); else if (E.sess.cancel) E.sess.cancel(); }
    if (on && E.dMode) E.setDock(E.dMode); E.closePops(); E.hideInfo();
    document.body.classList.toggle('playmode', on); store(E.KEY_PLAY, on ? 'play' : 'edit'); E.setPressed('modeEdit', !on); E.setPressed('modeSave', on);
    if (on) { E.look(2); E.renderGuide(); } }
}
