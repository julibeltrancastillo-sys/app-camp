// @ts-nocheck — part de l'editor portat del prototip v13.5. E és l'estat compartit de l'editor;
// les peces comunes són a comu.js. L'ordre d'execució el marca el número de cada pas (línia original).
import {THREE, OrbitControls, TessellateModifier, polygonClipping, History, exportJSON, exportFileName, parseImport,
  $, PKIND, fmt, CLEAR, KEY, KEY_T, KEY_W, KEY_L, inPoly, areaOf, centroid, msg, tools, FS, onboarding, load, store,
  S, HALF, STEP, N, H, heightN} from '../comu.js';

export default function (E) {
  E.terraceStats = terraceStats; E.pathGap = pathGap; E.buildTerrace = buildTerrace; E.cutPolys = cutPolys; E.interiorPt = interiorPt; E.repartition = repartition;
  return [
    [63, () => {
  // ---- bancals (terrasses): superfície = degradat entre A i B
  E.props = load(KEY_T, []);
  if (!Array.isArray(E.props)) E.props = [];
  E.props = E.props.filter(p => p && p.id);
  E.terraces = []; E.faces = []; E.walls = load(KEY_W, []);
  if (!Array.isArray(E.walls)) E.walls = [];
  E.walls = E.walls.filter(w => w && Array.isArray(w.pts) && w.pts.length >= 2);
  E.bbox = r => { let a = 1e9, b = -1e9, c = 1e9, d = -1e9; r.forEach(([x, z]) => { a = Math.min(a, x); b = Math.max(b, x); c = Math.min(c, z); d = Math.max(d, z); }); return [a, b, c, d]; };
  E.tH = (t, x, z) => {
    if (!t.sloped) return t.ha;
    const dx = t.b[0] - t.a[0], dz = t.b[1] - t.a[1], l2 = dx*dx + dz*dz || 1;
    const k = Math.min(1, Math.max(0, ((x - t.a[0])*dx + (z - t.a[1])*dz) / l2));
    return t.ha + (t.hb - t.ha)*k;
  };
  E.terraceAt = (x, z, skip) => { for (let i = E.terraces.length - 1; i >= 0; i--) { const t = E.terraces[i];
    if (t.id === skip || x < t.bb[0] || x > t.bb[1] || z < t.bb[2] || z > t.bb[3]) continue; if (inPoly(x, z, t.ring)) return t; } return null; };
  E.surfH = (x, z, skip) => { const t = E.terraceAt(x, z, skip); return t ? E.tH(t, x, z) : heightN(x, z); };
  E.FG = null;
  // terreny fi (v8)
  E.heightAt = (x, z, skip) => { if (skip === undefined && E.FG && E.FG.ready) { const v = E.fineH(x, z); if (v !== null) return v; } return E.surfH(x, z, skip); };
    }],
    [232, () => {
  // ---- pedra seca per als murs
  E.stoneTex = (() => { const cv = document.createElement('canvas'); cv.width = cv.height = 256; const c = cv.getContext('2d');
    c.fillStyle = '#6f604c'; c.fillRect(0, 0, 256, 256);
    const cols = ['#bfae8f', '#a99677', '#cdbf a3'.replace(' ', ''), '#9d8a6b', '#b5a382', '#c4b08c'];
    let y = 0, seed = 7; const rnd = () => (seed = (seed*16807) % 2147483647) / 2147483647;
    while (y < 256) { const h = 20 + rnd()*16; let x = -rnd()*30;
      while (x < 256) { const w = 26 + rnd()*40; c.fillStyle = cols[(rnd()*cols.length) | 0];
        c.beginPath(); c.roundRect(x + 2, y + 2, w - 4, h - 4, 7); c.fill();
        c.fillStyle = 'rgba(0,0,0,.18)'; c.fillRect(x + 3, y + h - 7, w - 6, 3); x += w; }
      y += h; }
    const t = new THREE.CanvasTexture(cv); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; return t; })();
  E.wallMat = new THREE.MeshStandardMaterial({map:E.stoneTex, roughness:1, side:THREE.DoubleSide, polygonOffset:true, polygonOffsetFactor:-4, polygonOffsetUnits:-8});
  E.tess = new TessellateModifier(2.0, 9);
  E.tObjs = new Map(); E.tLayer = new THREE.Group();
  E.scene.add(E.tLayer);
  E.TAL = 1.5;
  // talús: 1 de pujada per 1,5 d'avançada (uns 34°)
  E.segD = (x, z, a, b) => { const dx = b[0]-a[0], dz = b[1]-a[1], l2 = dx*dx + dz*dz || 1e-9, k = Math.max(0, Math.min(1, ((x-a[0])*dx + (z-a[1])*dz)/l2)), px = a[0] + dx*k, pz = a[1] + dz*k; return [Math.hypot(x - px, z - pz), px, pz]; };
  // vores automàtiques (per defecte): talús on el desnivell és petit, mur de pedra on és gran. L'usuari ho pot canviar (murAuto = false).
  E.TAL_MAX = 1.5; E.talVer = 0;
  E.manualTal = o => { if (!o || o.murAuto === false) return; o.tal = E.talSegs(o).map(([a, b]) => [a.slice(), b.slice()]); o.talAll = false; o.murAuto = false; };
  E.autoTal = t => { if (t._at && t._atV === E.talVer) return t._at;
    const R = t.ring, sgn = Math.sign(R.reduce((a, [x, z], i) => { const [x2, z2] = R[(i+1) % R.length]; return a + x*z2 - x2*z; }, 0)) || 1, out = [];
    for (let i = 0; i < R.length; i++) { const [x0, z0] = R[i], [x1, z1] = R[(i+1) % R.length], len = Math.hypot(x1-x0, z1-z0); if (len < 1e-3) continue;
      const nx = sgn*(z1-z0)/len, nz = -sgn*(x1-x0)/len, n = Math.max(1, Math.round(len/2)); let worst = 0;   // una vora entera es decideix pel pitjor tros (així no surten talussos aïllats)
      for (let s = 0; s < n; s++) { const f = (s + .5)/n, mx = x0 + (x1-x0)*f, mz = z0 + (z1-z0)*f, ox = mx + nx*.8, oz = mz + nz*.8, nb = E.terraceAt(ox, oz, t.id);
        worst = Math.max(worst, Math.abs(E.tH(t, mx, mz) - (nb ? E.tH(nb, ox, oz) : heightN(ox, oz)))); }
      if (worst <= E.TAL_MAX) out.push([[x0, z0], [x1, z1]]); }
    t._at = out; t._atV = E.talVer; return out; };
  E.talSegs = t => { if (t.mode === 'natural') return []; if (t.murAuto !== false) return E.autoTal(t); if (t.talAll) return t.ring.map((v, i) => [v, t.ring[(i+1) % t.ring.length]]); return t.tal || []; };
  E.isTal = (x, z) => E.faces.some(t => E.talSegs(t).some(([a, b]) => E.segD(x, z, a, b)[0] < .35));
  E.brushD = (x, z) => { if (!E.FG || !E.FG.ready || !E.FG.F0) return 0; const G = E.FG, fi = (x - G.x0)/G.cs, fj = (z - G.z0)/G.cs; if (fi < 0 || fj < 0 || fi > G.nx - 1.001 || fj > G.nz - 1.001) return 0;
    const i = fi | 0, j = fj | 0, a = fi - i, b = fj - j, k = j*G.nx + i, D = q => G.F[q] - G.F0[q]; return D(k)*(1-a)*(1-b) + D(k+1)*a*(1-b) + D(k+G.nx)*(1-a)*b + D(k+G.nx+1)*a*b; };
  E.saveTerraces = () => { store(KEY_T, E.props.map(({bb, ring, _m, _at, _atV, ...t}) => t)); store(KEY_W, E.walls); };
    }],
    [493, () => {
  // ---- v5: els murs tallen la finca en bancals (no hi pot haver solapaments ni forats)
  E.PCv = polygonClipping;
  E.opn = r => { const o = r.map(q => [q[0], q[1]]); if (o.length > 1 && o[0][0] === o[o.length-1][0] && o[0][1] === o[o.length-1][1]) o.pop(); return o; };
  E.meanIn = r => { let m = 0, n = 0; const bb = E.bbox(r), st = Math.max(1, Math.sqrt((bb[1]-bb[0])*(bb[3]-bb[2]))/60); for (let x = bb[0]; x <= bb[1]; x += st) for (let z = bb[2]; z <= bb[3]; z += st) if (inPoly(x, z, r)) { m += heightN(x, z); n++; } if (!n) { const c = centroid(r); return heightN(c[0], c[1]); } return m/n; };
  E.reliefIn = r => { let mn = 1e9, mx = -1e9; const bb = E.bbox(r), st = Math.max(1, Math.sqrt((bb[1]-bb[0])*(bb[3]-bb[2]))/40); for (let x = bb[0]; x <= bb[1]; x += st) for (let z = bb[2]; z <= bb[3]; z += st) if (inPoly(x, z, r)) { const v = heightN(x, z); mn = Math.min(mn, v); mx = Math.max(mx, v); } return mx > mn ? mx - mn : 0; };
  E.segQuad = (a, b, e) => { const dx = b[0]-a[0], dz = b[1]-a[1], l = Math.hypot(dx, dz) || 1, ux = dx/l*e, uz = dz/l*e;
    return [[a[0]-ux-uz, a[1]-uz+ux], [b[0]+ux-uz, b[1]+uz+ux], [b[0]+ux+uz, b[1]+uz-ux], [a[0]-ux+uz, a[1]-uz-ux], [a[0]-ux-uz, a[1]-uz+ux]]; };
  E.edgeDist = (p, r) => { let d = 1e9; r.forEach(([x0, z0], i) => { const [x1, z1] = r[(i+1) % r.length], dx = x1-x0, dz = z1-z0, l2 = dx*dx + dz*dz || 1, k = Math.max(0, Math.min(1, ((p[0]-x0)*dx + (p[1]-z0)*dz)/l2)); d = Math.min(d, Math.hypot(p[0]-x0-dx*k, p[1]-z0-dz*k)); }); return d; };
  E.repartition();
  E.drawMask();
  E.terraces.forEach(E.buildTerrace);
  E.beds.forEach(E.renderBed);
  E.paths.forEach(q => E.buildPath(q));
  E.buildBoundary();
  E.reAll = () => { E.repartition(); E.refreshAll(); };
    }],
  ];

  function terraceStats(t) {
    let wmax = 0, wsum = 0, wn = 0;
    const R = t.ring, sgn = Math.sign(R.reduce((a, [x, z], i) => { const [x2, z2] = R[(i+1) % R.length]; return a + x*z2 - x2*z; }, 0)) || 1;
    for (let i = 0; i < R.length; i++) { const [x0, z0] = R[i], [x1, z1] = R[(i+1) % R.length], len = Math.hypot(x1-x0, z1-z0) || 1;
      const nx = sgn*(z1-z0)/len, nz = -sgn*(x1-x0)/len, n = Math.max(1, Math.ceil(len/1));
      for (let s = 0; s <= n; s++) { const x = x0 + (x1-x0)*s/n, z = z0 + (z1-z0)*s/n, d = Math.abs(E.tH(t, x, z) - E.heightAt(x + nx*.3, z + nz*.3, t.id)); wmax = Math.max(wmax, d); wsum += d; wn++; } }
    let vol = 0; const [a, b, c, d] = t.bb;
    for (let x = a; x <= b; x += 1) for (let z = c; z <= d; z += 1) if (inPoly(x, z, R)) vol += Math.abs(E.tH(t, x, z) - heightN(x, z));
    const slope = t.sloped ? Math.abs(t.hb - t.ha) / (Math.hypot(t.b[0]-t.a[0], t.b[1]-t.a[1]) || 1) * 100 : 0;
    return {area:areaOf(R), wmax, wavg:wsum/(wn || 1), vol, slope};
  }

  function pathGap(x, z) { return E.maskPaths().some(q => { if (q.kind === 'escales') return false; const {w, m} = E.corridor(q), lim = w/2 + m*.8;
    for (let i = 0; i < q.pts.length - 1; i++) { const [x0, z0] = q.pts[i], [x1, z1] = q.pts[i+1], dx = x1-x0, dz = z1-z0, l2 = dx*dx + dz*dz || 1, k = Math.max(0, Math.min(1, ((x-x0)*dx + (z-z0)*dz)/l2)); if (Math.hypot(x - x0 - dx*k, z - z0 - dz*k) < lim) return true; } return false; }); }

  function buildTerrace(t) {
    if (E.tObjs.has(t.id)) { const o = E.tObjs.get(t.id); E.tLayer.remove(o); E.disposeObj(o); E.tObjs.delete(t.id); }
    const noCap = !!E.FG;   // v8: el terra el fa el terreny fi; aquí només el mur de pedra
    t.bb = E.bbox(t.ring);
    const grp = new THREE.Group(); grp.userData.terrace = t.id;
    if (!noCap) {
    // superfície
    const shape = new THREE.Shape(t.ring.map(([x, z]) => new THREE.Vector2(x, z)));
    let g = new THREE.ShapeGeometry(shape); g.deleteAttribute('normal'); g.deleteAttribute('uv');
    g = E.tess.modify(g.index ? g.toNonIndexed() : g);
    const P = g.attributes.position, UV = new Float32Array(P.count*2);
    for (let i = 0; i < P.count; i++) { const x = P.getX(i), z = P.getY(i); P.setXYZ(i, x, E.tH(t, x, z), z); UV[i*2] = (x + HALF)/(2*HALF); UV[i*2+1] = 1 - (z + HALF)/(2*HALF); }
    g.setAttribute('uv', new THREE.BufferAttribute(UV, 2));
    { const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(); a.fromBufferAttribute(P, 0); b.fromBufferAttribute(P, 1); c.fromBufferAttribute(P, 2);
      if (b.sub(a).cross(c.sub(a)).y < 0) for (let i = 0; i < P.count; i += 3) { for (const At of [P, g.attributes.uv]) { const s = At.itemSize; for (let k = 0; k < s; k++) { const t1 = At.array[(i+1)*s+k]; At.array[(i+1)*s+k] = At.array[(i+2)*s+k]; At.array[(i+2)*s+k] = t1; } } } }
    g.computeVertexNormals();
    const cap = new THREE.Mesh(g, E.capMat); cap.receiveShadow = true; cap.castShadow = true; cap.customDepthMaterial = E.capDepth; grp.add(cap);
    }
    // murs de pedra seca: del terreny de fora fins al bancal
    const R = t.ring, sgn = Math.sign(R.reduce((a, [x, z], i) => { const [x2, z2] = R[(i+1) % R.length]; return a + x*z2 - x2*z; }, 0)) || 1;
    const wp = [], wu = [], wi = []; let acc = 0, vi = 0;
    for (let i = 0; i < R.length; i++) {
      const [x0, z0] = R[i], [x1, z1] = R[(i+1) % R.length], len = Math.hypot(x1-x0, z1-z0) || 1;
      const nx = sgn*(z1-z0)/len, nz = -sgn*(x1-x0)/len, n = Math.max(1, Math.ceil(len/0.4));
      for (let s = 0; s <= n; s++) { const x = x0 + (x1-x0)*s/n, z = z0 + (z1-z0)*s/n;
        const fr = E.FG && E.FG.ready, off = fr ? Math.max(.7, E.FG.cs*1.3) : .3, ox = x + nx*off, oz = z + nz*off, nb = E.terraceAt(ox, oz, t.id);
        const hi = E.tH(t, x, z) + (fr ? E.brushD(x - nx*off, z - nz*off) : 0);
        let go = nb ? E.tH(nb, ox, oz) : heightN(ox, oz); if (fr) { const v = E.fineH(ox, oz); if (v !== null) go = v; }
        const shared = (nb && go >= hi - .02) || Math.abs(hi - go) < .12 || E.pathGap(x, z) || E.isTal(x, z);   // el mur el fa el bancal de dalt; on passa un camí, s'obre
        const y0 = shared ? hi : Math.min(hi, go) - .8, y1 = shared ? hi : Math.max(hi, go) + .06, u = (acc + len*s/n)/1.4;
        wp.push(x, y0, z, x, y1, z); wu.push(u, y0/1.1, u, y1/1.1);
        if (s) { const a = vi - 2; wi.push(a, a+2, a+1, a+1, a+2, a+3); } vi += 2; }
      acc += len;
    }
    const wg = new THREE.BufferGeometry(); wg.setAttribute('position', new THREE.Float32BufferAttribute(wp, 3)); wg.setAttribute('uv', new THREE.Float32BufferAttribute(wu, 2)); wg.setIndex(wi); wg.computeVertexNormals();
    const wall = new THREE.Mesh(wg, E.wallMat); wall.castShadow = true; wall.receiveShadow = true; wall.userData.wall = t.id; grp.add(wall);
    E.tObjs.set(t.id, grp); E.tLayer.add(grp);
    E.setLabel('t' + t.id, t.name, () => { const c = centroid(t.ring); return [c[0], E.heightAt(c[0], c[1]) + 1, c[1]]; }, 't');
  }

  function cutPolys() { const out = [];
    E.walls.forEach(w => { if (w.open) return; const P = w.pts.map(q => [...q]), ext = (i, j) => { const dx = P[i][0]-P[j][0], dz = P[i][1]-P[j][1], l = Math.hypot(dx, dz) || 1; P[i] = [P[i][0] + dx/l*.12, P[i][1] + dz/l*.12]; };
      ext(0, 1); ext(P.length - 1, P.length - 2); for (let i = 0; i < P.length - 1; i++) out.push([E.segQuad(P[i], P[i+1], .02)]); });
    return out; }

  function interiorPt(r) { const bb = E.bbox(r), c = centroid(r); let best = inPoly(c[0], c[1], r) ? c : null, bd = best ? E.edgeDist(c, r) : -1;
    for (let i = 1; i < 14; i++) for (let j = 1; j < 14; j++) { const x = bb[0] + (bb[1]-bb[0])*i/14, z = bb[2] + (bb[3]-bb[2])*j/14; if (!inPoly(x, z, r)) continue; const d = E.edgeDist([x, z], r); if (d > bd) { bd = d; best = [x, z]; } }
    return best || c; }

  function repartition() {
    let rings = [E.opn(E.fincaRing)];
    try { const cuts = E.cutPolys(); if (cuts.length) rings = E.PCv.difference([E.fincaRing], ...cuts).map(pl => E.opn(pl[0])).filter(r => r.length >= 3 && areaOf(r) > 1); } catch (e) { console.warn(e); }
    const used = new Set(), next = [];
    rings.sort((a, b) => areaOf(b) - areaOf(a)).forEach(r => {
      let p = E.props.find(o => !used.has(o) && o.anchor && inPoly(o.anchor[0], o.anchor[1], r));
      if (!p) p = {id:'t' + Math.random().toString(36).slice(2, 9), auto:true, autoName:true, talAll:!!E.walls.length};   // los bancales nuevos nacen con talud (se ve mejor); el muro de piedra se elige después
      used.add(p); p.ring = r; p.bb = E.bbox(r); p.anchor = E.interiorPt(r); p._m = E.meanIn(r);
      // v13: si el tros ha canviat molt de mida (un mur nou, un mur esborrat) o un «Llano» tapa massa desnivell, torna al valor automàtic
      const A = areaOf(r); if (!p.auto && ((p._a && (A > p._a*1.5 || A < p._a/1.5)))) p.auto = true; p._a = A;
      next.push(p); });
    E.props = next.sort((a, b) => b._m - a._m);   // de dalt a baix
    E.props.forEach(p => {
      // per defecte, pla només si el tros ja és gairebé pla; si té molt desnivell (o és un tros petit), es queda natural i l'usuari tria
      if (p.auto) { const big = areaOf(p.ring) >= 12, dz = E.reliefIn(p.ring); p.mode = E.walls.length && big && dz <= 2.5 ? 'pla' : 'natural'; p.ha = p.hb = +p._m.toFixed(2); p.a = p.b = null; }
      if (p.mode === 'incl' && !p.a) E.defaultAB(p);
      p.sloped = p.mode === 'incl'; });
    const named = E.props.filter(p => p.autoName).sort((a, b) => b._m - a._m); let k = 1;   // Bancal 1 = el de més amunt
    named.forEach(p => { while (E.props.some(o => !o.autoName && o.name === 'Bancal ' + k)) k++; p.name = E.walls.length ? 'Bancal ' + k++ : 'Toda la finca'; });
    E.faces = E.props; E.terraces = E.props.filter(p => p.mode !== 'natural');
    [...E.tObjs.keys()].forEach(id => { if (!E.terraces.some(t => t.id === id)) { const o = E.tObjs.get(id); E.tLayer.remove(o); E.disposeObj(o); E.tObjs.delete(id); } });
    [...E.labels.keys()].forEach(id => { if (id[0] === 't' && !E.props.some(p => 't' + p.id === id)) E.delLabel(id); });
    E.props.filter(p => p.mode === 'natural').forEach(p => E.setLabel('t' + p.id, p.name, () => [p.anchor[0], heightN(p.anchor[0], p.anchor[1]) + 1, p.anchor[1]], 't'));
  }
}
