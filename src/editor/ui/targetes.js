// @ts-nocheck — part de l'editor portat del prototip v13.5. E és l'estat compartit de l'editor;
// les peces comunes són a comu.js. L'ordre d'execució el marca el número de cada pas (línia original).
import {THREE, OrbitControls, TessellateModifier, polygonClipping, History, exportJSON, exportFileName, parseImport,
  $, PKIND, fmt, CLEAR, KEY, KEY_T, KEY_W, KEY_L, inPoly, areaOf, centroid, msg, tools, FS, onboarding, load, store,
  S, HALF, STEP, N, H, heightN} from '../comu.js';

export default function (E) {
  E.hideInfo = hideInfo; E.showBed = showBed; E.faceFill = faceFill; E.highlightFace = highlightFace; E.showTerrace = showTerrace; E.showPath = showPath; E.showParcel = showParcel; E.showMark = showMark;
  return [
    [1263, () => {
  // ---- targetes (estil tauler)
  E.selected = null;
  E.esc = s => String(s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  E.nameIn = n => `<input class="tin" id="nm" value="${E.esc(n)}" maxlength="40" aria-label="Nombre (toca para cambiarlo)" title="Toca para cambiar el nombre">`;
  E.onName = fn => { $('nm').onchange = () => { const v = $('nm').value.trim(); if (v) { fn(v); E.renderLegend(); } }; $('nm').onkeydown = e => { if (e.key === 'Enter') $('nm').blur(); }; };
  E.stat = (v, l) => `<div class="stat"><b>${v}</b><span>${l}</span></div>`;
  E.cropSel = cur => `<label>Cultiu ara<select id="crop">${Object.keys(E.CROPS).map(k => `<option value="${E.esc(k)}"${k === (cur || '') ? ' selected' : ''}>${k ? E.esc(k) : '—'}</option>`).join('')}</select></label>`;
  E.delBtn = (fn) => { $('del').onclick = () => { if ($('del').dataset.sure) fn(); else { $('del').dataset.sure = 1; $('del').textContent = '¿Seguro?'; } }; };
  E.actions = `<div class="row" style="margin-top:12px"><button class="btn ghost" id="del">Borrar</button><button class="btn pri" id="edit">Editar forma</button></div>`;
  E.MODE_TXT = {pla:'Llano: todo el bancal a la misma altura.', incl:'Inclinado: baja en rampa hacia el lado de abajo, como un degradado.', natural:'Natural: se queda como el terreno real (talud, margen, la orilla del río). Sin muro.'};
  $('close').onclick = E.hideInfo;
  // panel flotante «Editar bancal» (se puede mover y cerrar)
  document.body.insertAdjacentHTML('beforeend', '<div id="bedEd" class="card" role="dialog" aria-label="Editar bancal"></div>');
  E.edOpen = false; E.openBedEd = () => { E.edOpen = true; $('bedEd').style.display = 'block'; }; E.closeBedEd = () => { E.edOpen = false; $('bedEd').style.display = 'none'; };
  { let dr = null; const el = $('bedEd'); el.addEventListener('pointerdown', e => { if (!e.target.closest('#edH b')) return; const r = el.getBoundingClientRect(); dr = {dx:e.clientX - r.left, dy:e.clientY - r.top}; el.setPointerCapture(e.pointerId); });
    el.addEventListener('pointermove', e => { if (!dr) return; el.style.left = Math.max(0, Math.min(innerWidth - 120, e.clientX - dr.dx)) + 'px'; el.style.top = Math.max(0, Math.min(innerHeight - 60, e.clientY - dr.dy)) + 'px'; el.style.right = 'auto'; el.style.bottom = 'auto'; });
    el.addEventListener('pointerup', () => { dr = null; }); }
    }],
  ];

  function hideInfo() { E.closeBedEd(); E.clearHi(); $('info').style.display = 'none'; if (E.selected) { E.bedObjs.get(E.selected)?.userData.outline?.material.color.set(0xf4e6cf); E.selected = null; } }

  function showBed(b) {
    if (!b) return; E.hideInfo(); E.selected = b.id; E.bedObjs.get(b.id)?.userData.outline?.material.color.set(0xff6a1a);
    const st = E.bedStats(b);
    $('infoBody').innerHTML = `${E.nameIn(b.name)}<p class="sub">Huerto · ${fmt(b.L)} × ${fmt(b.W)} m</p>
      <div class="stats">${E.stat(fmt(st.area) + ' m²', 'Superficie')}${E.stat(fmt(st.dz, 2) + ' m', 'Desnivel')}</div>
      <button class="btn ghost" disabled style="width:100%">Entrar al huerto</button><p class="note">Pronto: dentro dibujarás los caballones, con la anchura y la distribución que quieras.</p>${E.actions}`;
    $('info').style.display = 'block';
    E.onName(v => { b.name = v; E.saveBeds(); E.renderBed(b); });
    E.delBtn(() => { E.removeBed(b.id); E.hideInfo(); E.renderLegend(); }); $('edit').onclick = () => E.enterBed(b);
  }

  function faceFill(ring, color=0xff8a3d, hf=E.heightAt) {
    const shape = new THREE.Shape(ring.map(([x, z]) => new THREE.Vector2(x, z)));
    let g = new THREE.ShapeGeometry(shape); g.deleteAttribute('normal'); g.deleteAttribute('uv'); g = E.tess.modify(g.index ? g.toNonIndexed() : g);
    const P = g.attributes.position, keep = [];
    for (let i = 0; i < P.count; i += 3) { const y = [0, 1, 2].map(k => hf(P.getX(i+k), P.getY(i+k)));   // fora els triangles que salten un mur
      if (Math.max(...y) - Math.min(...y) < .6) for (let k = 0; k < 3; k++) keep.push(P.getX(i+k), y[k] + .2, P.getY(i+k)); }
    g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(keep, 3));
    const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({color, transparent:true, opacity:.3, depthWrite:false, side:THREE.DoubleSide})); m.renderOrder = 14; return m; }

  function highlightFace(ring, hf) { E.highlight(ring, true, 0xff8a3d); if (E.FG) { E.hiRing = ring; E.schedPaint(); return; } const grp = new THREE.Group(); E.scene.remove(E.hiObj); grp.add(E.hiObj, E.faceFill(ring, 0xff8a3d, hf)); E.hiObj = grp; E.scene.add(grp); }

  function showTerrace(t) {
    E.hideInfo(); E.highlightFace(t.ring, t.mode === 'natural' ? heightN : (x, q) => E.tH(t, x, q));
    const nat = t.mode === 'natural', incl = t.mode === 'incl', st = nat ? null : E.terraceStats(t);
    const L = incl ? Math.hypot(t.b[0]-t.a[0], t.b[1]-t.a[1]) || 1 : 1, slope = incl ? (t.ha - t.hb)/L*100 : 0;
    const alt = nat ? fmt(S.zmin + t._m) + ' m' : incl ? `${Math.round(S.zmin + Math.max(t.ha, t.hb))}–${Math.round(S.zmin + Math.min(t.ha, t.hb))} m` : `${fmt(S.zmin + t.ha)} m`;
    const step = (id, v, lbl) => `<div class="lbl" style="margin-top:8px">${lbl}</div><div class="step"><button class="btn" data-d="${id}:-1" aria-label="Menos">−</button><input id="${id}" type="number" inputmode="decimal" step="0.1" value="${v}"><button class="btn" data-d="${id}:1" aria-label="Más">+</button></div>`;
    let ctl = '';
    if (t.mode === 'pla') ctl = step('kH', (S.zmin + t.ha).toFixed(1), 'Altitud del bancal (m)') + `<p class="note">Súbelo o bájalo: los muros de alrededor se ajustan solos.</p>`;
    if (incl) ctl = step('kS', slope.toFixed(0), 'Inclinación (%)') + step('kH', (S.zmin + t.ha).toFixed(1), 'Altitud arriba (m)')
      + `<button class="btn ghost sm" id="kRamp" style="width:100%;margin-top:10px">A ras arriba y rampa hasta el bancal de abajo</button>`;
    let murs = '';
    if (!nat) { ctl += `<button class="btn ghost sm" id="kFit" style="width:100%;margin-top:8px">Ajustar al terreno</button>`;
      murs = `<div class="murs"><div class="lbl">Muros del bancal</div><div class="seg" role="group"><button class="btn sm" id="kAuto" aria-pressed="${t.murAuto !== false}">Automático</button><button class="btn sm" id="kMur" aria-pressed="${t.murAuto === false && !t.talAll && !(t.tal && t.tal.length)}">Todo muro</button><button class="btn sm" id="kTal" aria-pressed="${t.murAuto === false && !!t.talAll}">Todo talud</button></div><p class="note">${t.murAuto !== false ? `Automático: talud donde el desnivel es de hasta ${fmt(E.TAL_MAX)} m y muro de piedra donde es mayor. ` : ''}Toca un borde en el mapa para cambiar solo ese.</p></div>`; }
    const wallHelp = `<details class="murhelp"><summary>¿Muro o talud?</summary><svg viewBox="0 0 300 110" role="img" aria-label="Dibujo de un muro de piedra y de un talud de tierra entre dos niveles">
        <g stroke="currentColor" stroke-width="1.5" fill="none"><path d="M5 40 H70 V95 H145 M155 40 H215 L285 95"/></g>
        <path d="M70 40 V95 H5 V40Z" fill="#9a8f7d" opacity=".0"/><rect x="62" y="40" width="8" height="55" fill="#a39a88"/>
        <path d="M215 40 L285 95 H215Z" fill="#b7a07a" opacity=".6"/>
        <text x="8" y="30" font-size="11" fill="currentColor">nivel alto</text><text x="80" y="90" font-size="11" fill="currentColor">nivel bajo</text>
        <text x="30" y="108" font-size="11" fill="currentColor">Muro de piedra</text><text x="205" y="108" font-size="11" fill="currentColor">Talud de tierra</text></svg>
      <p class="note">Un muro (vertical, de piedra seca) o un talud (pendiente de tierra) separa dos bancales a distinta altura. Aquí eliges el tipo de borde. También puedes tocar un muro en el mapa para cambiar solo ese borde.</p></details>`;
    $('bedEd').innerHTML = `<div class="edh" id="edH"><b>Editar «${E.esc(t.name)}»</b><button class="pX2" id="edX" aria-label="Cerrar" title="Cerrar">×</button></div>
      <div class="lbl">Cómo es el suelo</div>
      <div class="seg" role="group" aria-label="Cómo es el suelo"><button class="btn" id="mPla" aria-pressed="${t.mode === 'pla'}">Llano</button><button class="btn" id="mIncl" aria-pressed="${incl}">Inclinado</button><button class="btn" id="mNat" aria-pressed="${nat}">Natural</button></div>
      <p class="note">${E.MODE_TXT[t.mode]}</p>${ctl}${murs ? murs.replace('<p class="note">O toca un muro en el mapa para cambiar solo ese borde.</p>', wallHelp) : ''}`;
    $('edX').onclick = () => E.closeBedEd();
    $('infoBody').innerHTML = `${E.nameIn(t.name)}<p class="sub">${nat ? 'Terreno natural' : 'Bancal con muro de piedra'} · ${fmt(areaOf(t.ring), 0)} m²</p>
      <div class="stats">${E.stat(alt, 'Altitud')}${nat ? E.stat('—', 'Muro') : E.stat(fmt(st.wmax, 1) + ' m', 'Muro más alto')}</div>
      <button class="btn pri" id="kEd" style="width:100%">Editar suelo y muros</button>
      <div class="zlist" id="zlist"></div>
      ${E.faces.length > 1 ? '<button class="link sm" id="kDelB">Quitar este bancal</button>' : ''}`;
    $('kEd').onclick = () => E.openBedEd();
    { const zs = E.zones.filter(z => z.kind !== 'agua' && (z.of === t.id || (z.allFinca ? E.faces.length <= 1 : (z.ring && z.ring.length > 2 && inPoly(...E.interiorPt(z.ring), t.ring))))), TN = {herbaceos:'Herbáceos', lenosos:'Leñosos', ganaderia:'Ganadería'};
      const kinds = [...new Set(zs.map(z => z.tipo || 'otras'))], f = kinds.includes(E.zlF) ? E.zlF : 'todas';
      const shown = zs.filter(z => f === 'todas' || (z.tipo || 'otras') === f);
      $('zlist').innerHTML = zs.length ? `<div class="lbl">Zonas en este bancal (${zs.length})</div>` + (kinds.length > 1 ? `<div class="lchips">${['todas', ...kinds].map(k => `<button class="fchip" data-zf="${k}" aria-pressed="${f === k}">${k === 'todas' ? 'Todas' : TN[k] || 'Otras'}</button>`).join('')}</div>` : '')
        + shown.map(z => `<div class="zr"><i style="background:${z.color}"></i><b>${E.esc(z.name)}</b><button data-ze="${z.id}" aria-label="Editar ${E.esc(z.name)}" title="Editar">✎</button><button data-zd="${z.id}" aria-label="Borrar ${E.esc(z.name)}" title="Borrar">×</button></div>`).join('') : '<p class="note">Todavía no hay zonas en este bancal.</p>';
      $('zlist').querySelectorAll('[data-zf]').forEach(b => b.onclick = () => { E.zlF = b.dataset.zf; E.showTerrace(t); });
      $('zlist').querySelectorAll('[data-ze]').forEach(b => b.onclick = () => E.showZone(E.zones.find(z => z.id === b.dataset.ze)));
      $('zlist').querySelectorAll('[data-zd]').forEach(b => b.onclick = () => { E.delItem('z', E.zones.find(z => z.id === b.dataset.zd)); E.showTerrace(t); }); }
    $('info').style.display = 'block';
    E.onName(v => { t.name = v; t.autoName = false; E.saveTerraces(); if (t.mode === 'natural') E.reAll(); else E.buildTerrace(t); });
    const again = () => { const o = E.edOpen; E.showTerrace(t); if (o) E.openBedEd(); };   // el panel «Editar» no se cierra al tocar + o −
    const apply = fn => { fn(); t.auto = false; t.sloped = t.mode === 'incl'; E.saveTerraces(); E.reAll(); again(); };
    if ($('kZone')) $('kZone').onclick = () => { let z = E.zones.find(o => o.of === t.id);
      if (!z) { z = {id:'z' + Date.now().toString(36), name:t.name, color:E.ZCOL[E.zones.length % E.ZCOL.length], ring:t.ring.map(q => [...q]), of:t.id}; E.zones.push(z); E.saveZones(); E.buildZone(z); E.renderLegend(); }
      E.showZone(z); };
    $('mPla').onclick = () => apply(() => { const h = t.mode === 'natural' ? t._m : (t.ha + t.hb)/2; t.mode = 'pla'; t.ha = t.hb = +h.toFixed(2); });
    $('mIncl').onclick = () => apply(() => { if (t.mode !== 'incl') { t.mode = 'incl'; E.defaultAB(t); } });
    $('mNat').onclick = () => apply(() => { t.mode = 'natural'; });
    const setH = v => apply(() => { const d = v - S.zmin - t.ha; t.ha += d; t.hb += d; });
    const setS = v => apply(() => { t.hb = t.ha - v/100*L; });
    if ($('kH')) $('kH').onchange = () => { const v = parseFloat($('kH').value); if (isFinite(v)) setH(v); };
    if ($('kS')) $('kS').onchange = () => { const v = parseFloat($('kS').value); if (isFinite(v)) setS(Math.max(0, Math.min(100, v))); };
    $('bedEd').querySelectorAll('[data-d]').forEach(btn => btn.onclick = () => { const [id, d] = btn.dataset.d.split(':'); const v = parseFloat($(id).value) + (id === 'kS' ? 1 : .1)*d; id === 'kS' ? setS(Math.max(0, Math.min(100, v))) : setH(v); });
    if ($('kRamp')) $('kRamp').onclick = () => apply(() => { t.ha = +heightN(t.a[0], t.a[1]).toFixed(2); t.hb = +E.neighbourLevel(t, t.b, t.a).toFixed(2); });
    if ($('kTal')) { $('kTal').onclick = () => { t.murAuto = false; t.talAll = true; t.tal = []; E.saveTerraces(); E.refreshAll(); again(); };
      $('kAuto').onclick = () => { t.murAuto = true; t.talAll = false; t.tal = []; E.saveTerraces(); E.refreshAll(); again(); };
      $('kMur').onclick = () => { t.murAuto = false; t.talAll = false; t.tal = []; E.saveTerraces(); E.refreshAll(); again(); }; }
    if ($('kDelB')) $('kDelB').onclick = () => E.removeBancal(t);
    if ($('kFit')) $('kFit').onclick = () => apply(() => { if (t.mode === 'incl') E.defaultAB(t); else t.ha = t.hb = +t._m.toFixed(2); });
  }

  function showMark(m) {
    E.hideInfo(); const isR = m.shape === 'rect', isL = m.pts.length > 1 && !isR;
    const size = isR ? E.stat(fmt(areaOf(m.pts), 0) + ' m²', 'Superficie') : isL ? E.stat(fmt(m.pts.reduce((a, q, i) => i ? a + Math.hypot(q[0] - m.pts[i-1][0], q[1] - m.pts[i-1][1]) : 0, 0), 0) + ' m', 'Longitud') : '';
    $('infoBody').innerHTML = `${E.nameIn(m.name)}<p class="sub">${E.CAT[m.cat].nom}${m.type && m.type !== m.name ? ' · ' + E.esc(m.type) : ''}</p>${size ? `<div class="stats">${size}</div>` : ''}${E.actions}`;
    $('edit').textContent = 'Mover o cambiar'; $('info').style.display = 'block';
    E.onName(v => { m.name = v; E.saveMarks(); E.buildMark(m); });
    E.delBtn(() => E.delItem('m', m)); $('edit').onclick = () => { E.hideInfo(); E.editMark(m); };
  }

  function showPath(q) {
    if (!q) return; E.hideInfo(); const pl = E.pathPlan(q);
    $('infoBody').innerHTML = `${E.nameIn(q.name)}<p class="sub">${PKIND[q.kind].nom} · ${fmt(E.corridor(q).w)} m de anchura</p>
      <div class="stats">${E.stat(fmt(pl.len) + ' m', 'Longitud')}${E.stat(fmt(Math.abs(pl.dh), 1) + ' m', 'Desnivel')}${(pl.ramp ? E.stat(PKIND[q.kind].nom.split(' ')[0], 'Tipo') + E.stat(fmt(pl.maxG*100, 0) + ' %', 'Pendiente máx.') : E.stat(String(pl.stairs.length), 'Escaleras') + E.stat(String(pl.stairs.reduce((a, s) => a + s.n, 0)), 'Peldaños'))}</div>${E.actions}`;
    $('info').style.display = 'block';
    E.onName(v => { q.name = v; E.savePaths(); E.buildPath(q); });
    E.delBtn(() => { const o = E.pObjs.get(q.id); if (o) { E.pLayer.remove(o); E.disposeObj(o); } E.pObjs.delete(q.id); E.delLabel('p' + q.id); E.paths = E.paths.filter(x => x !== q); E.savePaths(); E.hideInfo(); E.refreshAll(); });
    $('edit').onclick = () => E.pathSession(q, JSON.stringify(q));
  }

  function showParcel() {
    E.hideInfo(); let mn = 1e9, mx = -1e9; const bb = E.bbox(E.fincaRing);
    for (let x = bb[0]; x <= bb[1]; x += 2) for (let z = bb[2]; z <= bb[3]; z += 2) if (inPoly(x, z, E.fincaRing)) { const h = heightN(x, z); mn = Math.min(mn, h); mx = Math.max(mx, h); }
    const tA = E.terraces.reduce((a, t) => a + areaOf(t.ring), 0);
    $('infoBody').innerHTML = `<h2>La finca</h2><p class="sub">${S.selLabel || ''}${S.town ? ' · ' + S.town : ''} (Catastro)</p>
      <div class="stats">${E.stat(Math.round(areaOf(E.fincaRing)).toLocaleString('es-ES') + ' m²', 'Superficie')}${E.stat(`${Math.round(S.zmin + mn)}–${Math.round(S.zmin + mx)} m`, 'Altitud')}
      ${E.outArea() > 2 ? E.stat(Math.round(E.outArea()).toLocaleString('es-ES') + ' m²', 'Fuera del Catastro') : ''}${E.stat(String(E.terraces.length), 'Bancales')}${E.stat(fmt(tA, 0) + ' m²', 'En bancales')}${E.stat(String(E.paths.length), 'Caminos')}${E.stat(String(E.zones.length), 'Zonas')}</div>`;
    $('info').style.display = 'block';
  }
}
