// @ts-nocheck — part de l'editor portat del prototip v13.5. E és l'estat compartit de l'editor;
// les peces comunes són a comu.js. L'ordre d'execució el marca el número de cada pas (línia original).
import {THREE, OrbitControls, TessellateModifier, polygonClipping, History, exportJSON, exportFileName, parseImport,
  $, PKIND, fmt, CLEAR, KEY, KEY_T, KEY_W, KEY_L, inPoly, areaOf, centroid, msg, tools, FS, onboarding, load, store,
  S, HALF, STEP, N, H, heightN} from '../comu.js';

export default function (E) {
  E.fineH = fineH; E.buildFine = buildFine; E.applyStroke = applyStroke; E.recomputeFine = recomputeFine; E.paintFine = paintFine; E.stripes = stripes; E.outCat = outCat; E.schedFine = schedFine; E.schedPaint = schedPaint;
  return [
    [558, () => {
  // ---- v8 · un sol terreny fi: relleu → bancals (amb murs com a esglaó) → camins → retocs amb pinzell
  E.COARSE = matchMedia('(pointer:coarse)').matches || Math.min(screen.width, screen.height) < 700;
  E.CS = E.COARSE ? 1.0 : 0.5;
  // qualitat segons el dispositiu
  if (E.COARSE) E.sun.shadow.mapSize.set(2048, 2048);
  E.curSess = () => { try { return E.sess; } catch (e) { return null; } };
  E.KEY_B = 'finca3d.v5.modelat';
  E.strokes = load(E.KEY_B, []);
  if (!Array.isArray(E.strokes)) E.strokes = [];
  E.hiRing = null;
  E.fineMesh = null;
  E.paintCv = document.createElement('canvas'); E.ptx = E.paintCv.getContext('2d'); E.paintTex = new THREE.CanvasTexture(E.paintCv);
  E.paintTex.flipY = false;
  E.UF = {uPaint:{value:E.paintTex}, uPB:{value:new THREE.Vector4(0, 0, 1, 1)}, uStone:{value:E.stoneTex}};
  E.fineMat = new THREE.MeshStandardMaterial({map:E.tex, roughness:.95, metalness:0, flatShading:true});
  E.fineMat.onBeforeCompile = sh => { E.groundShader(sh); Object.assign(sh.uniforms, E.UF);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWP;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvWP = position;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vWP; uniform sampler2D uPaint; uniform vec4 uPB; uniform sampler2D uStone;')
      .replace('#include <color_fragment>', `{ vec3 fn = normalize(cross(dFdx(vWP), dFdy(vWP))); float st = 1.0 - smoothstep(.42, .62, abs(fn.y));
          vec3 sc = pow(texture2D(uStone, vec2((abs(fn.x) > abs(fn.z) ? vWP.z : vWP.x)*.55, vWP.y*.85)).rgb, vec3(2.2));
          diffuseColor.rgb = mix(diffuseColor.rgb, sc, st);
          vec4 pc = texture2D(uPaint, (vWP.xz - uPB.xy)/uPB.zw); diffuseColor.rgb = mix(diffuseColor.rgb, pow(pc.rgb, vec3(2.2)), pc.a*(1.0 - st)); }
        #include <color_fragment>`); };
  E.nearestOn = (x, z, r) => { let best = null, bd = 1e9;   // punt més proper d'un anell
    for (let i = 0; i < r.length; i++) { const [x0, z0] = r[i], [x1, z1] = r[(i+1) % r.length], dx = x1-x0, dz = z1-z0, l2 = dx*dx + dz*dz || 1, k = Math.max(0, Math.min(1, ((x-x0)*dx + (z-z0)*dz)/l2)), px = x0 + dx*k, pz = z0 + dz*k, d = Math.hypot(x - px, z - pz); if (d < bd) { bd = d; best = [px, pz, d]; } }
    return best; };
  E.fineT = null; E.paintQ = false; E._str = null;
  E.outArea = () => E.outCat().reduce((a, p) => a + areaOf(p[0]) - p.slice(1).reduce((b, r) => b + areaOf(r), 0), 0);
  E.maskPaths = () => { const S = E.curSess(); return S && S.q && !E.paths.includes(S.q) ? [...E.paths, S.q] : E.paths; };
  E.buildFine();
  E.recomputeFine();
  E.drawMask();
  E.terraces.forEach(E.buildTerrace);
  E.zones.forEach(E.buildZone);
  E.beds.forEach(E.renderBed);
  E.paths.forEach(q => E.buildPath(q));
  E.buildBoundary();
  E.refreshAll = () => { E.talVer++; if (E.FG) E.recomputeFine(); E.drawMask(); E.terraces.forEach(E.buildTerrace); E.zones.forEach(E.buildZone); E.beds.forEach(E.renderBed); E.paths.forEach(q => E.buildPath(q)); E.buildBoundary(); E.renderLegend(); };
    }],
  ];

  function fineH(x, z) { const G = E.FG, fi = (x - G.x0)/G.cs, fj = (z - G.z0)/G.cs; if (fi < 0 || fj < 0 || fi > G.nx - 1.001 || fj > G.nz - 1.001) return null;
    const i = fi | 0, j = fj | 0, a = fi - i, b = fj - j, k = j*G.nx + i, F = G.F; return F[k]*(1-a)*(1-b) + F[k+1]*a*(1-b) + F[k+G.nx]*(1-a)*b + F[k+G.nx+1]*a*b; }

  // ---- talús com a ENVOLUPANT (un sol càlcul, no depèn de l'ordre dels bancals)
  // Fonts: els vèrtexs que són sobre una vora en talús. Una vora és talús si QUALSEVOL dels dos bancals que toca la marca així,
  // i hi val l'alçada del bancal de DALT (la línia dibuixada és la vora de dalt; el talús ocupa el bancal de baix).
  // Des d'aquí, l'alçada pot baixar o pujar com a molt 1 m cada E.TAL m (1:1,5). El terreny natural i el de fora de la finca
  // es retallen i s'omplen fins a encaixar; un bancal pla només s'omple (si és el de baix), mai es retalla ni es travessa.
  function talEnvelope(G, PL) { const {nx, nz, cs, x0, z0, base, F, X, Z} = G, n = nx*nz, s = 1/E.TAL;
    const Lo = new Float32Array(n).fill(-1e9), Up = new Float32Array(n).fill(1e9), src = new Uint8Array(n);
    const flat = E.faces.filter(f => f.mode !== 'natural'), r0 = cs*.75;
    E.faces.forEach(t => E.talSegs(t).forEach(([a, b]) => { const sb = [Math.min(a[0], b[0]) - cs, Math.max(a[0], b[0]) + cs, Math.min(a[1], b[1]) - cs, Math.max(a[1], b[1]) + cs];
      const i0 = Math.max(0, Math.floor((sb[0] - x0)/cs)), i1 = Math.min(nx - 1, Math.ceil((sb[1] - x0)/cs)), j0 = Math.max(0, Math.floor((sb[2] - z0)/cs)), j1 = Math.min(nz - 1, Math.ceil((sb[3] - z0)/cs));
      for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const k = j*nx + i, r = E.segD(X[k], Z[k], a, b); if (r[0] > r0) continue;
        let hi = E.tH(t, r[1], r[2]), lo = hi;   // alçades dels bancals plans que toquen aquest punt
        flat.forEach(f => { if (f === t) return; const bb = f.bb || E.bbox(f.ring); if (r[1] < bb[0] - cs || r[1] > bb[1] + cs || r[2] < bb[2] - cs || r[2] > bb[3] + cs) return;
          const nb = E.nearestOn(r[1], r[2], f.ring); if (nb[2] > cs*1.2) return; const h = E.tH(f, r[1], r[2]); hi = Math.max(hi, h); lo = Math.min(lo, h); });
        if (t.mode === 'natural') { hi = Math.max(hi, base[k]); lo = Math.min(lo, base[k]); }
        Lo[k] = Math.max(Lo[k], hi); Up[k] = Math.min(Up[k], lo); src[k] = 1; } }));
    // propagació (distància de xamfrà, 8 veïns, dues passades). Un bancal pla deixa passar el talús només si l'omple (és més baix).
    const d1 = cs*s, d2 = cs*Math.SQRT2*s;
    const relax = (k, m, d) => { const lo = Lo[m] - d; if (lo > Lo[k]) { if (!PL[k] || src[k] || lo > F[k] + .01) Lo[k] = lo; }
      if (!PL[k]) { const up = Up[m] + d; if (up < Up[k]) Up[k] = up; } };
    for (let pass = 0; pass < 2; pass++) {
      for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const k = j*nx + i;
        if (i > 0) relax(k, k - 1, d1); if (j > 0) { relax(k, k - nx, d1); if (i > 0) relax(k, k - nx - 1, d2); if (i < nx - 1) relax(k, k - nx + 1, d2); } }
      for (let j = nz - 1; j >= 0; j--) for (let i = nx - 1; i >= 0; i--) { const k = j*nx + i;
        if (i < nx - 1) relax(k, k + 1, d1); if (j < nz - 1) { relax(k, k + nx, d1); if (i < nx - 1) relax(k, k + nx + 1, d2); if (i > 0) relax(k, k + nx - 1, d2); } } }
    for (let k = 0; k < n; k++) {
      if (src[k]) { F[k] = Lo[k]; continue; }                       // la vora de dalt del talús
      if (PL[k]) { if (Lo[k] > F[k]) F[k] = Lo[k]; continue; }      // bancal de baix: el talús se'l menja una mica
      F[k] = Math.max(Lo[k], Math.min(Up[k], F[k])); }              // terreny natural: retalla i omple
    // a la vora de la malla fina, tornar suaument al terreny real (sense graó amb el de fora)
    const B = Math.min(6, Math.floor(Math.min(nx, nz)/4));
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const e = Math.min(i, j, nx - 1 - i, nz - 1 - j); if (e >= B) continue; const k = j*nx + i, w = e/B; F[k] = base[k] + (F[k] - base[k])*w*w*(3 - 2*w); }
  }

  function buildFine() {
    if (E.fineMesh) { E.scene.remove(E.fineMesh); E.fineMesh.geometry.dispose(); }
    const bb = E.bbox(E.fincaRing), M = 30, x0 = Math.floor((bb[0] - M)/E.CS)*E.CS, z0 = Math.floor((bb[2] - M)/E.CS)*E.CS;
    const nx = Math.ceil((bb[1] + M - x0)/E.CS) + 1, nz = Math.ceil((bb[3] + M - z0)/E.CS) + 1, n = nx*nz;
    const base = new Float32Array(n), pos = new Float32Array(n*3), uvA = new Float32Array(n*2), idx = new Uint32Array((nx-1)*(nz-1)*6);
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) base[j*nx + i] = heightN(x0 + i*E.CS, z0 + j*E.CS);
    let q = 0; for (let j = 0; j < nz - 1; j++) for (let i = 0; i < nx - 1; i++) { const a = j*nx + i, b = a + 1, c = a + nx, d = c + 1; idx[q++] = a; idx[q++] = c; idx[q++] = b; idx[q++] = b; idx[q++] = c; idx[q++] = d; }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uvA, 2)); g.setIndex(new THREE.BufferAttribute(idx, 1));
    E.FG = {x0, z0, nx, nz, cs:E.CS, base, F:new Float32Array(n), X:new Float32Array(n), Z:new Float32Array(n), ready:false};
    E.fineMesh = new THREE.Mesh(g, E.fineMat); E.fineMesh.receiveShadow = true; E.fineMesh.castShadow = true; E.scene.add(E.fineMesh);
    const W = (nx - 1)*E.CS, D = (nz - 1)*E.CS, px = Math.min(2048, Math.ceil(Math.max(W, D)/.2)); E.paintCv.width = Math.round(px*W/Math.max(W, D)); E.paintCv.height = Math.round(px*D/Math.max(W, D));
    E.UF.uPB.value.set(x0, z0, W, D); E.paintTex.needsUpdate = true;
  }

  function applyStroke(st, F) { const G = E.FG, r = st.r;
    st.pts.forEach(([cx, cz]) => { const i0 = Math.max(0, Math.floor((cx - r - G.x0)/G.cs)), i1 = Math.min(G.nx - 1, Math.ceil((cx + r - G.x0)/G.cs)), j0 = Math.max(0, Math.floor((cz - r - G.z0)/G.cs)), j1 = Math.min(G.nz - 1, Math.ceil((cz + r - G.z0)/G.cs));
      for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const k = j*G.nx + i, d = Math.hypot(G.x0 + i*G.cs - cx, G.z0 + j*G.cs - cz); if (d > r) continue;
        const t = 1 - (d/r)*(d/r), w = t*t*(st.s || .5);
        if (st.mode === 'aplanar') F[k] += (st.h - F[k])*w;
        else if (st.mode === 'pujar') F[k] += .12*w; else if (st.mode === 'baixar') F[k] -= .12*w;
        else if (i > 0 && j > 0 && i < G.nx - 1 && j < G.nz - 1) { const av = (F[k-1] + F[k+1] + F[k-G.nx] + F[k+G.nx] + F[k-G.nx-1] + F[k-G.nx+1] + F[k+G.nx-1] + F[k+G.nx+1])/8; F[k] += (av - F[k])*w; } } }); }

  function recomputeFine() {
    E.talVer++; if (!E.FG) return; const T0 = performance.now(); const G = E.FG, {nx, nz, cs, x0, z0, base, F, X, Z} = G, snapD = cs*1.05;
    const fin = E.faces.map(f => ({f, bb:f.bb || E.bbox(f.ring)})), PL = new Uint8Array(nx*nz);
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const k = j*nx + i; let x = x0 + i*cs, z = z0 + j*cs, h = base[k], ring = null;
      let hit = fin.find(o => x >= o.bb[0] - .01 && x <= o.bb[1] + .01 && z >= o.bb[2] - .01 && z <= o.bb[3] + .01 && inPoly(x, z, o.f.ring));
      if (!hit && inPoly(x, z, E.fincaRing)) { let bd = 1e9; fin.forEach(o => { if (x < o.bb[0] - 1 || x > o.bb[1] + 1 || z < o.bb[2] - 1 || z > o.bb[3] + 1) return; const nb = E.nearestOn(x, z, o.f.ring); if (nb[2] < bd) { bd = nb[2]; hit = o; } }); }   // la ranura entre dos bancals
      if (hit) { ring = hit.f.ring; if (hit.f.mode !== 'natural') h = E.tH(hit.f, x, z); } else if (!inPoly(x, z, E.fincaRing)) ring = E.fincaRing;
      if (ring) { const nb = E.nearestOn(x, z, ring); if (nb && nb[2] < snapD) { x = nb[0]; z = nb[1]; } }   // el mur queda just a la línia
      X[k] = x; Z[k] = z; F[k] = h; PL[k] = hit && hit.f.mode !== 'natural' ? 1 : 0; }
    talEnvelope(G, PL);
    E.maskPaths().forEach(q => { if (q.kind === 'escales' || q.pts.length < 2) return; const pl = E.pathPlan(q), Sm = pl.Sm, {w, m} = E.corridor(q), lim = w/2 + m;
      const pb = E.bbox(q.pts), i0 = Math.max(0, Math.floor((pb[0] - lim - x0)/cs)), i1 = Math.min(nx - 1, Math.ceil((pb[1] + lim - x0)/cs)), j0 = Math.max(0, Math.floor((pb[2] - lim - z0)/cs)), j1 = Math.min(nz - 1, Math.ceil((pb[3] + lim - z0)/cs));
      const segs = []; let acc = 0; for (let i = 0; i < q.pts.length - 1; i++) { const [a, b] = [q.pts[i], q.pts[i+1]], L = Math.hypot(b[0]-a[0], b[1]-a[1]) || 1e-6; segs.push([a, b, L, acc]); acc += L; }
      const prof = s => { let lo = 0, hi = Sm.length - 1; while (hi - lo > 1) { const md = (lo + hi) >> 1; Sm[md].s < s ? lo = md : hi = md; } const A = Sm[lo], B = Sm[hi], t = B.s > A.s ? Math.min(1, Math.max(0, (s - A.s)/(B.s - A.s))) : 0; return A.g + (B.g - A.g)*t; };
      for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const k = j*nx + i, x = X[k], z = Z[k]; let bd = 1e9, bs = 0;
        segs.forEach(([a, b, L, s0]) => { const dx = b[0]-a[0], dz = b[1]-a[1], t = Math.max(0, Math.min(1, ((x-a[0])*dx + (z-a[1])*dz)/(L*L))), d = Math.hypot(x - a[0] - dx*t, z - a[1] - dz*t); if (d < bd) { bd = d; bs = s0 + L*t; } });
        if (bd >= lim) continue; const e = bd <= w/2 + .15 ? 1 : 1 - (bd - w/2 - .15)/(lim - w/2 - .15), wt = e*e*(3 - 2*e); F[k] += (prof(bs) - F[k])*wt; } });
    if (!G.F0 || G.F0.length !== F.length) G.F0 = new Float32Array(F.length); G.F0.set(F);
    E.strokes.forEach(st => E.applyStroke(st, F)); const S = E.curSess(); if (S && S.stroke) E.applyStroke(S.stroke, F);
    const IX = E.fineMesh.geometry.index.array; let q = 0;   // diagonal de cada quadret: la de menys desnivell (murs nets)
    for (let j = 0; j < nz - 1; j++) for (let i = 0; i < nx - 1; i++) { const a = j*nx + i, b = a + 1, c = a + nx, d = c + 1;
      if (Math.abs(F[a] - F[d]) < Math.abs(F[b] - F[c])) { IX[q++] = a; IX[q++] = c; IX[q++] = d; IX[q++] = a; IX[q++] = d; IX[q++] = b; }
      else { IX[q++] = a; IX[q++] = c; IX[q++] = b; IX[q++] = b; IX[q++] = c; IX[q++] = d; } }
    E.fineMesh.geometry.index.needsUpdate = true;
    const P = E.fineMesh.geometry.attributes.position.array, UVa = E.fineMesh.geometry.attributes.uv.array;
    for (let k = 0; k < nx*nz; k++) { P[k*3] = X[k]; P[k*3+1] = F[k]; P[k*3+2] = Z[k]; UVa[k*2] = (X[k] + HALF)/(2*HALF); UVa[k*2+1] = 1 - (Z[k] + HALF)/(2*HALF); }
    E.fineMesh.geometry.attributes.position.needsUpdate = true; E.fineMesh.geometry.attributes.uv.needsUpdate = true; E.fineMesh.geometry.computeBoundingSphere(); E.fineMesh.geometry.computeBoundingBox();
    G.ready = true; E.paintFine();
  }

  function paintFine() { if (!E.FG) return; const G = E.FG, sx = E.paintCv.width/((G.nx - 1)*G.cs), sz = E.paintCv.height/((G.nz - 1)*G.cs);
    const path = (P, close) => { E.ptx.beginPath(); P.forEach(([x, z], i) => { const X = (x - G.x0)*sx, Y = (z - G.z0)*sz; i ? E.ptx.lineTo(X, Y) : E.ptx.moveTo(X, Y); }); if (close) E.ptx.closePath(); };
    E.ptx.clearRect(0, 0, E.paintCv.width, E.paintCv.height); E.ptx.lineJoin = E.ptx.lineCap = 'round';
    if (!E.HID.z) E.zones.forEach(z => { if (z.ring.length < 3) return; path(z.ring, true); E.ptx.globalAlpha = .45; E.ptx.fillStyle = z.color; E.ptx.fill(); E.ptx.globalAlpha = 1; E.ptx.strokeStyle = z.color; E.ptx.lineWidth = .6*sx; E.ptx.stroke(); });
    if (!E.HID.p) E.maskPaths().forEach(q => { if (q.kind === 'escales' || q.pts.length < 2) return; const w = E.corridor(q).w; path(q.pts, false);
      E.ptx.lineCap = E.ptx.lineJoin = 'round';
      E.ptx.globalAlpha = .18; E.ptx.strokeStyle = '#6b5a36'; E.ptx.lineWidth = (w + 1.6)*sx; E.ptx.stroke();   // sombra suave de los bordes
      E.ptx.globalAlpha = .75; E.ptx.strokeStyle = '#a58b5c'; E.ptx.lineWidth = (w + .55)*sx; E.ptx.stroke();   // borde de tierra
      E.ptx.globalAlpha = .98; E.ptx.strokeStyle = q.kind === 'cotxe' ? '#d2bf96' : '#dcc9a0'; E.ptx.lineWidth = w*sx; E.ptx.stroke();   // firme
      E.ptx.globalAlpha = .45; E.ptx.strokeStyle = '#efe2c0'; E.ptx.lineWidth = w*.5*sx; E.ptx.stroke(); E.ptx.globalAlpha = 1; });
    (E.mode === 'limit' ? E.outCat() : []).forEach(poly => { E.ptx.beginPath(); poly.forEach(r => r.forEach(([x, z], i) => { const X = (x - G.x0)*sx, Y = (z - G.z0)*sz; i ? E.ptx.lineTo(X, Y) : E.ptx.moveTo(X, Y); })); E.ptx.closePath();
      E.ptx.globalAlpha = .28; E.ptx.fillStyle = '#f3e3c3'; E.ptx.fill('evenodd'); E.ptx.globalAlpha = .55; E.ptx.fillStyle = E.stripes(sx); E.ptx.fill('evenodd'); E.ptx.globalAlpha = 1; });
    if (E.hiRing) { path(E.hiRing, true); E.ptx.globalAlpha = .16; E.ptx.fillStyle = '#ff8a3d'; E.ptx.fill(); E.ptx.globalAlpha = 1; E.ptx.strokeStyle = '#ff8a3d'; E.ptx.lineWidth = .3*sx; E.ptx.stroke(); }
    E.ptx.globalAlpha = 1; E.paintTex.needsUpdate = true; }

  function stripes(sx) { if (!E._str) { const c = document.createElement('canvas'); c.width = c.height = 16; const g = c.getContext('2d'); g.strokeStyle = '#fff6e2'; g.lineWidth = 3; g.beginPath(); g.moveTo(-4, 20); g.lineTo(20, -4); g.moveTo(-4, 4); g.lineTo(4, -4); g.moveTo(12, 20); g.lineTo(20, 12); g.stroke(); E._str = E.ptx.createPattern(c, 'repeat'); } return E._str; }

  function outCat() { if (E.fincaRing.length < 3) return []; try { return polygonClipping.difference([[...E.fincaRing, E.fincaRing[0]]], [[...E.tr, E.tr[0]]]).filter(p => areaOf(p[0]) > 2); } catch { return []; } }

  function schedFine() { if (!E.FG || E.fineT) return; E.fineT = setTimeout(() => { E.fineT = null; E.recomputeFine(); if (!(E.sess && E.sess.stroke)) E.terraces.forEach(E.buildTerrace); E.paths.forEach(q => q.kind === 'escales' && E.buildPath(q)); E.beds.forEach(E.renderBed); E.buildBoundary(); if (typeof E.reseatMarks === 'function') E.reseatMarks(); }, 70); }

  function schedPaint() { if (!E.FG || E.paintQ) return; E.paintQ = true; requestAnimationFrame(() => { E.paintQ = false; E.paintFine(); }); }
}
