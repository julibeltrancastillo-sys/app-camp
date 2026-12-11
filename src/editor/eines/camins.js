// @ts-nocheck — part de l'editor portat del prototip v13.5. E és l'estat compartit de l'editor;
// les peces comunes són a comu.js. L'ordre d'execució el marca el número de cada pas (línia original).
import {THREE, OrbitControls, TessellateModifier, polygonClipping, History, exportJSON, exportFileName, parseImport,
  $, PKIND, fmt, CLEAR, KEY, KEY_T, KEY_W, KEY_L, inPoly, areaOf, centroid, msg, tools, FS, onboarding, load, store,
  S, HALF, STEP, N, H, heightN} from '../comu.js';

export default function (E) {
  E.pathSamples = pathSamples; E.pathPlan = pathPlan; E.buildPath = buildPath; E.updPStats = updPStats; E.pFinish = pFinish; E.pathSession = pathSession;
  return [
    [426, () => {
  // ---- camins i escales
  E.KEY_P = 'finca3d.v5.camins';
  E.paths = load(E.KEY_P, []);
  if (!Array.isArray(E.paths)) E.paths = [];
  E.paths = E.paths.filter(q => q && Array.isArray(q.pts) && q.pts.length >= 2);
  E.paths.forEach(q => { if (!q.kind) q.kind = q.stairs ? 'escales' : 'corriol'; });
  E.maskPaths = () => E.paths;
  E.savePaths = () => store(E.KEY_P, E.paths);
  E.pathMat = new THREE.MeshStandardMaterial({color:0xd9c7a0, roughness:1, side:THREE.DoubleSide, polygonOffset:true, polygonOffsetFactor:-2});
  // escalones de piedra: huella clara, contrahuella y laterales más oscuros
  { const tread = new THREE.MeshStandardMaterial({color:0xdcd2ba, roughness:.95}), riser = new THREE.MeshStandardMaterial({color:0xa09478, roughness:1}), side = new THREE.MeshStandardMaterial({color:0x8b806a, roughness:1});
    E.pathRibbonMat = new THREE.MeshStandardMaterial({color:0xd8c59c, roughness:1, side:THREE.DoubleSide, polygonOffset:true, polygonOffsetFactor:-3, polygonOffsetUnits:-3});
  E.stepMat = [riser, riser, tread, side, side, side]; }
  E.unitBox = new THREE.BoxGeometry(1, 1, 1);
  E.pObjs = new Map(); E.pLayer = new THREE.Group();
  E.scene.add(E.pLayer);
  E.at = (S, s) => { let i = 0; while (i < S.length - 2 && S[i+1].s < s) i++; const a = S[i], b = S[i+1] || a, k = b.s > a.s ? Math.min(1, Math.max(0, (s - a.s)/(b.s - a.s))) : 0;
    return {x:a.x + (b.x-a.x)*k, z:a.z + (b.z-a.z)*k, dx:a.dx, dz:a.dz}; };
    }],
    [933, () => {
  // ---- 3. camins i escales
  // puntos ya puestos (bien visibles sobre la foto) mientras se dibuja un camino o una acequia
  E.dotsObj = null;
  E.setDots = (P, color) => { if (E.dotsObj) { E.scene.remove(E.dotsObj); E.disposeObj(E.dotsObj); E.dotsObj = null; } if (!P || !P.length) return;
    const g = new THREE.Group(); P.forEach(([x, z]) => { const m = new THREE.Mesh(new THREE.SphereGeometry(.8, 14, 10), new THREE.MeshBasicMaterial({color, depthTest:false})); m.position.set(x, E.heightAt(x, z) + .9, z); m.renderOrder = 15; g.add(m); }); E.dotsObj = g; E.scene.add(g); };
  E.updPPrev = () => { if (E.pPrev) { E.scene.remove(E.pPrev); E.disposeObj(E.pPrev); E.pPrev = null; } E.pObjs.delete('__prev');
    const pts = E.sess.q ? E.sess.q.pts : (E.sess.pts && E.sess.pts.length ? (E.cursorPt ? [...E.sess.pts, E.cursorPt] : E.sess.pts) : null);
    if (pts && pts.length >= 2 && !E.sess.q) E.pPrev = E.buildPath({id:'__prev', pts, kind:E.pKindNew, w:PKIND[E.pKindNew].w}, true);
    E.setDots(E.sess && !E.sess.q && E.sess.pts ? E.sess.pts : null, 0xff8a3d);
    if (window.__pRib) { E.scene.remove(window.__pRib); E.disposeObj(window.__pRib); window.__pRib = null; }
    if (pts && pts.length >= 2 && !E.sess.q) { const rb = E.ribbon(pts, Math.max(1, PKIND[E.pKindNew].w), new THREE.MeshBasicMaterial({color:E.pKindNew === 'cotxe' ? 0xff7a1a : 0xffa13a, transparent:true, opacity:.85, depthTest:false})); rb.renderOrder = 13; E.scene.add(rb); window.__pRib = rb; } };
  E.setKind = k => { const q = E.sess && E.sess.q; if (!q) return; q.kind = k; q.w = PKIND[k].w; $('pW').value = q.w.toFixed(1); E.sess.changed(); E.commit(); };
  $('pkC').onclick = () => E.setKind('corriol');
  $('pkT').onclick = () => E.setKind('cotxe');
  $('pkE').onclick = () => E.setKind('escales');
  E.pKindNew = 'corriol';
  E.canvas.addEventListener('dblclick', () => { if (E.mode === 'pdraw' && E.sess) { if (!E.sess.ext && E.sess.pts.length > 2) E.sess.pts.pop(); E.pFinish(); } });
  addEventListener('keydown', e => { if (E.mode === 'pdraw' && E.sess && e.key === 'Enter') E.pFinish(); });
  $('addP').onclick = () => {
    $('pSave').textContent = 'Hecho'; $('pCancel').style.display = 'none'; $('pkNew').style.display = '';
    $('pForm').style.display = 'none'; $('pTitle2').textContent = 'Nuevo camino'; $('pSub2').textContent = 'Clic donde empieza y donde acaba. Puedes hacer varios seguidos. Para cambiar uno, tócalo después.'; $('pW').value = '1.2';
    const s = {light:true, hint:'Clic para ir poniendo puntos · Doble clic o clic en el último punto para terminar', pts:[], ring:() => s.pts, minPts:1,
      snap:() => JSON.stringify(s.pts), restore:x => { s.pts = JSON.parse(x); }, changed:E.updPPrev,
      handles:() => { s.pts.forEach((_, i) => E.addHandle('v', () => s.pts[i], (x, z) => { s.pts[i] = [x, z]; }, {idx:i}));
        if (E.EXT_HANDLES && !s.pts.length) E.paths.forEach(q => { if (q.pts.length < 2) return; [true, false].forEach(start => { if (s.ext && (s.ext.q !== q || s.ext.start !== start)) return;
          E.addHandle('m', () => { const P = q.pts, n = P.length, a = start ? P[0] : P[n-1], b = start ? P[1] : P[n-2], dx = a[0]-b[0], dz = a[1]-b[1], l = Math.hypot(dx, dz) || 1; return s.ext ? a : [a[0] + dx/l*2.5, a[1] + dz/l*2.5]; }, null,
            {click:() => { if (s.ext) { E.pFinish(); return; } s.ext = {q, start}; E.rebuildHandles(); E.showHint(`Alargando «${q.name}»: clic para añadir puntos · Doble clic para terminar.`, 6000); }}); }); }); },
      cancel:() => { if (s.ext) { E.pFinish(); return; } if (s.pts.length) { s.pts = []; E.rebuildHandles(); E.updPPrev(); E.showHint('Camino descartado.', 2000); return; } E.endSession(); },
      save:() => { E.pFinish(); E.endSession(); } };
    E.startSession('pdraw', 'ppanel', E.ringPose(E.fincaRing, 1.1), s);
  };
  E.pTimer = null;
  $('pW').oninput = () => { const v = parseFloat($('pW').value); if (E.sess && E.sess.q && v > 0.3) { E.sess.q.w = Math.min(6, v); E.sess.changed(); } };
  $('pName').oninput = () => { if (E.sess && E.sess.q) E.sess.q.name = $('pName').value; };
  $('pCancel').onclick = () => E.sess && E.sess.cancel();
  document.querySelectorAll('#pkNew [data-pk]').forEach(b => b.onclick = () => { E.pKindNew = b.dataset.pk; document.querySelectorAll('#pkNew [data-pk]').forEach(x => x.setAttribute('aria-pressed', String(x === b)));
    if (E.sess && E.mode === 'pdraw') { if (E.sess.ext) { const q = E.sess.ext.q; q.kind = E.pKindNew; q.w = PKIND[E.pKindNew].w; E.buildPath(q); E.schedFine(); E.savePaths(); } E.updPPrev(); } });
  $('pSave').onclick = () => { if (E.sess && E.mode === 'pdraw') { E.sess.cancel(); return; }
    if (!E.sess || !E.sess.q) { E.showHint('Haz clic en el inicio y en el final del camino.', 4000); return; }
    const q = E.sess.q; q.name = ($('pName').value || '').trim() || q.name; if (!E.paths.includes(q)) E.paths.push(q); E.savePaths(); E.refreshAll();
    E.endSession(null, () => E.showPath(q)); };
    }],
  ];

  function pathSamples(P, ds=0.25) {
    const out = []; let s0 = 0;
    for (let i = 0; i < P.length - 1; i++) { const [x0, z0] = P[i], [x1, z1] = P[i+1], len = Math.hypot(x1-x0, z1-z0) || 1e-6, n = Math.max(1, Math.ceil(len/ds));
      for (let k = (i ? 1 : 0); k <= n; k++) { const x = x0 + (x1-x0)*k/n, z = z0 + (z1-z0)*k/n; out.push({x, z, s:s0 + len*k/n, dx:(x1-x0)/len, dz:(z1-z0)/len, g:E.surfH(x, z)}); }
      s0 += len; }
    return out;
  }

  function pathPlan(q) {
    const Sm = E.pathSamples(q.pts), stairs = [], K = PKIND[q.kind] || PKIND.corriol;
    Sm.forEach(a => { a.base = a.g; });
    if (q.kind !== 'escales') {   // el camí modela el terreny: suavitza i talla o omple
      const n = Sm.length, half = Math.max(1, Math.round(K.win/2/.25)), pre = [0]; Sm.forEach(a => pre.push(pre[pre.length-1] + a.g));
      let p = Sm.map((a, i) => { const lo = Math.max(0, i - half), hi = Math.min(n - 1, i + half); return (pre[hi+1] - pre[lo])/(hi - lo + 1); });
      p[0] = Sm[0].g; p[n-1] = Sm[n-1].g;
      for (let it = 0; it < 3; it++) {
        for (let i = 1; i < n; i++) { const d = K.G*(Sm[i].s - Sm[i-1].s); p[i] = Math.min(p[i-1] + d, Math.max(p[i-1] - d, p[i])); }
        for (let i = n - 2; i >= 0; i--) { const d = K.G*(Sm[i+1].s - Sm[i].s); p[i] = Math.min(p[i+1] + d, Math.max(p[i+1] - d, p[i])); } }
      let maxG = 0; Sm.forEach((a, i) => { a.g = p[i]; if (i) maxG = Math.max(maxG, Math.abs(p[i] - p[i-1])/((a.s - Sm[i-1].s) || 1)); });
      const L = Sm[n-1]; return {Sm, stairs, ramp:true, maxG, len:L.s, dh:L.g - Sm[0].g};
    }
    for (let i = 0; i < Sm.length - 1; i++) { const dh = Sm[i+1].g - Sm[i].g;
      if (Math.abs(dh) > 0.25) { const n = Math.max(2, Math.ceil(Math.abs(dh)/0.18)), run = n*0.3;
        const lo = Math.min(Sm[i].g, Sm[i+1].g), hi = Math.max(Sm[i].g, Sm[i+1].g);
        stairs.push(dh > 0 ? {s0:Sm[i].s - run, s1:Sm[i].s, lo, hi, n, up:true} : {s0:Sm[i+1].s, s1:Sm[i+1].s + run, lo, hi, n, up:false}); } }
    return {Sm, stairs, len:Sm[Sm.length-1].s, dh:Sm[Sm.length-1].g - Sm[0].g};
  }

  function buildPath(q, preview=false) {
    if (E.pObjs.has(q.id)) { const o = E.pObjs.get(q.id); (o.parent || E.scene).remove(o); E.disposeObj(o); E.pObjs.delete(q.id); }
    if (E.FG && !preview && q.kind !== 'escales') { const grp = new THREE.Group(), Sm = E.pathSamples(q.pts, 1); E.pLayer.add(grp); E.pObjs.set(q.id, grp);
      // además de pintarse en el terreno, el camino lleva una cinta de tierra encima: así se ve siempre, también en cuestas
      { const cp = E.corridor(q), rb = E.ribbon(Sm.map(a => [a.x, a.z]), cp.w, E.pathRibbonMat); rb.userData.path = q.id; grp.add(rb); }
      const mid = Sm[Math.floor(Sm.length/2)]; E.setLabel('p' + q.id, q.name, () => [mid.x, E.heightAt(mid.x, mid.z) + .6, mid.z]); E.schedFine(); return grp; }
    const {Sm, stairs} = E.pathPlan(q), w = E.corridor(q).w, grp = new THREE.Group();
    const vp = [], vi = [];
    Sm.forEach((a, i) => { const nx = -a.dz, nz = a.dx; vp.push(a.x + nx*w/2, a.g + .06, a.z + nz*w/2, a.x - nx*w/2, a.g + .06, a.z - nz*w/2); if (i) { const b = (i-1)*2; vi.push(b, b+1, b+2, b+2, b+1, b+3); } });
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(vp, 3)); g.setIndex(vi); g.computeVertexNormals();
    const rib = new THREE.Mesh(g, preview ? E.prevMat : E.pathMat); rib.receiveShadow = true; rib.userData.path = q.id; grp.add(rib);
    if (q.kind !== 'escales' && !preview) { const {m} = E.corridor(q);
      for (const sd of [1, -1]) { const sp = [], su = [], si = [], nr = 4;
        Sm.forEach((a, i) => { const nx = -a.dz*sd, nz = a.dx*sd;
          for (let r = 0; r <= nr; r++) { const off = w/2 + m*r/nr, x = a.x + nx*off, z = a.z + nz*off, k = r/nr, sk = k*k*(3 - 2*k);
            const y = r ? a.g + (E.heightAt(x, z) - a.g)*sk + (r === nr ? -.05 : .02) : a.g + .04; sp.push(x, y, z); su.push((x + HALF)/(2*HALF), 1 - (z + HALF)/(2*HALF)); }
          if (i) { const b0 = (i-1)*(nr+1), b1 = i*(nr+1); for (let r = 0; r < nr; r++) si.push(b0+r, b0+r+1, b1+r, b1+r, b0+r+1, b1+r+1); } });
        const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.Float32BufferAttribute(sp, 3)); sg.setAttribute('uv', new THREE.Float32BufferAttribute(su, 2)); sg.setIndex(si); sg.computeVertexNormals();
        const bm = new THREE.Mesh(sg, preview ? E.prevSide : E.bankMat); bm.receiveShadow = true; bm.userData.path = q.id; grp.add(bm); } }
    stairs.forEach(st => { const run = (st.s1 - st.s0)/st.n;
      for (let k = 0; k < st.n; k++) { const s = st.s0 + run*(k + .5), c = E.at(Sm, s);
        const hTop = st.up ? st.lo + (k+1)*(st.hi - st.lo)/st.n : st.hi - k*(st.hi - st.lo)/st.n;
        const base = Math.min(st.lo, E.heightAt(c.x, c.z)) - .2, m = new THREE.Mesh(E.unitBox, preview ? E.prevSide : E.stepMat);
        m.scale.set(run + .02, hTop - base, w); m.position.set(c.x, (hTop + base)/2, c.z); m.rotation.y = -Math.atan2(c.dz, c.dx);
        m.castShadow = !preview; m.receiveShadow = true; m.userData.path = q.id; grp.add(m); } });
    if (!preview) { E.pLayer.add(grp); const mid = E.at(Sm, Sm[Sm.length-1].s/2); E.setLabel('p' + q.id, q.name, () => [mid.x, E.heightAt(mid.x, mid.z) + .6, mid.z]); }
    else E.scene.add(grp);
    E.pObjs.set(q.id, grp); return grp;
  }

  function updPStats(q) { const pl = E.pathPlan(q);
    $('psL').textContent = fmt(pl.len) + ' m'; $('psD').textContent = fmt(Math.abs(pl.dh), 1) + ' m';
    E.setPressed('pkC', q.kind === 'corriol'); E.setPressed('pkT', q.kind === 'cotxe'); E.setPressed('pkE', q.kind === 'escales');
    $('pNote').textContent = {corriol:'Sendero: sigue el terreno suavizado, por muy inclinado que esté. Donde cruza un muro, lo abre.', cotxe:'Camino de coche: ancho y con pendiente suave (máx. 15 %). Rebaja y rellena el terreno, y abre los muros.', escales:'Escaleras: peldaños donde el camino cruza un muro.'}[q.kind];
    if (pl.ramp) { $('psS').textContent = PKIND[q.kind].nom.split(' ')[0]; $('psGl').textContent = 'Pendiente máx.'; $('psG').textContent = fmt(pl.maxG*100, 0) + ' %'; }
    else { $('psS').textContent = pl.stairs.length + (pl.stairs.length === 1 ? ' escalera' : ' escaleras'); $('psGl').textContent = 'Peldaños'; $('psG').textContent = String(pl.stairs.reduce((a, s) => a + s.n, 0)); } }

  function pFinish() { const s = E.sess; if (!s || E.mode !== 'pdraw') return;
    if (s.ext) { E.savePaths(); E.refreshAll(); E.showHint(`«${s.ext.q.name}» alargado.`, 3000); s.ext = null; E.rebuildHandles(); return; }
    if (s.pts.length < 2) { s.pts = []; E.rebuildHandles(); E.updPPrev(); return; }
    E.cursorPt = null; const q = {id:'p' + Date.now().toString(36), name:(() => { let k = E.paths.length + 1; while (E.paths.some(o => o.name === 'Camino ' + k)) k++; return 'Camino ' + k; })(), pts:s.pts.map(v => [...v]), kind:E.pKindNew, w:PKIND[E.pKindNew].w};
    E.paths.push(q); E.savePaths(); E.refreshAll(); s.pts = []; E.rebuildHandles(); E.updPPrev(); E.histReset(); E.showHint(`«${q.name}» hecho. Para cambiarlo o alargarlo, tócalo.`, 4000); }

  function pathSession(q, backup) {
    $('pSave').textContent = 'Guardar'; $('pCancel').style.display = ''; $('pkNew').style.display = 'none';
    $('pForm').style.display = 'block'; $('pTitle2').textContent = backup ? 'Editar camino' : 'Nuevo camino'; $('pSub2').textContent = 'Haz clic más allá del final para alargarlo, o arrastra el + del final. Arrastra los puntos para moverlos.';
    $('pName').value = q.name; $('pW').value = (q.w || 1.2).toFixed(1);
    const s = {hint:'Haz clic más allá del final para alargar el camino · Arrastra los puntos · ↶ Deshacer si te equivocas', q,
      ring:() => q.pts, minPts:2, snap:() => JSON.stringify(q), restore:x => { Object.assign(q, JSON.parse(x)); },
      changed:() => { E.buildPath(q); E.updPStats(q); E.schedFine(); }, sync:() => { $('pName').value = q.name; $('pW').value = (q.w || 1.2).toFixed(1); },
      handles:() => { q.pts.forEach((_, i) => E.addHandle('v', () => q.pts[i], (x, z) => { q.pts[i] = [x, z]; }, {idx:i}));
        if (E.EXT_HANDLES) E.addHandle('m', () => { const P = q.pts, n = P.length, a = P[n-1], b = P[n-2], dx = a[0]-b[0], dz = a[1]-b[1], l = Math.hypot(dx, dz) || 1; return [a[0] + dx/l*3, a[1] + dz/l*3]; }, null, {insert:q.pts.length}); },
      cancel:() => { if (backup) { Object.assign(q, JSON.parse(backup)); E.buildPath(q); } else { const o = E.pObjs.get(q.id); if (o) { E.pLayer.remove(o); E.disposeObj(o); } E.pObjs.delete(q.id); E.delLabel('p' + q.id); E.paths = E.paths.filter(o => o !== q); } E.refreshAll(); E.endSession(); } };
    if (E.mode === 'pdraw') { E.clearPreviews(); E.mode = 'pedit'; E.sess = s; E.clearHandles(); s.handles(); E.histReset(); E.showHint(s.hint); }
    else E.startSession('pedit', 'ppanel', E.ringPose(q.pts, 1.6), s);
    s.changed();
  }
}
