// Primera entrada (v10): benvinguda → on és la finca → tria de parcel·les → construcció → confirmació.
// Prototip: les parcel·les i la foto són les de la zona de prova (600 × 600 m) ja baixades.
// A l'app real, el Catastro es consultarà a través d'un servidor (el navegador no hi pot parlar directament).
// @ts-nocheck — portat del prototip (onb.js). Les partides del Catastro de la zona de prova
// són a public/data/partidas.json (dades de la finca: fora del repo).
import polygonClipping from 'polygon-clipping';

export function createOnboarding({FS, dataUrl}) {
const KEY_ONB = 'finca3d.onb.v1', KEY_L = 'finca3d.limit.v1';
let PAR = {};
const $ = id => document.getElementById(id);
const get = () => FS.load(KEY_ONB, null);
const put = v => FS.store(KEY_ONB, v);
const inPoly = (x, y, r) => { let c = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) { const [xi, yi] = r[i], [xj, yj] = r[j]; if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) c = !c; } return c; };
const areaOf = r => Math.abs(r.reduce((a, [x, z], i) => { const [x2, z2] = r[(i + 1) % r.length]; return a + x * z2 - x2 * z; }, 0)) / 2;
const m2 = v => Math.round(v).toLocaleString('es-ES') + ' m²';
const norm = s => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z]/g, '');
const TOWNS = ['Vall-de-roures', 'Valderrobres', 'Vall de Roures'].map(norm);
const MUN = {'44260': 'Valderrobres', '44198': 'La Portellada', '44113': 'La Fresneda'};
// partida (paratge) de cada parcel·la de la zona de prova, del Catastro (consulta 09/12/2026)
// ref. cadastral rústica: PP MMM S PPP PPPPP
const decode = ref => ({mun: ref.slice(0, 5), pol: +ref.slice(6, 9), par: +ref.slice(9, 14)});
const label = p => { const d = decode(p.ref); return `Parcela ${d.par} · pol. ${d.pol}`; };

// lat/lon (ETRS89 ≈ WGS84) → UTM fus 31 (EPSG:25831)
function toUTM31(lat, lon) {
  const a = 6378137, f = 1 / 298.257222101, k0 = 0.9996, e2 = f * (2 - f), ep2 = e2 / (1 - e2);
  const φ = lat * Math.PI / 180, λ = (lon - 3) * Math.PI / 180;
  const N = a / Math.sqrt(1 - e2 * Math.sin(φ) ** 2), T = Math.tan(φ) ** 2, C = ep2 * Math.cos(φ) ** 2, A = Math.cos(φ) * λ;
  const M = a * ((1 - e2 / 4 - 3 * e2 ** 2 / 64 - 5 * e2 ** 3 / 256) * φ - (3 * e2 / 8 + 3 * e2 ** 2 / 32 + 45 * e2 ** 3 / 1024) * Math.sin(2 * φ)
    + (15 * e2 ** 2 / 256 + 45 * e2 ** 3 / 1024) * Math.sin(4 * φ) - (35 * e2 ** 3 / 3072) * Math.sin(6 * φ));
  const E = 500000 + k0 * N * (A + (1 - T + C) * A ** 3 / 6 + (5 - 18 * T + T * T + 72 * C - 58 * ep2) * A ** 5 / 120);
  const Nn = k0 * (M + N * Math.tan(φ) * (A * A / 2 + (5 - T + 9 * C + 4 * C * C) * A ** 4 / 24 + (61 - 58 * T + T * T + 600 * C - 330 * ep2) * A ** 6 / 720));
  return [E, Nn];
}
// enllaços i textos de Google Maps: «@41.12,0.45», «!3d41.12!4d0.45», «41.12, 0.45», «41°07'12.0"N 0°27'00.0"E» (exemples inventats)
function parseCoords(s) {
  s = s.trim();
  let m = s.match(/!3d(-?\d+\.\d+)!4d(-?\d+\.\d+)/) || s.match(/@(-?\d+\.\d+),\s*(-?\d+\.\d+)/) || s.match(/[?&](?:q|ll|query)=(-?\d+\.\d+)(?:,|%2C)\s*(-?\d+\.\d+)/i);
  if (m) return [+m[1], +m[2]];
  const dms = [...s.matchAll(/(\d+)\s*°\s*(\d+)\s*['′]\s*([\d.,]+)\s*(?:"|″|'')?\s*([NSEWO])/gi)];
  if (dms.length >= 2) { const v = dms.slice(0, 2).map(d => { let x = +d[1] + +d[2] / 60 + parseFloat(d[3].replace(',', '.')) / 3600; if (/[SWO]/i.test(d[4])) x = -x; return [x, d[4].toUpperCase()]; });
    const lat = v.find(q => /[NS]/.test(q[1])), lon = v.find(q => /[EWO]/.test(q[1])); if (lat && lon) return [lat[0], lon[0]]; }
  m = s.match(/(-?\d{1,2}[.,]\d+)\s*[,;\s]\s*(-?\d{1,3}[.,]\d+)/);
  if (m) return [parseFloat(m[1].replace(',', '.')), parseFloat(m[2].replace(',', '.'))];
  return null;
}

const start = async function (S, orthoBlob, boot) {
  const P = S.parcels.filter(p => p.rings && p.rings[0] && p.rings[0].length > 2);
  const saved = get();
  const finish = refs => {
    const sel = refs.map(r => P.find(p => p.ref === r)).filter(Boolean);
    if (!sel.length) return false;
    // la finca = unió de les parcel·les triades (si queden separades, de moment ens quedem amb el tros més gran)
    let poly = sel[0].rings.map(r => [...r, r[0]]), multi = [poly];
    try { multi = polygonClipping.union(...sel.map(p => [p.rings[0].map(q => [...q])])); } catch (e) { console.warn(e); }
    multi.sort((a, b) => areaOf(b[0]) - areaOf(a[0]));
    const outer = multi[0][0].slice(0, -1);
    const area = sel.reduce((a, p) => a + p.area, 0);
    S.parcels.push({ref: 'FINCA', area, rings: [outer]});
    S.target = 'FINCA'; S.sel = sel.map(p => p.ref); S.selLabel = sel.length === 1 ? label(sel[0]) : `${sel.length} parcelas`;
    S.split = multi.length > 1; S.town = MUN[decode(sel[0].ref).mun] || '';
    return true;
  };
  // ja feta: entra directament
  if (saved && saved.done && finish(saved.refs)) { boot(false); return; }
  try { PAR = await (await fetch(dataUrl('partidas.json'))).json(); } catch { PAR = {}; }
  const reopen = saved && saved.reopen ? saved.refs : null;

  const root = $('onb'); root.hidden = false; document.body.classList.add('onb');
  const show = id => { root.querySelectorAll('.os').forEach(s => s.hidden = s.id !== id); const f = $(id).querySelector('[data-focus]'); f && setTimeout(() => f.focus(), 50); };
  show('o1');
  if (reopen) { put(null); setTimeout(() => openMap(reopen), 0); }
  $('oStart').onclick = () => show('o2');
  root.querySelectorAll('[data-back]').forEach(b => b.onclick = () => show(b.dataset.back));
  const err = t => { $('oErr').textContent = t; $('oErr').hidden = !t; };

  // ---- pas 2: on és · una sola casella que ho entén tot (partides, pobles, coordenades, referència)
  const places = [];
  const byMun = {}, byPar = {};
  P.forEach(p => { const m = MUN[decode(p.ref).mun]; if (m) (byMun[m] = byMun[m] || []).push(p.ref);
    const q = PAR[p.ref]; if (q) { const k = q[0] + '|' + q[1]; (byPar[k] = byPar[k] || []).push(p.ref); } });
  Object.entries(byPar).forEach(([k, refs]) => { const [n, m] = k.split('|'); places.push({kind: 'p', name: n, sub: 'Partida · ' + ({'Vall-de-roures': 'Valderrobres', 'la Portellada': 'La Portellada', 'la Fresneda': 'La Fresneda'}[m] || m), refs, alt: ''}); });
  Object.entries(byMun).forEach(([m, refs]) => places.push({kind: 't', name: m[0].toUpperCase() + m.slice(1), sub: 'Pueblo · se ve todo el término', refs, alt: m === 'Valderrobres' ? 'Vall-de-roures' : m === 'La Portellada' ? 'la Portellada' : 'la Fresneda'}));
  const words = s => norm(s.replace(/[-']/g, ' ')) ;
  const match = (pl, q) => { const toks = (pl.name + ' ' + pl.alt).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').split(/[\s\-']+/).map(norm);
    return toks.some(t => t.startsWith(q)) || words(pl.name).startsWith(q) || words(pl.alt).startsWith(q); };
  const esc = t => t.replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'})[c]);
  let sugg = [], act = -1;
  const isRef = v => /^\d{5}[A-Z]\d{8}/i.test(v.replace(/\s/g, '')) || /^[0-9A-Z]{14}([0-9A-Z]{6})?$/i.test(v.replace(/\s/g, '')) && /\d{5}/.test(v);
  function suggest() {
    const v = $('oQ').value.trim(); err(''); sugg = [];
    if (v.length) {
      if (parseCoords(v) && /\d/.test(v) && !isRef(v)) sugg.push({kind: 'c', name: 'Ir a estas coordenadas', sub: 'De Google Maps o del GPS', go: () => goCoords(v)});
      if (isRef(v)) sugg.push({kind: 'c', name: 'Buscar la referencia catastral', sub: v.toUpperCase().replace(/\s/g, ''), go: () => goRef(v)});
      const q = words(v);
      if (q.length >= 1 && !sugg.length) places.filter(pl => match(pl, q)).sort((a, b) => (a.kind > b.kind ? 1 : -1)).slice(0, 7).forEach(pl => sugg.push({...pl, go: () => goPlace(pl)}));
      if (!sugg.length) sugg.push({kind: 'x', name: 'No encuentro «' + v + '» en la zona de prueba', sub: 'En la app estarán todos los lugares. Prueba Berenguer o Valderrobres.', go: null});
    }
    act = sugg.findIndex(x => x.go);
    const q = words(v);
    const hl = n => { const i = n.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').indexOf(v.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '')); return i < 0 ? esc(n) : esc(n.slice(0, i)) + '<mark>' + esc(n.slice(i, i + v.length)) + '</mark>' + esc(n.slice(i + v.length)); };
    $('oSug').innerHTML = sugg.map((x, i) => `<li role="option" id="sg${i}" aria-selected="${i === act}" data-i="${i}"><i class="${x.kind}">${x.kind === 'p' ? 'P' : x.kind === 't' ? 'T' : x.kind === 'c' ? '→' : '?'}</i><span><b>${x.kind === 'p' || x.kind === 't' ? hl(x.name) : esc(x.name)}</b><small>${esc(x.sub)}</small></span></li>`).join('');
    $('oSug').hidden = !sugg.length; $('oQ').setAttribute('aria-expanded', String(!!sugg.length));
    $('oSug').querySelectorAll('li').forEach(li => li.onpointerdown = e => { e.preventDefault(); const x = sugg[+li.dataset.i]; x.go && x.go(); });
  }
  const goPlace = pl => { $('oSug').hidden = true; openMap([], null, pl.refs); };
  const goCoords = v => { const c = parseCoords(v);
    if (!c || Math.abs(c[0]) > 90 || Math.abs(c[1]) > 180) { err('No encuentro coordenadas. En Google Maps, mantén pulsado sobre la finca y copia los números que salen.'); return; }
    const [E, N] = toUTM31(c[0], c[1]), x = E - S.centre_epsg25831[0], y = N - S.centre_epsg25831[1];
    if (Math.abs(x) > S.half || Math.abs(y) > S.half) { err('Este punto queda fuera de la zona de prueba (solo está la de Valderrobres).'); return; }
    const hit = P.find(p => inPoly(x, y, p.rings[0])); $('oSug').hidden = true; openMap(hit ? [hit.ref] : [], [x, y]); };
  const goRef = v => { const raw = v.toUpperCase().replace(/\s/g, ''); const hit = P.find(p => p.ref.startsWith(raw.slice(0, 14)));
    if (!hit) { err('No la encuentro en la zona de prueba. Revisa los números.'); return; } $('oSug').hidden = true; openMap([hit.ref]); };
  $('oQ').oninput = suggest;
  $('oQ').onfocus = () => { if ($('oQ').value) suggest(); };
  $('oQ').onblur = () => setTimeout(() => { $('oSug').hidden = true; }, 150);
  $('oQ').onkeydown = e => { if ($('oSug').hidden && e.key !== 'Enter') return;
    const ok = sugg.map((x, i) => x.go ? i : -1).filter(i => i >= 0);
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); const k = ok.indexOf(act); act = ok[(k + (e.key === 'ArrowDown' ? 1 : ok.length - 1)) % ok.length] ?? -1;
      $('oSug').querySelectorAll('li').forEach((li, i) => li.setAttribute('aria-selected', String(i === act))); }
    else if (e.key === 'Enter') { if (!sugg.length) suggest(); const x = sugg[act]; if (x && x.go) x.go(); }
    else if (e.key === 'Escape') $('oSug').hidden = true; };
  $('oGps').onclick = () => err('En esta prueba el navegador no deja usar el GPS. En la app, desde el móvil en la finca, funcionará con un toque.');
  const tryRef = () => { const raw = $('oRef').value.toUpperCase().replace(/\s/g, ''), pol = +$('oPol').value, par = +$('oPar').value;
    let hit = null;
    if (raw) hit = P.find(p => p.ref.startsWith(raw.slice(0, 14)));
    else if (pol && par) hit = P.find(p => { const d = decode(p.ref); return d.pol === pol && d.par === par && d.mun === '44260'; });
    else { err('Pon la referencia catastral, o el polígono y la parcela.'); return; }
    if (!hit) { err('No la encuentro en la zona de prueba. Revisa los números.'); return; }
    err(''); openMap([hit.ref]); };
  $('oRefGo').onclick = tryRef;

  // altres maneres des del mapa: torna al pas 2 amb aquella manera destacada
  root.querySelectorAll('[data-way]').forEach(b => b.onclick = () => { $('oOther').open = false; show('o2'); err('');
    const el = $(b.dataset.way); if (b.dataset.way === 'oRef') root.querySelector('#o2 details.more').open = true;
    setTimeout(() => { el.scrollIntoView({block: 'center'}); el.focus(); el.classList.remove('pulse'); void el.offsetWidth; el.classList.add('pulse'); }, 60); });

  // ---- pas 3: mapa per tocar parcel·les
  const img = new Image(); img.src = URL.createObjectURL(orthoBlob);
  const CH = 4000;   // foto de context: 8 × 8 km al voltant de la zona de prova
  const ctx = new Image(); ctx.onload = () => draw(); ctx.src = dataUrl('ctx.jpg');
  let toastT = null; const toast = t => { $('oMapHint').textContent = t; $('oMapHint').classList.add('warnT'); clearTimeout(toastT); toastT = setTimeout(() => { $('oMapHint').classList.remove('warnT'); sheet(); }, 3500); };
  const cv = $('oMap'), cx = cv.getContext('2d');
  let zone = [], sel = new Set(), view = {x: 0, y: 0, s: 1}, pin = null, dpr = 1;
  const W = () => cv.clientWidth, H = () => cv.clientHeight;
  const toPx = (x, y) => [W() / 2 + (x - view.x) * view.s, H() / 2 - (y - view.y) * view.s];
  const toM = (px, py) => [view.x + (px - W() / 2) / view.s, view.y - (py - H() / 2) / view.s];
  const fitS = () => Math.max(W(), H()) / (2 * S.half), minS = () => Math.max(W(), H()) / (2 * CH);
  const clampV = () => { view.s = Math.min(Math.max(view.s, minS()), fitS() * 10); const L = CH;
    const mx = Math.max(0, L - W() / 2 / view.s), my = Math.max(0, L - H() / 2 / view.s);   // que no es vegi la vora de la foto
    view.x = Math.max(-mx, Math.min(mx, view.x)); view.y = Math.max(-my, Math.min(my, view.y)); };
  function draw() {
    dpr = Math.min(devicePixelRatio || 1, 2); const w = W(), h = H();
    if (cv.width !== Math.round(w * dpr) || cv.height !== Math.round(h * dpr)) { cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr); }
    cx.setTransform(dpr, 0, 0, dpr, 0, 0); cx.fillStyle = '#2b2f26'; cx.fillRect(0, 0, w, h);
    const [x0, y0] = toPx(-S.half, S.half), side = 2 * S.half * view.s;
    cx.imageSmoothingQuality = 'high';
    if (ctx.complete && ctx.naturalWidth) { const [c0, c1] = toPx(-CH, CH); cx.drawImage(ctx, c0, c1, 2 * CH * view.s, 2 * CH * view.s); }
    if (img.complete) cx.drawImage(img, x0, y0, side, side);
    if (view.s < fitS() * 1.2) { cx.setLineDash([8, 6]); cx.strokeStyle = 'rgba(255,255,255,.9)'; cx.lineWidth = 2; cx.strokeRect(x0, y0, side, side); cx.setLineDash([]);
      if (side < W() * 0.7) { cx.font = '600 14px Figtree, sans-serif'; const t = 'Zona de prueba'; const tw = cx.measureText(t).width; cx.fillStyle = 'rgba(255,252,246,.92)'; cx.fillRect(x0 + side / 2 - tw / 2 - 8, y0 - 30, tw + 16, 24); cx.fillStyle = '#22281f'; cx.textAlign = 'center'; cx.fillText(t, x0 + side / 2, y0 - 13); cx.textAlign = 'start'; } }
    const path = r => { cx.beginPath(); r.forEach(([x, y], i) => { const [a, b] = toPx(x, y); i ? cx.lineTo(a, b) : cx.moveTo(a, b); }); cx.closePath(); };
    cx.save(); cx.beginPath(); cx.rect(x0, y0, side, side); cx.clip(); cx.lineJoin = 'round';
    P.forEach(p => { if (sel.has(p.ref)) return; path(p.rings[0]); cx.strokeStyle = 'rgba(255,255,255,.75)'; cx.lineWidth = 1.3; cx.stroke(); });
    P.forEach(p => { if (!sel.has(p.ref)) return; path(p.rings[0]); cx.fillStyle = 'rgba(216,96,42,.38)'; cx.fill(); cx.strokeStyle = '#ff7a2e'; cx.lineWidth = 3.5; cx.stroke(); });
    if (zone.length) { cx.setLineDash([7, 5]); P.forEach(p => { if (!zone.includes(p.ref) || sel.has(p.ref)) return; path(p.rings[0]); cx.fillStyle = 'rgba(255,226,120,.14)'; cx.fill(); cx.strokeStyle = '#ffe278'; cx.lineWidth = 2.2; cx.stroke(); }); cx.setLineDash([]); }
    cx.restore();
    if (pin) { const [a, b] = toPx(pin[0], pin[1]); cx.fillStyle = '#fff'; cx.beginPath(); cx.arc(a, b, 7, 0, 7); cx.fill(); cx.fillStyle = '#d8602a'; cx.beginPath(); cx.arc(a, b, 4.5, 0, 7); cx.fill(); }
  }
  img.onload = draw;
  function sheet() {
    const list = [...sel].map(r => P.find(p => p.ref === r));
    const tot = list.reduce((a, p) => a + p.area, 0);
    $('oSelN').textContent = list.length ? (list.length === 1 ? '1 parcela' : list.length + ' parcelas') + ' · ' + m2(tot) : 'Ninguna parcela elegida';
    $('oChips').innerHTML = list.map(p => `<button class="chip" data-r="${p.ref}" aria-label="Quitar ${label(p)}">${label(p)} <span>${m2(p.area)}</span> ×</button>`).join('');
    $('oChips').querySelectorAll('.chip').forEach(b => b.onclick = () => { sel.delete(b.dataset.r); sheet(); draw(); });
    $('oDone').disabled = !list.length;
    $('oMapHint').textContent = !list.length && zone.length ? 'La partida se ve en amarillo. Toca tu trozo. Si tienes más de uno, tócalos todos.' : list.length ? 'Si la finca tiene más trozos, tócalos también. Vuelve a tocar uno para quitarlo.' : 'Toca tu trozo en la foto. Si tienes más de uno, tócalos todos.';
  }
  function openMap(refs, at, area) {
    sel = new Set(refs); pin = at || null; zone = area || []; show('o3');
    requestAnimationFrame(() => {
      view = {x: 0, y: 0, s: fitS() * 0.6};
      const focus = refs.length ? P.find(p => p.ref === refs[0]).rings[0] : null;
      if (focus) { const xs = focus.map(q => q[0]), ys = focus.map(q => q[1]); const ex = Math.max(Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys), 40);
        view.x = (Math.max(...xs) + Math.min(...xs)) / 2; view.y = (Math.max(...ys) + Math.min(...ys)) / 2; view.s = Math.min(W(), H() - 200) / (ex * 3.2); }
      else if (at) { view.x = at[0]; view.y = at[1]; view.s = fitS() * 4; }
      else if (area && area.length) { const pts = area.flatMap(r => P.find(p => p.ref === r).rings[0]).map(([x, y]) => [Math.max(-S.half, Math.min(S.half, x)), Math.max(-S.half, Math.min(S.half, y))]); const xs = pts.map(q => q[0]), ys = pts.map(q => q[1]);
        view.x = (Math.max(...xs) + Math.min(...xs)) / 2; view.y = (Math.max(...ys) + Math.min(...ys)) / 2;
        view.s = Math.min(W() / (Math.max(...xs) - Math.min(...xs) + 40), (H() - 220) / (Math.max(...ys) - Math.min(...ys) + 40)); }
      clampV(); draw(); sheet();
    });
  }
  // gestos: arrossegar = moure; tocar = triar; roda o pinça = zoom
  const ptrs = new Map(); let moved = 0, pinch = null;
  cv.addEventListener('pointerdown', e => { cv.setPointerCapture(e.pointerId); ptrs.set(e.pointerId, [e.offsetX, e.offsetY]); moved = 0;
    if (ptrs.size === 2) { const [a, b] = [...ptrs.values()]; pinch = {d: Math.hypot(a[0] - b[0], a[1] - b[1]), s: view.s}; } });
  cv.addEventListener('pointermove', e => { const p = ptrs.get(e.pointerId); if (!p) return; const dx = e.offsetX - p[0], dy = e.offsetY - p[1];
    ptrs.set(e.pointerId, [e.offsetX, e.offsetY]); moved += Math.abs(dx) + Math.abs(dy);
    if (ptrs.size === 2 && pinch) { const [a, b] = [...ptrs.values()]; view.s = pinch.s * Math.hypot(a[0] - b[0], a[1] - b[1]) / pinch.d; }
    else if (ptrs.size === 1) { view.x -= dx / view.s; view.y += dy / view.s; }
    clampV(); draw(); });
  const up = e => { const was = ptrs.has(e.pointerId); ptrs.delete(e.pointerId); if (ptrs.size < 2) pinch = null;
    if (!was || moved > 8 || ptrs.size) return;
    const [x, y] = toM(e.offsetX, e.offsetY), hit = P.find(p => inPoly(x, y, p.rings[0]));
    if (Math.abs(x) > S.half || Math.abs(y) > S.half) { toast('Aquí no hay parcelas en esta prueba. Acércate a la zona marcada con línea blanca.'); return; }
    if (hit) { sel.has(hit.ref) ? sel.delete(hit.ref) : sel.add(hit.ref); pin = null; sheet(); draw(); } };
  cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', e => { ptrs.delete(e.pointerId); pinch = null; });
  cv.addEventListener('wheel', e => { e.preventDefault(); const [mx, my] = toM(e.offsetX, e.offsetY); view.s *= Math.exp(-e.deltaY * 0.0015); clampV();
    const [nx, ny] = toM(e.offsetX, e.offsetY); view.x += mx - nx; view.y += my - ny; clampV(); draw(); }, {passive: false});
  $('oZin').onclick = () => { view.s *= 1.6; clampV(); draw(); };
  $('oZout').onclick = () => { view.s /= 1.6; clampV(); draw(); };
  addEventListener('resize', () => { if (!$('o3').hidden) { clampV(); draw(); } });

  // ---- pas 4: construcció
  $('oDone').onclick = () => {
    const refs = [...sel]; if (!refs.length) return;
    const prev = get(); if (!prev || JSON.stringify(prev.refs) !== JSON.stringify(refs)) FS.remove(KEY_L);
    finish(refs); put({refs, done: false});
    show('o4'); const steps = [...$('o4').querySelectorAll('li')]; let i = 0;
    const tick = () => { if (i > 0) steps[i - 1].classList.add('ok'); if (i < steps.length) { steps[i].classList.add('on'); i++; setTimeout(tick, 650); return; }
      setTimeout(() => { boot(true); }, 60); };
    tick();
  };

  // ---- pas 5: confirmació (la crida l'escena quan ja s'ha construït)
  confirm = (api) => {
    root.classList.add('glass'); show('o5');
    $('oFinca').textContent = [S.selLabel, S.town, m2(S.parcels.find(p => p.ref === 'FINCA').area)].filter(Boolean).join(' · ');
    $('oSplit').hidden = !S.split;
    const done = () => { put({refs: S.sel, done: true}); root.hidden = true; root.classList.remove('glass'); document.body.classList.remove('onb'); };
    $('oYes').onclick = () => { done(); if (api.welcome) api.welcome(); else api.hint('¡Perfecto! Ahora sigue la guía de la izquierda.', 10000); };
    $('oNo').onclick = () => { done(); api.pendingWelcome = true; api.limit(); };   // al acabar de ajustar el límite sigue la bienvenida
    $('oWrong').onclick = () => { put({refs: S.sel, reopen: true}); FS.remove(KEY_L); location.reload(); };
  };
};
let confirm = null;
// tornar a començar: esborra la finca d'aquest navegador
const reset = () => { FS.reset(); location.reload(); };
return {start, confirm: api => confirm && confirm(api), get hasConfirm() { return !!confirm; }, reset};
}
