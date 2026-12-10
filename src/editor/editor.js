// @ts-nocheck — editor portat del prototip v13.5 (un sol fitxer). Es va partint en mòduls tipats pas a pas:
// vegeu docs/ESTAT.md. No canviïs comportament aquí sense una prova a e2e/.
import * as THREE from 'three';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import {TessellateModifier} from 'three/addons/modifiers/TessellateModifier.js';
import polygonClipping from 'polygon-clipping';
import {History} from '../core/history';
import {ToolManager} from '../core/tools';
import {exportJSON, exportFileName, parseImport} from '../model/export';

/** Arrenca l'editor. `FS` és el desat local (FincaStore); `onboarding` és la primera entrada. */
export async function boot({FS, onboarding, dataUrl}) {
const $ = id => document.getElementById(id);
const PKIND = {corriol:{w:1.2, m:1.6, G:1.0, win:4, nom:'Sendero a pie'}, cotxe:{w:3, m:3, G:.15, win:14, nom:'Camino de coche'}, escales:{w:1.2, m:0, G:9, win:0, nom:'Escaleras'}};
const fmt = (v, d=1) => v.toLocaleString('es-ES', {minimumFractionDigits:d, maximumFractionDigits:d});
const CLEAR = 2.0;               // alçada mínima de la càmera sobre el terra (m)
const KEY = 'finca3d.v5.horts', KEY_T = 'finca3d.v5.bancals', KEY_W = 'finca3d.v5.murs', KEY_L = 'finca3d.limit.v1';
// tot el desat passa per aquí → model de dades (src/model) dins d'un sol document local
const load = (k, d) => FS.load(k, d) ?? d;
const store = (k, v) => FS.store(k, v);
const tools = new ToolManager();

const inPoly = (x, z, r) => { let c = false; for (let i = 0, j = r.length-1; i < r.length; j = i++) { const [xi, zi] = r[i], [xj, zj] = r[j]; if ((zi > z) !== (zj > z) && x < (xj-xi)*(z-zi)/(zj-zi)+xi) c = !c; } return c; };
const areaOf = r => Math.abs(r.reduce((a, [x, z], i) => { const [x2, z2] = r[(i+1) % r.length]; return a + x*z2 - x2*z; }, 0)) / 2;
const centroid = r => r.reduce((a, [x, z]) => [a[0]+x/r.length, a[1]+z/r.length], [0, 0]);

const msg = t => { $('loadmsg').textContent = t; };
let S, HALF, STEP, N, H;
try {
  let [sj, img] = await Promise.all([
    fetch(dataUrl('scene.json')).then(r => { if (!r.ok) throw new Error('scene'); return r.json(); }),
    fetch(dataUrl('ortho.jpg')).then(r => r.blob())
  ]);
  const blob = img; img = await createImageBitmap(blob, {imageOrientation:'flipY'});
  S = sj; HALF = S.half; STEP = S.step; N = S.n;
  const bin = atob(S.heights_cm_b64), u8 = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i);
  const u16 = new Uint16Array(u8.buffer);
  H = new Float32Array(u16.length);
  for (let i = 0; i < u16.length; i++) H[i] = u16[i] / 100;
  $('load').style.opacity = 0;
  FS.setOrigin(S.centre_epsg25831[0], S.centre_epsg25831[1]);
  onboarding.start(S, blob, built => { $('load').style.opacity = 1; msg(built ? 'Construyendo tu finca…' : 'Cargando la finca…'); setTimeout(() => { try { start(img, built); } catch (e) { msg('Algo ha fallado al construir la finca.'); console.error(e); } }, 30); });
} catch (e) { msg('No se han podido cargar los datos. Vuelve a intentarlo.'); console.error(e); }

// relleu natural (IGN)
function heightN(x, z) {
  let fi = (x + HALF) / STEP, fj = (z + HALF) / STEP;
  fi = Math.min(Math.max(fi, 0), N - 1.001); fj = Math.min(Math.max(fj, 0), N - 1.001);
  const i = fi | 0, j = fj | 0, a = fi - i, b = fj - j, k = j * N + i;
  return H[k]*(1-a)*(1-b) + H[k+1]*a*(1-b) + H[k+N]*(1-a)*b + H[k+N+1]*a*b;
}
function start(img, fresh) {
  const canvas = $('c');
  const renderer = new THREE.WebGLRenderer({canvas, antialias:true, alpha:true});
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(45, 1, 0.5, 5000);

  // ---- bancals (terrasses): superfície = degradat entre A i B
  let props = load(KEY_T, []); if (!Array.isArray(props)) props = [];
  props = props.filter(p => p && p.id);
  let terraces = [], faces = [], walls = load(KEY_W, []); if (!Array.isArray(walls)) walls = [];
  walls = walls.filter(w => w && Array.isArray(w.pts) && w.pts.length >= 2);
  const bbox = r => { let a = 1e9, b = -1e9, c = 1e9, d = -1e9; r.forEach(([x, z]) => { a = Math.min(a, x); b = Math.max(b, x); c = Math.min(c, z); d = Math.max(d, z); }); return [a, b, c, d]; };
  const tH = (t, x, z) => {
    if (!t.sloped) return t.ha;
    const dx = t.b[0] - t.a[0], dz = t.b[1] - t.a[1], l2 = dx*dx + dz*dz || 1;
    const k = Math.min(1, Math.max(0, ((x - t.a[0])*dx + (z - t.a[1])*dz) / l2));
    return t.ha + (t.hb - t.ha)*k;
  };
  const terraceAt = (x, z, skip) => { for (let i = terraces.length - 1; i >= 0; i--) { const t = terraces[i];
    if (t.id === skip || x < t.bb[0] || x > t.bb[1] || z < t.bb[2] || z > t.bb[3]) continue; if (inPoly(x, z, t.ring)) return t; } return null; };
  const surfH = (x, z, skip) => { const t = terraceAt(x, z, skip); return t ? tH(t, x, z) : heightN(x, z); };
  let FG = null;   // terreny fi (v8)
  const heightAt = (x, z, skip) => { if (skip === undefined && FG && FG.ready) { const v = fineH(x, z); if (v !== null) return v; } return surfH(x, z, skip); };

  // ---- llums
  scene.add(new THREE.HemisphereLight(0xe3eef7, 0x6e5c47, 1.25));
  const sun = new THREE.DirectionalLight(0xfff1dc, 2.4);
  sun.position.set(-260, 260, 180); sun.castShadow = true;
  Object.assign(sun.shadow.camera, {left:-360, right:360, top:360, bottom:-360, near:10, far:1200});
  sun.shadow.mapSize.set(4096, 4096); sun.shadow.bias = -0.0012; sun.shadow.normalBias = 1.5;
  scene.add(sun);

  // ---- terreny
  const tex = new THREE.Texture(img); tex.colorSpace = THREE.SRGBColorSpace; tex.flipY = false;
  tex.anisotropy = renderer.capabilities.getMaxAnisotropy(); tex.needsUpdate = true;
  const pos = new Float32Array(N*N*3), uv = new Float32Array(N*N*2);
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const k = j*N + i;
    pos[k*3] = -HALF + i*STEP; pos[k*3+1] = H[k]; pos[k*3+2] = -HALF + j*STEP;
    uv[k*2] = i/(N-1); uv[k*2+1] = 1 - j/(N-1);
  }
  const idx = new Uint32Array((N-1)*(N-1)*6); let p = 0;
  for (let j = 0; j < N-1; j++) for (let i = 0; i < N-1; i++) {
    const a = j*N+i, b = a+1, c = a+N, d = c+1;
    idx[p++]=a; idx[p++]=c; idx[p++]=b; idx[p++]=b; idx[p++]=c; idx[p++]=d;
  }
  const tg = new THREE.BufferGeometry();
  tg.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  tg.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  tg.setIndex(new THREE.BufferAttribute(idx, 1)); tg.computeVertexNormals();
  const U = {uMode:{value:0}, uCont:{value:0}};
  const groundShader = sh => {
    Object.assign(sh.uniforms, U);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying float vWY;varying vec3 vGP;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvWY = position.y; vGP = position;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vWY;varying vec3 vGP;uniform float uMode;uniform float uCont;')
      .replace('#include <map_fragment>', `#include <map_fragment>
        { vec3 c = diffuseColor.rgb; vec3 cb = texture2D(map, vMapUv, 3.5).rgb; float l = dot(cb, vec3(.299,.587,.114));
          vec3 sty = mix(vec3(.16,.24,.10), vec3(.66,.55,.36), smoothstep(.03,.22,l));
          sty *= .82 + .5*dot(c, vec3(.299,.587,.114));
          diffuseColor.rgb = mix(c, sty, step(.5, uMode)*step(uMode, 1.5));
          if (uMode > 1.5) {   // pell «Juego»: colors plans i nets a partir de la foto i el pendent
            vec3 gn = normalize(cross(dFdx(vGP), dFdy(vGP))); float sl = 1.0 - abs(gn.y);
            float gr = cb.g - max(cb.r, cb.b);
            vec3 g = mix(vec3(.30,.47,.17), vec3(.44,.55,.22), smoothstep(.12,.3,l));
            g = mix(g, vec3(.20,.36,.14), smoothstep(.0,.05,gr)*(1.0 - smoothstep(.14,.26,l)));
            g = mix(g, vec3(.74,.58,.36), smoothstep(.28,.44,l)*(1.0 - smoothstep(.0,.04,gr)));
            g = mix(g, vec3(.62,.47,.32), smoothstep(.30,.55,sl));
            g *= .95 + .05*step(.5, fract(vWY/3.0));
            diffuseColor.rgb = pow(g, vec3(1.55)); }
          float hh = vWY/2.0; float f = abs(fract(hh-.5)-.5)/max(fwidth(hh),1e-4);
          float hm = vWY/10.0; float fm = abs(fract(hm-.5)-.5)/max(fwidth(hm),1e-4);
          float ln = max((1.0-min(f,1.0))*.55, 1.0-min(fm*.7,1.0));
          diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb*.55, ln*uCont); }`);
  };
  // màscara: el terreny natural s'amaga on hi ha un bancal
  const MW = 2048, maskCv = document.createElement('canvas'); maskCv.width = maskCv.height = MW;
  const mctx = maskCv.getContext('2d'), maskTex = new THREE.CanvasTexture(maskCv);
  const pmCv = document.createElement('canvas'); pmCv.width = pmCv.height = MW; const pctx = pmCv.getContext('2d'), pMaskTex = new THREE.CanvasTexture(pmCv);
  let maskPaths = () => [];
  const corridor = q => { const k = PKIND[q.kind] || PKIND.corriol; return {w:q.w || k.w, m:k.m}; };
  const drawMask = () => { mctx.fillStyle = '#fff'; mctx.fillRect(0, 0, MW, MW); mctx.fillStyle = '#000';
    if (FG) { const f = v => (v + HALF)/(2*HALF)*MW, c = FG.cs; mctx.fillRect(f(FG.x0 + c), f(FG.z0 + c), f(FG.x0 + (FG.nx - 2)*c) - f(FG.x0 + c), f(FG.z0 + (FG.nz - 2)*c) - f(FG.z0 + c)); maskTex.needsUpdate = true; pctx.fillStyle = '#fff'; pctx.fillRect(0, 0, MW, MW); pMaskTex.needsUpdate = true; return; }
    terraces.forEach(t => { mctx.beginPath(); t.ring.forEach(([x, z], i) => { const X = (x + HALF)/(2*HALF)*MW, Y = (z + HALF)/(2*HALF)*MW; i ? mctx.lineTo(X, Y) : mctx.moveTo(X, Y); }); mctx.closePath(); mctx.fill(); });
    pctx.fillStyle = '#fff'; pctx.fillRect(0, 0, MW, MW);
    maskPaths().forEach(q => { if (q.kind === 'escales' || q.pts.length < 2) return; const {w, m} = corridor(q);
      for (const c of [mctx, pctx]) { c.strokeStyle = '#000'; c.lineCap = 'butt'; c.lineJoin = 'round'; c.lineWidth = Math.max(1, (w + 2*m - .6)/(2*HALF)*MW); c.beginPath();
        q.pts.forEach(([x, z], i) => { const X = (x + HALF)/(2*HALF)*MW, Y = (z + HALF)/(2*HALF)*MW; i ? c.lineTo(X, Y) : c.moveTo(X, Y); }); c.stroke(); } });
    maskTex.needsUpdate = true; pMaskTex.needsUpdate = true; };
  drawMask();
  const tm = new THREE.MeshStandardMaterial({map:tex, roughness:.95, metalness:0, alphaMap:maskTex, alphaTest:.5});
  tm.onBeforeCompile = groundShader;
  const terrain = new THREE.Mesh(tg, tm); terrain.receiveShadow = true; terrain.castShadow = true;
  terrain.customDepthMaterial = new THREE.MeshDepthMaterial({depthPacking:THREE.RGBADepthPacking, alphaMap:maskTex, alphaTest:.5});
  scene.add(terrain);
  const capMat = new THREE.MeshStandardMaterial({map:tex, roughness:.95, metalness:0, side:THREE.DoubleSide, alphaMap:pMaskTex, alphaTest:.5});
  const capDepth = new THREE.MeshDepthMaterial({depthPacking:THREE.RGBADepthPacking, alphaMap:pMaskTex, alphaTest:.5});
  const bankMat = new THREE.MeshStandardMaterial({map:tex, roughness:.95, metalness:0, side:THREE.DoubleSide}); bankMat.onBeforeCompile = groundShader;
  capMat.onBeforeCompile = groundShader;

  // ---- costats de la maqueta (diorama)
  const BASE = -14, sp = [], sc = [], si = [];
  const top = new THREE.Color(0x4a3524), bot = new THREE.Color(0x9b8466);
  const edge = (pts) => {
    const o = sp.length/3;
    pts.forEach(([x, z]) => { const y = heightN(x, z); sp.push(x, y, z, x, BASE, z); sc.push(top.r, top.g, top.b, bot.r, bot.g, bot.b); });
    for (let i = 0; i < pts.length-1; i++) { const a = o+i*2; si.push(a, a+1, a+2, a+2, a+1, a+3); }
  };
  const L = [...Array(N).keys()].map(i => -HALF + i*STEP);
  edge(L.map(x => [x, HALF])); edge(L.map(z => [HALF, -z])); edge(L.map(x => [-x, -HALF])); edge(L.map(z => [-HALF, z]));
  const sg = new THREE.BufferGeometry();
  sg.setAttribute('position', new THREE.Float32BufferAttribute(sp, 3));
  sg.setAttribute('color', new THREE.Float32BufferAttribute(sc, 3)); sg.setIndex(si); sg.computeVertexNormals();
  scene.add(new THREE.Mesh(sg, new THREE.MeshStandardMaterial({vertexColors:true, roughness:1, side:THREE.DoubleSide})));
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(2*HALF, 2*HALF), new THREE.MeshStandardMaterial({color:0x8a7558}));
  floor.rotation.x = Math.PI/2; floor.position.y = BASE; scene.add(floor);
  const shadowDisk = new THREE.Mesh(new THREE.CircleGeometry(HALF*1.25, 64), new THREE.MeshBasicMaterial({color:0x000000, transparent:true, opacity:.10}));
  shadowDisk.rotation.x = -Math.PI/2; shadowDisk.position.y = BASE - 0.5; scene.add(shadowDisk);

  // ---- parcel·les veïnes
  const parcels = S.parcels.map(p => ({...p, rings: p.rings.map(r => r.map(([x, y]) => [x, -y]))}));
  const target = parcels.find(p => p.ref === S.target);
  const drape = (ring, step=1, closed=true) => {
    const out = [], n0 = closed ? ring.length : ring.length - 1;
    for (let i = 0; i < n0; i++) {
      const [x0, z0] = ring[i], [x1, z1] = ring[(i+1) % ring.length];
      const n = Math.max(1, Math.ceil(Math.hypot(x1-x0, z1-z0)/step));
      for (let s = 0; s < n; s++) out.push([x0+(x1-x0)*s/n, z0+(z1-z0)*s/n]);
    }
    out.push(closed ? out[0] : ring[ring.length-1]); return out;
  };
  const nbMat = new THREE.LineBasicMaterial({color:0xffffff, transparent:true, opacity:.6});
  parcels.forEach(p => { if (p === target || (S.sel || []).includes(p.ref)) return; p.rings.forEach(r => {
    const pts = drape(r, 2).filter(([x, z]) => Math.abs(x) <= HALF && Math.abs(z) <= HALF).map(([x, z]) => new THREE.Vector3(x, heightN(x, z)+.25, z));
    if (pts.length > 1) scene.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), nbMat));
  }); });
  const tr = target.rings[0];
  const tc = centroid(tr);
  let sxx = 0, szz = 0, sxz = 0; tr.forEach(([x, z]) => { const dx = x-tc[0], dz = z-tc[1]; sxx += dx*dx; szz += dz*dz; sxz += dx*dz; });
  const AXIS = 0.5*Math.atan2(2*sxz, sxx - szz);
  const ext = Math.max(...tr.map(([x, z]) => Math.hypot(x-tc[0], z-tc[1])));

  // ---- límit de la finca (editable; per defecte, el del Catastro)
  let fincaRing = load(KEY_L, null);
  const simplify = (ring, tol=0.3, minD=1.0) => {
    let r = ring.filter((q, i) => i === 0 || Math.hypot(q[0]-ring[i-1][0], q[1]-ring[i-1][1]) >= minD);
    if (r.length > 3 && Math.hypot(r[0][0]-r[r.length-1][0], r[0][1]-r[r.length-1][1]) < minD) r.pop();
    const dp = (pts) => { if (pts.length < 3) return pts; const [a, b] = [pts[0], pts[pts.length-1]]; let md = 0, mi = 0;
      for (let i = 1; i < pts.length-1; i++) { const [x, z] = pts[i], dx = b[0]-a[0], dz = b[1]-a[1], l = Math.hypot(dx, dz) || 1, d = Math.abs((x-a[0])*dz - (z-a[1])*dx)/l; if (d > md) { md = d; mi = i; } }
      return md > tol ? [...dp(pts.slice(0, mi+1)).slice(0, -1), ...dp(pts.slice(mi))] : [a, b]; };
    const out = dp([...r, r[0]]); out.pop(); return out.length >= 3 ? out : r; };
  const catRing = simplify(tr, 0.6, 4);
  if (!Array.isArray(fincaRing) || fincaRing.length < 3) fincaRing = catRing.map(q => [...q]);
  const fenceTex = (() => { const cv = document.createElement('canvas'); cv.width = 4; cv.height = 64; const cx = cv.getContext('2d');
    const gr = cx.createLinearGradient(0, 64, 0, 0); gr.addColorStop(0, '#fff'); gr.addColorStop(.25, '#999'); gr.addColorStop(1, '#000');
    cx.fillStyle = gr; cx.fillRect(0, 0, 4, 64); return new THREE.CanvasTexture(cv); })();
  const fenceMat = new THREE.MeshBasicMaterial({color:0xff8a3d, alphaMap:fenceTex, transparent:true, opacity:.75, side:THREE.DoubleSide, depthWrite:false});
  const fenceLine = new THREE.LineBasicMaterial({color:0xff6a1a});
  let fence = null;
  const catRef = new THREE.Line(new THREE.BufferGeometry().setFromPoints(drape(tr, 1).map(([x, z]) => new THREE.Vector3(x, heightN(x, z) + .35, z))), new THREE.LineDashedMaterial({color:0xffffff, dashSize:1.2, gapSize:.8, depthTest:false, transparent:true, opacity:.9}));
  catRef.computeLineDistances(); catRef.renderOrder = 9; catRef.visible = false; scene.add(catRef);
  const disposeObj = o => o && o.traverse(m => m.geometry && m.geometry.dispose());
  function buildBoundary() {
    if (fence) { scene.remove(fence); disposeObj(fence); }
    fence = new THREE.Group();
    const R = drape(fincaRing, 0.5), fp = [], fi = [];
    const fc = centroid(fincaRing), yIn = (x, z) => { const dx = fc[0] - x, dz = fc[1] - z, l = Math.hypot(dx, dz) || 1; return Math.max(heightAt(x + dx/l*.35, z + dz/l*.35), heightN(x, z)); };
    R.forEach(([x, z], i) => { const y = yIn(x, z); fp.push(x, y, z, x, y + 1.6, z); if (i) { const a = (i-1)*2; fi.push(a, a+1, a+2, a+2, a+1, a+3); } });
    const fu = []; R.forEach(() => fu.push(0, 0, 0, 1));
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(fp, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(fu, 2)); g.setIndex(fi);
    fence.add(new THREE.Mesh(g, fenceMat));
    fence.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(R.map(([x, z]) => new THREE.Vector3(x, yIn(x, z) + .3, z))), fenceLine));
    scene.add(fence);
  }

  // ---- pedra seca per als murs
  const stoneTex = (() => { const cv = document.createElement('canvas'); cv.width = cv.height = 256; const c = cv.getContext('2d');
    c.fillStyle = '#6f604c'; c.fillRect(0, 0, 256, 256);
    const cols = ['#bfae8f', '#a99677', '#cdbf a3'.replace(' ', ''), '#9d8a6b', '#b5a382', '#c4b08c'];
    let y = 0, seed = 7; const rnd = () => (seed = (seed*16807) % 2147483647) / 2147483647;
    while (y < 256) { const h = 20 + rnd()*16; let x = -rnd()*30;
      while (x < 256) { const w = 26 + rnd()*40; c.fillStyle = cols[(rnd()*cols.length) | 0];
        c.beginPath(); c.roundRect(x + 2, y + 2, w - 4, h - 4, 7); c.fill();
        c.fillStyle = 'rgba(0,0,0,.18)'; c.fillRect(x + 3, y + h - 7, w - 6, 3); x += w; }
      y += h; }
    const t = new THREE.CanvasTexture(cv); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; return t; })();
  const wallMat = new THREE.MeshStandardMaterial({map:stoneTex, roughness:1, side:THREE.DoubleSide, polygonOffset:true, polygonOffsetFactor:-4, polygonOffsetUnits:-8});
  const tess = new TessellateModifier(2.0, 9);
  const tObjs = new Map(), tLayer = new THREE.Group(); scene.add(tLayer);
  function terraceStats(t) {
    let wmax = 0, wsum = 0, wn = 0;
    const R = t.ring, sgn = Math.sign(R.reduce((a, [x, z], i) => { const [x2, z2] = R[(i+1) % R.length]; return a + x*z2 - x2*z; }, 0)) || 1;
    for (let i = 0; i < R.length; i++) { const [x0, z0] = R[i], [x1, z1] = R[(i+1) % R.length], len = Math.hypot(x1-x0, z1-z0) || 1;
      const nx = sgn*(z1-z0)/len, nz = -sgn*(x1-x0)/len, n = Math.max(1, Math.ceil(len/1));
      for (let s = 0; s <= n; s++) { const x = x0 + (x1-x0)*s/n, z = z0 + (z1-z0)*s/n, d = Math.abs(tH(t, x, z) - heightAt(x + nx*.3, z + nz*.3, t.id)); wmax = Math.max(wmax, d); wsum += d; wn++; } }
    let vol = 0; const [a, b, c, d] = t.bb;
    for (let x = a; x <= b; x += 1) for (let z = c; z <= d; z += 1) if (inPoly(x, z, R)) vol += Math.abs(tH(t, x, z) - heightN(x, z));
    const slope = t.sloped ? Math.abs(t.hb - t.ha) / (Math.hypot(t.b[0]-t.a[0], t.b[1]-t.a[1]) || 1) * 100 : 0;
    return {area:areaOf(R), wmax, wavg:wsum/(wn || 1), vol, slope};
  }
  function pathGap(x, z) { return maskPaths().some(q => { if (q.kind === 'escales') return false; const {w, m} = corridor(q), lim = w/2 + m*.8;
    for (let i = 0; i < q.pts.length - 1; i++) { const [x0, z0] = q.pts[i], [x1, z1] = q.pts[i+1], dx = x1-x0, dz = z1-z0, l2 = dx*dx + dz*dz || 1, k = Math.max(0, Math.min(1, ((x-x0)*dx + (z-z0)*dz)/l2)); if (Math.hypot(x - x0 - dx*k, z - z0 - dz*k) < lim) return true; } return false; }); }
  const TAL = 1.5;   // talús: 1 de pujada per 1,5 d'avançada (uns 34°)
  const segD = (x, z, a, b) => { const dx = b[0]-a[0], dz = b[1]-a[1], l2 = dx*dx + dz*dz || 1e-9, k = Math.max(0, Math.min(1, ((x-a[0])*dx + (z-a[1])*dz)/l2)), px = a[0] + dx*k, pz = a[1] + dz*k; return [Math.hypot(x - px, z - pz), px, pz]; };
  const talSegs = t => { if (t.mode === 'natural') return []; if (t.talAll) return t.ring.map((v, i) => [v, t.ring[(i+1) % t.ring.length]]); return t.tal || []; };
  const isTal = (x, z) => faces.some(t => talSegs(t).some(([a, b]) => segD(x, z, a, b)[0] < .35));
  const brushD = (x, z) => { if (!FG || !FG.ready || !FG.F0) return 0; const G = FG, fi = (x - G.x0)/G.cs, fj = (z - G.z0)/G.cs; if (fi < 0 || fj < 0 || fi > G.nx - 1.001 || fj > G.nz - 1.001) return 0;
    const i = fi | 0, j = fj | 0, a = fi - i, b = fj - j, k = j*G.nx + i, D = q => G.F[q] - G.F0[q]; return D(k)*(1-a)*(1-b) + D(k+1)*a*(1-b) + D(k+G.nx)*(1-a)*b + D(k+G.nx+1)*a*b; };
  function buildTerrace(t) {
    if (tObjs.has(t.id)) { const o = tObjs.get(t.id); tLayer.remove(o); disposeObj(o); tObjs.delete(t.id); }
    const noCap = !!FG;   // v8: el terra el fa el terreny fi; aquí només el mur de pedra
    t.bb = bbox(t.ring);
    const grp = new THREE.Group(); grp.userData.terrace = t.id;
    if (!noCap) {
    // superfície
    const shape = new THREE.Shape(t.ring.map(([x, z]) => new THREE.Vector2(x, z)));
    let g = new THREE.ShapeGeometry(shape); g.deleteAttribute('normal'); g.deleteAttribute('uv');
    g = tess.modify(g.index ? g.toNonIndexed() : g);
    const P = g.attributes.position, UV = new Float32Array(P.count*2);
    for (let i = 0; i < P.count; i++) { const x = P.getX(i), z = P.getY(i); P.setXYZ(i, x, tH(t, x, z), z); UV[i*2] = (x + HALF)/(2*HALF); UV[i*2+1] = 1 - (z + HALF)/(2*HALF); }
    g.setAttribute('uv', new THREE.BufferAttribute(UV, 2));
    { const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(); a.fromBufferAttribute(P, 0); b.fromBufferAttribute(P, 1); c.fromBufferAttribute(P, 2);
      if (b.sub(a).cross(c.sub(a)).y < 0) for (let i = 0; i < P.count; i += 3) { for (const At of [P, g.attributes.uv]) { const s = At.itemSize; for (let k = 0; k < s; k++) { const t1 = At.array[(i+1)*s+k]; At.array[(i+1)*s+k] = At.array[(i+2)*s+k]; At.array[(i+2)*s+k] = t1; } } } }
    g.computeVertexNormals();
    const cap = new THREE.Mesh(g, capMat); cap.receiveShadow = true; cap.castShadow = true; cap.customDepthMaterial = capDepth; grp.add(cap);
    }
    // murs de pedra seca: del terreny de fora fins al bancal
    const R = t.ring, sgn = Math.sign(R.reduce((a, [x, z], i) => { const [x2, z2] = R[(i+1) % R.length]; return a + x*z2 - x2*z; }, 0)) || 1;
    const wp = [], wu = [], wi = []; let acc = 0, vi = 0;
    for (let i = 0; i < R.length; i++) {
      const [x0, z0] = R[i], [x1, z1] = R[(i+1) % R.length], len = Math.hypot(x1-x0, z1-z0) || 1;
      const nx = sgn*(z1-z0)/len, nz = -sgn*(x1-x0)/len, n = Math.max(1, Math.ceil(len/0.4));
      for (let s = 0; s <= n; s++) { const x = x0 + (x1-x0)*s/n, z = z0 + (z1-z0)*s/n;
        const fr = FG && FG.ready, off = fr ? Math.max(.7, FG.cs*1.3) : .3, ox = x + nx*off, oz = z + nz*off, nb = terraceAt(ox, oz, t.id);
        const hi = tH(t, x, z) + (fr ? brushD(x - nx*off, z - nz*off) : 0);
        let go = nb ? tH(nb, ox, oz) : heightN(ox, oz); if (fr) { const v = fineH(ox, oz); if (v !== null) go = v; }
        const shared = (nb && go >= hi - .02) || Math.abs(hi - go) < .12 || pathGap(x, z) || isTal(x, z);   // el mur el fa el bancal de dalt; on passa un camí, s'obre
        const y0 = shared ? hi : Math.min(hi, go) - .3, y1 = shared ? hi : Math.max(hi, go) + .06, u = (acc + len*s/n)/1.4;
        wp.push(x, y0, z, x, y1, z); wu.push(u, y0/1.1, u, y1/1.1);
        if (s) { const a = vi - 2; wi.push(a, a+2, a+1, a+1, a+2, a+3); } vi += 2; }
      acc += len;
    }
    const wg = new THREE.BufferGeometry(); wg.setAttribute('position', new THREE.Float32BufferAttribute(wp, 3)); wg.setAttribute('uv', new THREE.Float32BufferAttribute(wu, 2)); wg.setIndex(wi); wg.computeVertexNormals();
    const wall = new THREE.Mesh(wg, wallMat); wall.castShadow = true; wall.receiveShadow = true; wall.userData.wall = t.id; grp.add(wall);
    tObjs.set(t.id, grp); tLayer.add(grp);
    setLabel('t' + t.id, t.name, () => { const c = centroid(t.ring); return [c[0], heightAt(c[0], c[1]) + 1, c[1]]; }, 't');
  }
  const saveTerraces = () => { store(KEY_T, props.map(({bb, ring, _m, ...t}) => t)); store(KEY_W, walls); };

  // ---- etiquetes
  const labels = new Map();
  function setLabel(id, text, posFn, cls='') { let l = labels.get(id); if (!l) { const el = document.createElement('div'); el.className = 'lab ' + cls; document.body.appendChild(el); l = {el}; labels.set(id, l); } l.el.textContent = text; l.pos = posFn; }
  const delLabel = id => { labels.get(id)?.el.remove(); labels.delete(id); };

  // ---- càmera i controls
  const controls = new OrbitControls(camera, canvas);
  Object.assign(controls, {enableDamping:true, dampingFactor:.08, minDistance:10, maxDistance:620, maxPolarAngle:THREE.MathUtils.degToRad(80), screenSpacePanning:false, zoomToCursor:true});
  const VIEW_BTNS = {LEFT:THREE.MOUSE.PAN, MIDDLE:THREE.MOUSE.DOLLY, RIGHT:THREE.MOUSE.ROTATE};
  controls.mouseButtons = {...VIEW_BTNS};
  controls.touches = {ONE:THREE.TOUCH.PAN, TWO:THREE.TOUCH.DOLLY_ROTATE};
  const tgY = heightN(tc[0], tc[1]);
  const dronePose = () => { const az = AXIS + Math.PI/2 + 0.5, d = 190, pol = 0.95;
    return {p:new THREE.Vector3(tc[0] + d*Math.sin(pol)*Math.cos(az), tgY + d*Math.cos(pol), tc[1] + d*Math.sin(pol)*Math.sin(az)), t:new THREE.Vector3(tc[0], tgY, tc[1])}; };
  const topPose = (fill=1.35, c=tc, r=ext) => { const y = heightN(c[0], c[1]); const d = r*fill/Math.tan(THREE.MathUtils.degToRad(camera.fov/2)) / Math.min(1, camera.aspect);
    const phi = -AXIS, e = 0.002*d;
    return {p:new THREE.Vector3(c[0] + e*Math.sin(phi), y + d, c[1] + e*Math.cos(phi)), t:new THREE.Vector3(c[0], y, c[1])}; };
  camera.position.set(tc[0] + 420, tgY + 380, tc[1] + 420); controls.target.set(tc[0], tgY, tc[1]);

  let anim = null;
  const flyTo = ({p, t}, ms=1100, done) => {
    const p0 = camera.position.clone(), t0 = controls.target.clone(), t1 = performance.now();
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) ms = 1;
    controls.enabled = false;
    anim = now => { let k = Math.min(1, (now - t1)/ms); k = k < .5 ? 4*k*k*k : 1 - (-2*k+2)**3/2;
      camera.position.lerpVectors(p0, p, k); controls.target.lerpVectors(t0, t, k);
      if (k >= 1) { anim = null; controls.enabled = true; done && done(); } };
  };
  const clampView = () => {
    const t = controls.target, lim = HALF*0.92;
    t.x = Math.min(lim, Math.max(-lim, t.x)); t.z = Math.min(lim, Math.max(-lim, t.z));
    const g = heightAt(camera.position.x, camera.position.z) + CLEAR;
    if (camera.position.y < g) camera.position.y = g;
  };
  const topControls = on => {
    if (on) { controls.enableRotate = false; controls.minPolarAngle = 0; controls.maxPolarAngle = 0.01;
      controls.mouseButtons = {LEFT:null, MIDDLE:THREE.MOUSE.DOLLY, RIGHT:THREE.MOUSE.PAN}; controls.touches = {ONE:null, TWO:THREE.TOUCH.DOLLY_PAN}; }
    else { controls.enableRotate = true; controls.minPolarAngle = 0; controls.maxPolarAngle = THREE.MathUtils.degToRad(80);
      controls.mouseButtons = {...VIEW_BTNS}; controls.touches = {ONE:THREE.TOUCH.PAN, TWO:THREE.TOUCH.DOLLY_ROTATE}; }
  };

  // ---- ray contra el relleu (amb bancals)
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
  const setRay = ev => { const r = canvas.getBoundingClientRect(); ndc.set(((ev.clientX - r.left)/r.width)*2 - 1, -((ev.clientY - r.top)/r.height)*2 + 1); ray.setFromCamera(ndc, camera); };
  const groundHit = (ev) => {
    setRay(ev);
    const o = ray.ray.origin, d = ray.ray.direction; let t = 0, prev = 0;
    for (let s = 0; s < 3000; s++) { t += 0.4 + t*0.004;
      const x = o.x + d.x*t, z = o.z + d.z*t, y = o.y + d.y*t;
      if (Math.abs(x) > HALF*1.05 || Math.abs(z) > HALF*1.05) { if (t > 4000) return null; prev = t; continue; }
      if (y <= heightAt(x, z)) { let a = prev, b = t;
        for (let k = 0; k < 18; k++) { const m = (a+b)/2; (o.y + d.y*m <= heightAt(o.x + d.x*m, o.z + d.z*m)) ? b = m : a = m; }
        return new THREE.Vector3(o.x + d.x*b, 0, o.z + d.z*b); }
      prev = t; }
    return null;
  };

  // ---- parades d'hort (abans «bancals» de cultiu)
  const soilTex = (() => { const cv = document.createElement('canvas'); cv.width = 128; cv.height = 128; const c = cv.getContext('2d');
    c.fillStyle = '#6b4a30'; c.fillRect(0, 0, 128, 128);
    for (let i = 0; i < 1400; i++) { c.fillStyle = `rgba(${Math.random() < .5 ? '40,25,15' : '150,115,80'},${Math.random()*.35})`; c.fillRect(Math.random()*128, Math.random()*128, 2, 2); }
    for (let y = 0; y < 128; y += 32) { c.fillStyle = 'rgba(30,18,10,.45)'; c.fillRect(0, y, 128, 6); c.fillStyle = 'rgba(170,130,90,.25)'; c.fillRect(0, y+8, 128, 4); }
    const t = new THREE.CanvasTexture(cv); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; return t; })();
  const CROPS = {'':null, 'Tomaquera':0xc94a3a, 'Pebrot':0xd9862b, 'Albergínia':0x6b3d7a, 'Carabassó':0x7da34a, 'Ceba':0xc9b37a, 'Enciam':0x9ccc5a, 'Mongeta':0x5f8f3e, 'Guaret':0x9a8a72};
  const woodMat = new THREE.MeshStandardMaterial({color:0x8a5e3a, roughness:.85, side:THREE.DoubleSide});
  const prevMat = new THREE.MeshStandardMaterial({color:0xff8a3d, transparent:true, opacity:.55, roughness:.7, depthWrite:false});
  const prevSide = new THREE.MeshStandardMaterial({color:0xd8602a, transparent:true, opacity:.75, roughness:.7, side:THREE.DoubleSide});
  const bedFrame = b => { const a = [Math.cos(b.t), Math.sin(b.t)], n = [-Math.sin(b.t), Math.cos(b.t)];
    return (u, v) => [b.x + u*a[0] + v*n[0], b.z + u*a[1] + v*n[1]]; };
  function bedStats(b) {
    const w = bedFrame(b), pts = [];
    for (let i = 0; i <= 8; i++) for (let j = 0; j <= 4; j++) { const u = (i/8 - .5)*b.L, v = (j/4 - .5)*b.W; const [x, z] = w(u, v); pts.push([u, v, heightAt(x, z)]); }
    let su = 0, sv = 0, suu = 0, svv = 0, suh = 0, svh = 0, sh = 0; const n = pts.length;
    pts.forEach(([u, v, h]) => { su += u; sv += v; sh += h; suu += u*u; svv += v*v; suh += u*h; svh += v*h; });
    const gu = (suh - su*sh/n)/((suu - su*su/n) || 1), gv = (svh - sv*sh/n)/((svv - sv*sv/n) || 1);
    const hs = pts.map(p => p[2]);
    return {area:b.L*b.W, dz:Math.max(...hs) - Math.min(...hs), sl:Math.abs(gu)*100, sw:Math.abs(gv)*100};
  }
  function bedGroup(b, preview=false) {
    const w = bedFrame(b), h = b.h, nx = Math.max(2, Math.ceil(b.L/0.5)), nz = Math.max(2, Math.ceil(b.W/0.5));
    const tp = [], tu = [], ti = [];
    for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) {
      const u = (i/nx - .5)*b.L, v = (j/nz - .5)*b.W, [x, z] = w(u, v);
      tp.push(x, heightAt(x, z) + .06, z); tu.push(u/2, v/0.6);
    }
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const a = j*(nx+1)+i, c = a+nx+1; ti.push(a, c, a+1, a+1, c, c+1); }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(tp, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(tu, 2)); g.setIndex(ti); g.computeVertexNormals();
    const col = null; // cultius: fase de planificació, ara no
    const topM = preview ? prevMat : new THREE.MeshStandardMaterial({map:soilTex, roughness:1, color:0xffe2b8, transparent:true, opacity:.55, depthWrite:false, polygonOffset:true, polygonOffsetFactor:-3});
    const grp = new THREE.Group(), topMesh = new THREE.Mesh(g, topM); topMesh.receiveShadow = true; topMesh.userData.bed = b.id;
    grp.add(topMesh);
    const per = []; const ss = (u0, v0, u1, v1, len) => { const n = Math.max(1, Math.ceil(len/0.5)); for (let s = 0; s < n; s++) per.push([u0 + (u1-u0)*s/n, v0 + (v1-v0)*s/n]); };
    const L2 = b.L/2, W2 = b.W/2; ss(-L2, -W2, L2, -W2, b.L); ss(L2, -W2, L2, W2, b.W); ss(L2, W2, -L2, W2, b.L); ss(-L2, W2, -L2, -W2, b.W); per.push(per[0]);
    // tanca baixa de fusta, com una parcel·la de joc: pals cada ~2 m i dues travesses
    for (const [y0, y1] of [[.22, .29], [.48, .55]]) { const wp = [], wi = [];
      per.forEach(([u, v], i) => { const [x, z] = w(u, v), y = heightAt(x, z); wp.push(x, y + y0, z, x, y + y1, z); if (i) { const a = (i-1)*2; wi.push(a, a+2, a+1, a+1, a+2, a+3); } });
      const wg = new THREE.BufferGeometry(); wg.setAttribute('position', new THREE.Float32BufferAttribute(wp, 3)); wg.setIndex(wi); wg.computeVertexNormals();
      const rail = new THREE.Mesh(wg, preview ? prevSide : woodMat); rail.castShadow = !preview; rail.userData.bed = b.id; grp.add(rail); }
    const postG = new THREE.BoxGeometry(.09, .7, .09), every = Math.max(1, Math.round(2/0.5));
    per.forEach(([u, v], i) => { if (i % every && i !== per.length - 1) return; const [x, z] = w(u, v), y = heightAt(x, z);
      const m = new THREE.Mesh(postG, preview ? prevSide : woodMat); m.position.set(x, y + .3, z); m.castShadow = !preview; m.userData.bed = b.id; grp.add(m); });
    const lp = per.map(([u, v]) => { const [x, z] = w(u, v); return new THREE.Vector3(x, heightAt(x, z) + .08, z); });
    const outline = new THREE.Line(new THREE.BufferGeometry().setFromPoints(lp), new THREE.LineBasicMaterial({color: preview ? 0xffffff : 0xf4e6cf, transparent:true, opacity:.9}));
    grp.add(outline); grp.userData.outline = outline;
    return grp;
  }
  let beds = load(KEY, []); if (!Array.isArray(beds)) beds = [];
  beds = beds.filter(b => b && isFinite(b.x) && isFinite(b.z) && b.L > 0 && b.W > 0);
  beds.forEach(b => { if (/^Bancal /.test(b.name)) b.name = b.name.replace(/^Bancal /, 'Parada '); });
  const saveBeds = () => store(KEY, beds);
  const bedObjs = new Map(), bedLayer = new THREE.Group(); scene.add(bedLayer);
  const renderBed = b => {
    if (bedObjs.has(b.id)) { const o = bedObjs.get(b.id); bedLayer.remove(o); disposeObj(o); }
    const g = bedGroup(b); bedObjs.set(b.id, g); bedLayer.add(g);
    setLabel(b.id, b.name, () => [b.x, heightAt(b.x, b.z) + b.h + .3, b.z]);
  };
  const removeBed = id => { const o = bedObjs.get(id); if (o) { bedLayer.remove(o); disposeObj(o); } bedObjs.delete(id); delLabel(id); beds = beds.filter(b => b.id !== id); saveBeds(); };


  // ---- camins i escales
  const KEY_P = 'finca3d.v5.camins';
  let paths = load(KEY_P, []); if (!Array.isArray(paths)) paths = [];
  paths = paths.filter(q => q && Array.isArray(q.pts) && q.pts.length >= 2);
  paths.forEach(q => { if (!q.kind) q.kind = q.stairs ? 'escales' : 'corriol'; });
  maskPaths = () => paths;
  const savePaths = () => store(KEY_P, paths);
  const pathMat = new THREE.MeshStandardMaterial({color:0xd9c7a0, roughness:1, side:THREE.DoubleSide, polygonOffset:true, polygonOffsetFactor:-2});
  const stepMat = new THREE.MeshStandardMaterial({color:0xc2b292, roughness:.9});
  const unitBox = new THREE.BoxGeometry(1, 1, 1);
  const pObjs = new Map(), pLayer = new THREE.Group(); scene.add(pLayer);
  function pathSamples(P, ds=0.25) {
    const out = []; let s0 = 0;
    for (let i = 0; i < P.length - 1; i++) { const [x0, z0] = P[i], [x1, z1] = P[i+1], len = Math.hypot(x1-x0, z1-z0) || 1e-6, n = Math.max(1, Math.ceil(len/ds));
      for (let k = (i ? 1 : 0); k <= n; k++) { const x = x0 + (x1-x0)*k/n, z = z0 + (z1-z0)*k/n; out.push({x, z, s:s0 + len*k/n, dx:(x1-x0)/len, dz:(z1-z0)/len, g:surfH(x, z)}); }
      s0 += len; }
    return out;
  }
  const at = (S, s) => { let i = 0; while (i < S.length - 2 && S[i+1].s < s) i++; const a = S[i], b = S[i+1] || a, k = b.s > a.s ? Math.min(1, Math.max(0, (s - a.s)/(b.s - a.s))) : 0;
    return {x:a.x + (b.x-a.x)*k, z:a.z + (b.z-a.z)*k, dx:a.dx, dz:a.dz}; };
  function pathPlan(q) {
    const Sm = pathSamples(q.pts), stairs = [], K = PKIND[q.kind] || PKIND.corriol;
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
    if (pObjs.has(q.id)) { const o = pObjs.get(q.id); (o.parent || scene).remove(o); disposeObj(o); pObjs.delete(q.id); }
    if (FG && !preview && q.kind !== 'escales') { const grp = new THREE.Group(), Sm = pathSamples(q.pts, 1); pLayer.add(grp); pObjs.set(q.id, grp);
      const mid = Sm[Math.floor(Sm.length/2)]; setLabel('p' + q.id, q.name, () => [mid.x, heightAt(mid.x, mid.z) + .6, mid.z]); schedFine(); return grp; }
    const {Sm, stairs} = pathPlan(q), w = corridor(q).w, grp = new THREE.Group();
    const vp = [], vi = [];
    Sm.forEach((a, i) => { const nx = -a.dz, nz = a.dx; vp.push(a.x + nx*w/2, a.g + .06, a.z + nz*w/2, a.x - nx*w/2, a.g + .06, a.z - nz*w/2); if (i) { const b = (i-1)*2; vi.push(b, b+1, b+2, b+2, b+1, b+3); } });
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(vp, 3)); g.setIndex(vi); g.computeVertexNormals();
    const rib = new THREE.Mesh(g, preview ? prevMat : pathMat); rib.receiveShadow = true; rib.userData.path = q.id; grp.add(rib);
    if (q.kind !== 'escales' && !preview) { const {m} = corridor(q);
      for (const sd of [1, -1]) { const sp = [], su = [], si = [], nr = 4;
        Sm.forEach((a, i) => { const nx = -a.dz*sd, nz = a.dx*sd;
          for (let r = 0; r <= nr; r++) { const off = w/2 + m*r/nr, x = a.x + nx*off, z = a.z + nz*off, k = r/nr, sk = k*k*(3 - 2*k);
            const y = r ? a.g + (heightAt(x, z) - a.g)*sk + (r === nr ? -.05 : .02) : a.g + .04; sp.push(x, y, z); su.push((x + HALF)/(2*HALF), 1 - (z + HALF)/(2*HALF)); }
          if (i) { const b0 = (i-1)*(nr+1), b1 = i*(nr+1); for (let r = 0; r < nr; r++) si.push(b0+r, b0+r+1, b1+r, b1+r, b0+r+1, b1+r+1); } });
        const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.Float32BufferAttribute(sp, 3)); sg.setAttribute('uv', new THREE.Float32BufferAttribute(su, 2)); sg.setIndex(si); sg.computeVertexNormals();
        const bm = new THREE.Mesh(sg, preview ? prevSide : bankMat); bm.receiveShadow = true; bm.userData.path = q.id; grp.add(bm); } }
    stairs.forEach(st => { const run = (st.s1 - st.s0)/st.n;
      for (let k = 0; k < st.n; k++) { const s = st.s0 + run*(k + .5), c = at(Sm, s);
        const hTop = st.up ? st.lo + (k+1)*(st.hi - st.lo)/st.n : st.hi - k*(st.hi - st.lo)/st.n;
        const base = Math.min(st.lo, heightAt(c.x, c.z)) - .2, m = new THREE.Mesh(unitBox, preview ? prevSide : stepMat);
        m.scale.set(run + .02, hTop - base, w); m.position.set(c.x, (hTop + base)/2, c.z); m.rotation.y = -Math.atan2(c.dz, c.dx);
        m.castShadow = !preview; m.receiveShadow = true; m.userData.path = q.id; grp.add(m); } });
    if (!preview) { pLayer.add(grp); const mid = at(Sm, Sm[Sm.length-1].s/2); setLabel('p' + q.id, q.name, () => [mid.x, heightAt(mid.x, mid.z) + .6, mid.z]); }
    else scene.add(grp);
    pObjs.set(q.id, grp); return grp;
  }

  // ---- v5: els murs tallen la finca en bancals (no hi pot haver solapaments ni forats)
  const PCv = polygonClipping;
  const opn = r => { const o = r.map(q => [q[0], q[1]]); if (o.length > 1 && o[0][0] === o[o.length-1][0] && o[0][1] === o[o.length-1][1]) o.pop(); return o; };
  const meanIn = r => { let m = 0, n = 0; const bb = bbox(r), st = Math.max(1, Math.sqrt((bb[1]-bb[0])*(bb[3]-bb[2]))/60); for (let x = bb[0]; x <= bb[1]; x += st) for (let z = bb[2]; z <= bb[3]; z += st) if (inPoly(x, z, r)) { m += heightN(x, z); n++; } if (!n) { const c = centroid(r); return heightN(c[0], c[1]); } return m/n; };
  const reliefIn = r => { let mn = 1e9, mx = -1e9; const bb = bbox(r), st = Math.max(1, Math.sqrt((bb[1]-bb[0])*(bb[3]-bb[2]))/40); for (let x = bb[0]; x <= bb[1]; x += st) for (let z = bb[2]; z <= bb[3]; z += st) if (inPoly(x, z, r)) { const v = heightN(x, z); mn = Math.min(mn, v); mx = Math.max(mx, v); } return mx > mn ? mx - mn : 0; };
  const segQuad = (a, b, e) => { const dx = b[0]-a[0], dz = b[1]-a[1], l = Math.hypot(dx, dz) || 1, ux = dx/l*e, uz = dz/l*e;
    return [[a[0]-ux-uz, a[1]-uz+ux], [b[0]+ux-uz, b[1]+uz+ux], [b[0]+ux+uz, b[1]+uz-ux], [a[0]-ux+uz, a[1]-uz-ux], [a[0]-ux-uz, a[1]-uz+ux]]; };
  function cutPolys() { const out = [];
    walls.forEach(w => { if (w.open) return; const P = w.pts.map(q => [...q]), ext = (i, j) => { const dx = P[i][0]-P[j][0], dz = P[i][1]-P[j][1], l = Math.hypot(dx, dz) || 1; P[i] = [P[i][0] + dx/l*.12, P[i][1] + dz/l*.12]; };
      ext(0, 1); ext(P.length - 1, P.length - 2); for (let i = 0; i < P.length - 1; i++) out.push([segQuad(P[i], P[i+1], .02)]); });
    return out; }
  const edgeDist = (p, r) => { let d = 1e9; r.forEach(([x0, z0], i) => { const [x1, z1] = r[(i+1) % r.length], dx = x1-x0, dz = z1-z0, l2 = dx*dx + dz*dz || 1, k = Math.max(0, Math.min(1, ((p[0]-x0)*dx + (p[1]-z0)*dz)/l2)); d = Math.min(d, Math.hypot(p[0]-x0-dx*k, p[1]-z0-dz*k)); }); return d; };
  function interiorPt(r) { const bb = bbox(r), c = centroid(r); let best = inPoly(c[0], c[1], r) ? c : null, bd = best ? edgeDist(c, r) : -1;
    for (let i = 1; i < 14; i++) for (let j = 1; j < 14; j++) { const x = bb[0] + (bb[1]-bb[0])*i/14, z = bb[2] + (bb[3]-bb[2])*j/14; if (!inPoly(x, z, r)) continue; const d = edgeDist([x, z], r); if (d > bd) { bd = d; best = [x, z]; } }
    return best || c; }
  function repartition() {
    let rings = [opn(fincaRing)];
    try { const cuts = cutPolys(); if (cuts.length) rings = PCv.difference([fincaRing], ...cuts).map(pl => opn(pl[0])).filter(r => r.length >= 3 && areaOf(r) > 1); } catch (e) { console.warn(e); }
    const used = new Set(), next = [];
    rings.sort((a, b) => areaOf(b) - areaOf(a)).forEach(r => {
      let p = props.find(o => !used.has(o) && o.anchor && inPoly(o.anchor[0], o.anchor[1], r));
      if (!p) p = {id:'t' + Math.random().toString(36).slice(2, 9), auto:true, autoName:true};
      used.add(p); p.ring = r; p.bb = bbox(r); p.anchor = interiorPt(r); p._m = meanIn(r);
      // v13: si el tros ha canviat molt de mida (un mur nou, un mur esborrat) o un «Llano» tapa massa desnivell, torna al valor automàtic
      const A = areaOf(r); if (!p.auto && ((p._a && (A > p._a*1.5 || A < p._a/1.5)))) p.auto = true; p._a = A;
      next.push(p); });
    props = next.sort((a, b) => b._m - a._m);   // de dalt a baix
    props.forEach(p => {
      // per defecte, pla només si el tros ja és gairebé pla; si té molt desnivell (o és un tros petit), es queda natural i l'usuari tria
      if (p.auto) { const big = areaOf(p.ring) >= 12, dz = reliefIn(p.ring); p.mode = walls.length && big && dz <= 2.5 ? 'pla' : 'natural'; p.ha = p.hb = +p._m.toFixed(2); p.a = p.b = null; }
      if (p.mode === 'incl' && !p.a) defaultAB(p);
      p.sloped = p.mode === 'incl'; });
    const named = props.filter(p => p.autoName).sort((a, b) => b._m - a._m); let k = 1;   // Bancal 1 = el de més amunt
    named.forEach(p => { while (props.some(o => !o.autoName && o.name === 'Bancal ' + k)) k++; p.name = walls.length ? 'Bancal ' + k++ : 'Toda la finca'; });
    faces = props; terraces = props.filter(p => p.mode !== 'natural');
    [...tObjs.keys()].forEach(id => { if (!terraces.some(t => t.id === id)) { const o = tObjs.get(id); tLayer.remove(o); disposeObj(o); tObjs.delete(id); } });
    [...labels.keys()].forEach(id => { if (id[0] === 't' && !props.some(p => 't' + p.id === id)) delLabel(id); });
    props.filter(p => p.mode === 'natural').forEach(p => setLabel('t' + p.id, p.name, () => [p.anchor[0], heightN(p.anchor[0], p.anchor[1]) + 1, p.anchor[1]], 't'));
  }
  repartition(); drawMask();
  terraces.forEach(buildTerrace); beds.forEach(renderBed); paths.forEach(q => buildPath(q)); buildBoundary();
  const reAll = () => { repartition(); refreshAll(); };
  // ---- zones lliures (capa d'etiquetes: es poden solapar)
  const KEY_Z = 'finca3d.v5.zonesl', ZCOL = ['#e0703a', '#3a8fe0', '#8a5cd6', '#2fa36b', '#d6a21e', '#d64f8a'];
  let zones = load(KEY_Z, []); if (!Array.isArray(zones)) zones = []; zones = zones.filter(z => z && Array.isArray(z.ring) && z.ring.length >= 3);
  const saveZones = () => store(KEY_Z, zones.map(({_c, ...z}) => z));
  const zObjs = new Map(), zLayer = new THREE.Group(); scene.add(zLayer);
  const HID = load('finca3d.v5.capes', {}) || {};
  function dropZone(z) { const o = zObjs.get(z.id); if (o) { zLayer.remove(o); disposeObj(o); zObjs.delete(z.id); } delLabel('z' + z.id); if (typeof schedPaint === 'function') schedPaint(); }
  function buildZone(z) {
    dropZone(z); if (z.of) { const f = faces.find(o => o.id === z.of); if (f) z.ring = f.ring.map(q => [...q]); }   // zona lligada a un bancal: el segueix
    if (z.ring.length < 3) return;
    if (FG) { z._c = interiorPt(z.ring); setLabel('z' + z.id, z.name, () => [z._c[0], heightAt(z._c[0], z._c[1]) + 2.5, z._c[1]], 'z'); schedPaint(); return; }
    const grp = new THREE.Group(), col = new THREE.Color(z.color);
    let pieces = [];   // retallada per bancal perquè les vores quedin netes als murs
    try { faces.forEach(fc => PCv.intersection([z.ring], [fc.ring]).forEach(pl => { const r = opn(pl[0]); if (r.length >= 3 && areaOf(r) > .5) pieces.push([r, fc.mode === 'natural' ? heightN : (x, q) => tH(fc, x, q)]); })); } catch (e) { pieces = []; }
    if (!pieces.length) pieces = [[z.ring, heightAt]];
    pieces.forEach(([r, hf]) => { const f = faceFill(r, col, hf); f.material.opacity = .4; f.position.y = .05; grp.add(f); });
    const L = new THREE.Line(new THREE.BufferGeometry().setFromPoints(drape(z.ring, .5, true).map(([x, q]) => new THREE.Vector3(x, heightAt(x, q) + .3, q))), new THREE.LineBasicMaterial({color:col, depthTest:false})); L.renderOrder = 11; grp.add(L);
    zObjs.set(z.id, grp); zLayer.add(grp); z._c = interiorPt(z.ring);
    setLabel('z' + z.id, z.name, () => [z._c[0], heightAt(z._c[0], z._c[1]) + 2.5, z._c[1]], 'z'); }
  zones.forEach(buildZone);
  const applyHid = () => { if (V11) applyHidM(); zLayer.visible = !HID.z; pLayer.visible = !HID.p; bedLayer.visible = !HID.b; store('finca3d.v5.capes', HID); if (FG) schedPaint(); };
  applyHid();

  // ---- v8 · un sol terreny fi: relleu → bancals (amb murs com a esglaó) → camins → retocs amb pinzell
  const COARSE = matchMedia('(pointer:coarse)').matches || Math.min(screen.width, screen.height) < 700;
  const CS = COARSE ? 1.0 : 0.5;   // qualitat segons el dispositiu
  if (COARSE) sun.shadow.mapSize.set(2048, 2048);
  const curSess = () => { try { return sess; } catch (e) { return null; } };
  const KEY_B = 'finca3d.v5.modelat';
  let strokes = load(KEY_B, []); if (!Array.isArray(strokes)) strokes = [];
  var hiRing = null; let fineMesh = null;
  const paintCv = document.createElement('canvas'), ptx = paintCv.getContext('2d'), paintTex = new THREE.CanvasTexture(paintCv); paintTex.flipY = false;
  const UF = {uPaint:{value:paintTex}, uPB:{value:new THREE.Vector4(0, 0, 1, 1)}, uStone:{value:stoneTex}};
  const fineMat = new THREE.MeshStandardMaterial({map:tex, roughness:.95, metalness:0, flatShading:true});
  fineMat.onBeforeCompile = sh => { groundShader(sh); Object.assign(sh.uniforms, UF);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWP;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvWP = position;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vWP; uniform sampler2D uPaint; uniform vec4 uPB; uniform sampler2D uStone;')
      .replace('#include <color_fragment>', `{ vec3 fn = normalize(cross(dFdx(vWP), dFdy(vWP))); float st = 1.0 - smoothstep(.42, .62, abs(fn.y));
          vec3 sc = pow(texture2D(uStone, vec2((abs(fn.x) > abs(fn.z) ? vWP.z : vWP.x)*.55, vWP.y*.85)).rgb, vec3(2.2));
          diffuseColor.rgb = mix(diffuseColor.rgb, sc, st);
          vec4 pc = texture2D(uPaint, (vWP.xz - uPB.xy)/uPB.zw); diffuseColor.rgb = mix(diffuseColor.rgb, pow(pc.rgb, vec3(2.2)), pc.a*(1.0 - st)); }
        #include <color_fragment>`); };
  function fineH(x, z) { const G = FG, fi = (x - G.x0)/G.cs, fj = (z - G.z0)/G.cs; if (fi < 0 || fj < 0 || fi > G.nx - 1.001 || fj > G.nz - 1.001) return null;
    const i = fi | 0, j = fj | 0, a = fi - i, b = fj - j, k = j*G.nx + i, F = G.F; return F[k]*(1-a)*(1-b) + F[k+1]*a*(1-b) + F[k+G.nx]*(1-a)*b + F[k+G.nx+1]*a*b; }
  function buildFine() {
    if (fineMesh) { scene.remove(fineMesh); fineMesh.geometry.dispose(); }
    const bb = bbox(fincaRing), M = 8, x0 = Math.floor((bb[0] - M)/CS)*CS, z0 = Math.floor((bb[2] - M)/CS)*CS;
    const nx = Math.ceil((bb[1] + M - x0)/CS) + 1, nz = Math.ceil((bb[3] + M - z0)/CS) + 1, n = nx*nz;
    const base = new Float32Array(n), pos = new Float32Array(n*3), uvA = new Float32Array(n*2), idx = new Uint32Array((nx-1)*(nz-1)*6);
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) base[j*nx + i] = heightN(x0 + i*CS, z0 + j*CS);
    let q = 0; for (let j = 0; j < nz - 1; j++) for (let i = 0; i < nx - 1; i++) { const a = j*nx + i, b = a + 1, c = a + nx, d = c + 1; idx[q++] = a; idx[q++] = c; idx[q++] = b; idx[q++] = b; idx[q++] = c; idx[q++] = d; }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uvA, 2)); g.setIndex(new THREE.BufferAttribute(idx, 1));
    FG = {x0, z0, nx, nz, cs:CS, base, F:new Float32Array(n), X:new Float32Array(n), Z:new Float32Array(n), ready:false};
    fineMesh = new THREE.Mesh(g, fineMat); fineMesh.receiveShadow = true; fineMesh.castShadow = true; scene.add(fineMesh);
    const W = (nx - 1)*CS, D = (nz - 1)*CS, px = Math.min(2048, Math.ceil(Math.max(W, D)/.2)); paintCv.width = Math.round(px*W/Math.max(W, D)); paintCv.height = Math.round(px*D/Math.max(W, D));
    UF.uPB.value.set(x0, z0, W, D); paintTex.needsUpdate = true;
  }
  const nearestOn = (x, z, r) => { let best = null, bd = 1e9;   // punt més proper d'un anell
    for (let i = 0; i < r.length; i++) { const [x0, z0] = r[i], [x1, z1] = r[(i+1) % r.length], dx = x1-x0, dz = z1-z0, l2 = dx*dx + dz*dz || 1, k = Math.max(0, Math.min(1, ((x-x0)*dx + (z-z0)*dz)/l2)), px = x0 + dx*k, pz = z0 + dz*k, d = Math.hypot(x - px, z - pz); if (d < bd) { bd = d; best = [px, pz, d]; } }
    return best; };
  function applyStroke(st, F) { const G = FG, r = st.r;
    st.pts.forEach(([cx, cz]) => { const i0 = Math.max(0, Math.floor((cx - r - G.x0)/G.cs)), i1 = Math.min(G.nx - 1, Math.ceil((cx + r - G.x0)/G.cs)), j0 = Math.max(0, Math.floor((cz - r - G.z0)/G.cs)), j1 = Math.min(G.nz - 1, Math.ceil((cz + r - G.z0)/G.cs));
      for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const k = j*G.nx + i, d = Math.hypot(G.x0 + i*G.cs - cx, G.z0 + j*G.cs - cz); if (d > r) continue;
        const t = 1 - (d/r)*(d/r), w = t*t*(st.s || .5);
        if (st.mode === 'aplanar') F[k] += (st.h - F[k])*w;
        else if (st.mode === 'pujar') F[k] += .12*w; else if (st.mode === 'baixar') F[k] -= .12*w;
        else if (i > 0 && j > 0 && i < G.nx - 1 && j < G.nz - 1) { const av = (F[k-1] + F[k+1] + F[k-G.nx] + F[k+G.nx] + F[k-G.nx-1] + F[k-G.nx+1] + F[k+G.nx-1] + F[k+G.nx+1])/8; F[k] += (av - F[k])*w; } } }); }
  function recomputeFine() {
    if (!FG) return; const T0 = performance.now(); const G = FG, {nx, nz, cs, x0, z0, base, F, X, Z} = G, snapD = cs*1.05;
    const fin = faces.map(f => ({f, bb:f.bb || bbox(f.ring)}));
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const k = j*nx + i; let x = x0 + i*cs, z = z0 + j*cs, h = base[k], ring = null;
      let hit = fin.find(o => x >= o.bb[0] - .01 && x <= o.bb[1] + .01 && z >= o.bb[2] - .01 && z <= o.bb[3] + .01 && inPoly(x, z, o.f.ring));
      if (!hit && inPoly(x, z, fincaRing)) { let bd = 1e9; fin.forEach(o => { if (x < o.bb[0] - 1 || x > o.bb[1] + 1 || z < o.bb[2] - 1 || z > o.bb[3] + 1) return; const nb = nearestOn(x, z, o.f.ring); if (nb[2] < bd) { bd = nb[2]; hit = o; } }); }   // la ranura entre dos bancals
      if (hit) { ring = hit.f.ring; if (hit.f.mode !== 'natural') h = tH(hit.f, x, z); } else if (!inPoly(x, z, fincaRing)) ring = fincaRing;
      if (ring) { const nb = nearestOn(x, z, ring); if (nb && nb[2] < snapD) { x = nb[0]; z = nb[1]; } }   // el mur queda just a la línia
      X[k] = x; Z[k] = z; F[k] = h; }
    faces.forEach(t => { const S = talSegs(t); if (!S.length) return; const R = 7, tb = t.bb || bbox(t.ring);   // talús: el terreny de fora no pot fer un salt més dret que 1:1,5
      const i0 = Math.max(0, Math.floor((tb[0] - R - x0)/cs)), i1 = Math.min(nx - 1, Math.ceil((tb[1] + R - x0)/cs)), j0 = Math.max(0, Math.floor((tb[2] - R - z0)/cs)), j1 = Math.min(nz - 1, Math.ceil((tb[3] + R - z0)/cs));
      for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const k = j*nx + i, x = X[k], z = Z[k]; let bd = 1e9, bp = null;
        S.forEach(([a, b]) => { const r = segD(x, z, a, b); if (r[0] < bd) { bd = r[0]; bp = r; } });
        if (bd > R) continue; if (bd > .02 && inPoly(x, z, t.ring)) continue;
        const hE = tH(t, bp[1], bp[2]), lim = bd/TAL; F[k] = Math.min(hE + lim, Math.max(hE - lim, F[k])); } });
    maskPaths().forEach(q => { if (q.kind === 'escales' || q.pts.length < 2) return; const pl = pathPlan(q), Sm = pl.Sm, {w, m} = corridor(q), lim = w/2 + m;
      const pb = bbox(q.pts), i0 = Math.max(0, Math.floor((pb[0] - lim - x0)/cs)), i1 = Math.min(nx - 1, Math.ceil((pb[1] + lim - x0)/cs)), j0 = Math.max(0, Math.floor((pb[2] - lim - z0)/cs)), j1 = Math.min(nz - 1, Math.ceil((pb[3] + lim - z0)/cs));
      const segs = []; let acc = 0; for (let i = 0; i < q.pts.length - 1; i++) { const [a, b] = [q.pts[i], q.pts[i+1]], L = Math.hypot(b[0]-a[0], b[1]-a[1]) || 1e-6; segs.push([a, b, L, acc]); acc += L; }
      const prof = s => { let lo = 0, hi = Sm.length - 1; while (hi - lo > 1) { const md = (lo + hi) >> 1; Sm[md].s < s ? lo = md : hi = md; } const A = Sm[lo], B = Sm[hi], t = B.s > A.s ? Math.min(1, Math.max(0, (s - A.s)/(B.s - A.s))) : 0; return A.g + (B.g - A.g)*t; };
      for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const k = j*nx + i, x = X[k], z = Z[k]; let bd = 1e9, bs = 0;
        segs.forEach(([a, b, L, s0]) => { const dx = b[0]-a[0], dz = b[1]-a[1], t = Math.max(0, Math.min(1, ((x-a[0])*dx + (z-a[1])*dz)/(L*L))), d = Math.hypot(x - a[0] - dx*t, z - a[1] - dz*t); if (d < bd) { bd = d; bs = s0 + L*t; } });
        if (bd >= lim) continue; const e = bd <= w/2 + .15 ? 1 : 1 - (bd - w/2 - .15)/(lim - w/2 - .15), wt = e*e*(3 - 2*e); F[k] += (prof(bs) - F[k])*wt; } });
    if (!G.F0 || G.F0.length !== F.length) G.F0 = new Float32Array(F.length); G.F0.set(F);
    strokes.forEach(st => applyStroke(st, F)); const S = curSess(); if (S && S.stroke) applyStroke(S.stroke, F);
    const IX = fineMesh.geometry.index.array; let q = 0;   // diagonal de cada quadret: la de menys desnivell (murs nets)
    for (let j = 0; j < nz - 1; j++) for (let i = 0; i < nx - 1; i++) { const a = j*nx + i, b = a + 1, c = a + nx, d = c + 1;
      if (Math.abs(F[a] - F[d]) < Math.abs(F[b] - F[c])) { IX[q++] = a; IX[q++] = c; IX[q++] = d; IX[q++] = a; IX[q++] = d; IX[q++] = b; }
      else { IX[q++] = a; IX[q++] = c; IX[q++] = b; IX[q++] = b; IX[q++] = c; IX[q++] = d; } }
    fineMesh.geometry.index.needsUpdate = true;
    const P = fineMesh.geometry.attributes.position.array, UVa = fineMesh.geometry.attributes.uv.array;
    for (let k = 0; k < nx*nz; k++) { P[k*3] = X[k]; P[k*3+1] = F[k]; P[k*3+2] = Z[k]; UVa[k*2] = (X[k] + HALF)/(2*HALF); UVa[k*2+1] = 1 - (Z[k] + HALF)/(2*HALF); }
    fineMesh.geometry.attributes.position.needsUpdate = true; fineMesh.geometry.attributes.uv.needsUpdate = true; fineMesh.geometry.computeBoundingSphere(); fineMesh.geometry.computeBoundingBox();
    G.ready = true; paintFine();
  }
  function paintFine() { if (!FG) return; const G = FG, sx = paintCv.width/((G.nx - 1)*G.cs), sz = paintCv.height/((G.nz - 1)*G.cs);
    const path = (P, close) => { ptx.beginPath(); P.forEach(([x, z], i) => { const X = (x - G.x0)*sx, Y = (z - G.z0)*sz; i ? ptx.lineTo(X, Y) : ptx.moveTo(X, Y); }); if (close) ptx.closePath(); };
    ptx.clearRect(0, 0, paintCv.width, paintCv.height); ptx.lineJoin = ptx.lineCap = 'round';
    if (!HID.z) zones.forEach(z => { if (z.ring.length < 3) return; path(z.ring, true); ptx.globalAlpha = .45; ptx.fillStyle = z.color; ptx.fill(); ptx.globalAlpha = 1; ptx.strokeStyle = z.color; ptx.lineWidth = .6*sx; ptx.stroke(); });
    if (!HID.p) maskPaths().forEach(q => { if (q.kind === 'escales' || q.pts.length < 2) return; const w = corridor(q).w; path(q.pts, false);
      ptx.globalAlpha = .35; ptx.strokeStyle = '#b89f74'; ptx.lineWidth = (w + .7)*sx; ptx.stroke(); ptx.globalAlpha = .95; ptx.strokeStyle = q.kind === 'cotxe' ? '#cdb991' : '#d8c59c'; ptx.lineWidth = w*sx; ptx.stroke(); });
    outCat().forEach(poly => { ptx.beginPath(); poly.forEach(r => r.forEach(([x, z], i) => { const X = (x - G.x0)*sx, Y = (z - G.z0)*sz; i ? ptx.lineTo(X, Y) : ptx.moveTo(X, Y); })); ptx.closePath();
      ptx.globalAlpha = .28; ptx.fillStyle = '#f3e3c3'; ptx.fill('evenodd'); ptx.globalAlpha = .55; ptx.fillStyle = stripes(sx); ptx.fill('evenodd'); ptx.globalAlpha = 1; });
    if (hiRing) { path(hiRing, true); ptx.globalAlpha = .16; ptx.fillStyle = '#ff8a3d'; ptx.fill(); ptx.globalAlpha = 1; ptx.strokeStyle = '#ff8a3d'; ptx.lineWidth = .3*sx; ptx.stroke(); }
    ptx.globalAlpha = 1; paintTex.needsUpdate = true; }
  let fineT = null, paintQ = false, _str = null;
  function stripes(sx) { if (!_str) { const c = document.createElement('canvas'); c.width = c.height = 16; const g = c.getContext('2d'); g.strokeStyle = '#fff6e2'; g.lineWidth = 3; g.beginPath(); g.moveTo(-4, 20); g.lineTo(20, -4); g.moveTo(-4, 4); g.lineTo(4, -4); g.moveTo(12, 20); g.lineTo(20, 12); g.stroke(); _str = ptx.createPattern(c, 'repeat'); } return _str; }
  function outCat() { if (fincaRing.length < 3) return []; try { return polygonClipping.difference([[...fincaRing, fincaRing[0]]], [[...tr, tr[0]]]).filter(p => areaOf(p[0]) > 2); } catch { return []; } }
  const outArea = () => outCat().reduce((a, p) => a + areaOf(p[0]) - p.slice(1).reduce((b, r) => b + areaOf(r), 0), 0);
  function schedFine() { if (!FG || fineT) return; fineT = setTimeout(() => { fineT = null; recomputeFine(); if (!(sess && sess.stroke)) terraces.forEach(buildTerrace); paths.forEach(q => q.kind === 'escales' && buildPath(q)); beds.forEach(renderBed); buildBoundary(); if (typeof reseatMarks === 'function') reseatMarks(); }, 70); }
  function schedPaint() { if (!FG || paintQ) return; paintQ = true; requestAnimationFrame(() => { paintQ = false; paintFine(); }); }
  maskPaths = () => { const S = curSess(); return S && S.q && !paths.includes(S.q) ? [...paths, S.q] : paths; };
  buildFine(); recomputeFine(); drawMask(); terraces.forEach(buildTerrace); zones.forEach(buildZone); beds.forEach(renderBed); paths.forEach(q => buildPath(q)); buildBoundary();
  const refreshAll = () => { if (FG) recomputeFine(); drawMask(); terraces.forEach(buildTerrace); zones.forEach(buildZone); beds.forEach(renderBed); paths.forEach(q => buildPath(q)); buildBoundary(); renderLegend(); };

  // ---- nanses dibuixades dins l'escena (sempre alineades amb les línies)
  const hTex = {};
  const mkTex = (key, draw) => { const cv = document.createElement('canvas'); cv.width = cv.height = 64; const c = cv.getContext('2d'); draw(c); const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; hTex[key] = t; };
  const disc = (c, fill, stroke, r=24, lw=8) => { c.beginPath(); c.arc(32, 32, r, 0, 7); c.fillStyle = fill; c.fill(); c.lineWidth = lw; c.strokeStyle = stroke; c.stroke(); };
  mkTex('v', c => disc(c, '#fff', '#d8602a'));
  mkTex('vs', c => disc(c, '#d8602a', '#fff'));
  mkTex('first', c => disc(c, '#ffd9c4', '#22281f'));
  mkTex('m', c => { disc(c, 'rgba(255,255,255,.55)', 'rgba(216,96,42,.9)', 20, 5); c.fillStyle = '#d8602a'; c.fillRect(22, 29, 20, 6); c.fillRect(29, 22, 6, 20); });
  const letter = (k, t) => mkTex(k, c => { disc(c, '#22281f', '#fff', 26, 5); c.fillStyle = '#fff'; c.font = '700 30px Figtree, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(t, 32, 34); });
  letter('A', 'A'); letter('B', 'B'); letter('mv', '✥');
  const hLayer = new THREE.Group(); scene.add(hLayer);
  let handles = [], selIdx = null, hDrag = null;
  function addHandle(tex, get, set, opts={}) {
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({map:hTex[tex], depthTest:false, transparent:true})); sp.renderOrder = 20; hLayer.add(sp);
    const h = {sprite:sp, tex, get, set, px:tex === 'm' ? 20 : (tex.length === 1 || tex === 'mv') ? 32 : 22, ...opts}; handles.push(h); return h;
  }
  const clearHandles = () => { handles.forEach(h => { hLayer.remove(h.sprite); h.sprite.material.dispose(); }); handles = []; selIdx = null; };
  const v3b = new THREE.Vector3();
  const screenOf = (x, y, z) => { v3b.set(x, y, z).project(camera); const r = canvas.getBoundingClientRect(); return [(v3b.x + 1)/2*r.width + r.left, (1 - v3b.y)/2*r.height + r.top, v3b.z]; };
  const PC = polygonClipping;
  // enganxar a cantonades i murs existents (bancals i límit)
  function snapPt(x, z, skipId) {
    const [sx, sy] = screenOf(x, heightAt(x, z), z); let best = null, bd = 16;
    const rings = terraces.filter(t => t.id !== skipId).map(t => t.ring).concat([fincaRing]);
    rings.forEach(r => r.forEach(([vx, vz]) => { const [a, b] = screenOf(vx, heightAt(vx, vz), vz), d = Math.hypot(a - sx, b - sy); if (d < bd) { bd = d; best = [vx, vz]; } }));
    if (best) return best; bd = 12;
    rings.forEach(r => r.forEach(([x0, z0], i) => { const [x1, z1] = r[(i+1) % r.length], dx = x1-x0, dz = z1-z0, l2 = dx*dx + dz*dz || 1;
      const k = Math.max(0, Math.min(1, ((x-x0)*dx + (z-z0)*dz)/l2)), px = x0 + dx*k, pz = z0 + dz*k, [a, b] = screenOf(px, heightAt(px, pz), pz), d = Math.hypot(a - sx, b - sy);
      if (d < bd) { bd = d; best = [px, pz]; } }));
    return best || [x, z];
  }
  const perim = r => r.reduce((a, q, i) => a + Math.hypot(q[0] - r[(i+1) % r.length][0], q[1] - r[(i+1) % r.length][1]), 0);
  const openRing = r => { const o = r.map(q => [q[0], q[1]]); if (o.length > 1 && o[0][0] === o[o.length-1][0] && o[0][1] === o[o.length-1][1]) o.pop(); return o; };
  // treu el que se solapa amb altres bancals i el que surt de la finca
  function clipRing(ring, skipId) { try {
    const others = terraces.filter(t => t.id !== skipId).map(t => [t.ring]);
    let res = PC.intersection([ring], [fincaRing]); if (!res.length) res = [[ring]];
    if (others.length) res = PC.difference(res, ...others);
    const polys = res.map(pl => openRing(pl[0])).filter(r => r.length >= 3).sort((a, b) => areaOf(b) - areaOf(a));
    return polys[0] || null; } catch (e) { console.warn(e); return ring; } }
  // trossos que queden entre bancals (p. ex. el del mig entre l'1 i el 3)
  const hull = pts => { const P = pts.map(q => [q[0], q[1]]).sort((a, b) => a[0] - b[0] || a[1] - b[1]), cr = (o, a, b) => (a[0]-o[0])*(b[1]-o[1]) - (a[1]-o[1])*(b[0]-o[0]);
    const lo = [], up = []; P.forEach(q => { while (lo.length > 1 && cr(lo[lo.length-2], lo[lo.length-1], q) <= 0) lo.pop(); lo.push(q); });
    [...P].reverse().forEach(q => { while (up.length > 1 && cr(up[up.length-2], up[up.length-1], q) <= 0) up.pop(); up.push(q); }); lo.pop(); up.pop(); return lo.concat(up); };
  const ringDist = (a, b) => { let d = 1e9; a.forEach(([x, z]) => b.forEach(([x0, z0], i) => { const [x1, z1] = b[(i+1) % b.length], dx = x1-x0, dz = z1-z0, l2 = dx*dx + dz*dz || 1, k = Math.max(0, Math.min(1, ((x-x0)*dx + (z-z0)*dz)/l2)); d = Math.min(d, Math.hypot(x - x0 - dx*k, z - z0 - dz*k)); })); return d; };
  function findGaps() { if (terraces.length < 2) return []; try {
    const all = terraces.map(t => [t.ring]); let cands = [];
    for (let i = 0; i < terraces.length; i++) for (let j = i + 1; j < terraces.length; j++) {
      const A = terraces[i].ring, B = terraces[j].ring; if (Math.min(ringDist(A, B), ringDist(B, A)) > 25) continue;
      let g = PC.intersection([hull(A.concat(B))], [fincaRing]); if (!g.length) continue; g = PC.difference(g, ...all);
      g.forEach(pl => { const r = openRing(pl[0]); if (pl.length === 1 && r.length >= 3 && areaOf(r) > 15 && areaOf(r)/perim(r) > 0.6) cands.push([r]); }); }
    if (!cands.length) return [];
    const u = cands.length > 1 ? PC.union(...cands) : [cands[0]];
    return u.filter(pl => pl.length === 1).map(pl => simplify(openRing(pl[0]), 0.25, 0.4)).filter(r => r.length >= 3 && areaOf(r) > 15); } catch (e) { console.warn(e); return []; } }
  function updateHandles() {
    const k = 2*Math.tan(THREE.MathUtils.degToRad(camera.fov/2))/canvas.clientHeight;
    handles.forEach(h => { const q = h.get(); if (!q) { h.sprite.visible = false; return; }
      h.sprite.position.set(q[0], heightAt(q[0], q[1]) + .3, q[1]);
      const s = h.px*camera.position.distanceTo(h.sprite.position)*k; h.sprite.scale.set(s, s, 1);
      h.sprite.visible = h.show ? h.show() : true;
      if (h.idx != null && h.tex === 'v') h.sprite.material.map = h.idx === selIdx ? hTex.vs : hTex.v; });
  }
  function pickHandle(ev) { let best = null, bd = 1e9;
    handles.forEach(h => { if (!h.sprite.visible) return; const q = h.sprite.position, [sx, sy, sz] = screenOf(q.x, q.y, q.z); if (sz > 1) return;
      const d = Math.hypot(sx - ev.clientX, sy - ev.clientY) + (h.tex === 'm' ? 6 : 0); if (d < h.px/2 + 9 && d < bd) { bd = d; best = h; } });
    return best; }
  const segPx = (a, b) => { const p1 = screenOf(a[0], heightAt(a[0], a[1]), a[1]), p2 = screenOf(b[0], heightAt(b[0], b[1]), b[1]); return Math.hypot(p1[0]-p2[0], p1[1]-p2[1]); };
  // punts d'un polígon o d'una línia, i + per afegir-ne
  function ringHandles(getRing, closed=true, firstTex='v', snap) {
    const ring = getRing();
    ring.forEach((_, i) => addHandle(i === 0 && firstTex !== 'v' ? firstTex : 'v', () => getRing()[i], (x, z) => { getRing()[i] = snap !== undefined ? snapPt(x, z, snap) : [x, z]; }, {idx:i}));
    const n = closed ? ring.length : ring.length - 1;
    for (let i = 0; i < n; i++) { const j = (i + 1) % ring.length;
      addHandle('m', () => { const r = getRing(); return r[i] && r[j] ? [(r[i][0] + r[j][0])/2, (r[i][1] + r[j][1])/2] : null; }, null,
        {show: () => { const r = getRing(); return r[i] && r[j] && segPx(r[i], r[j]) > 70; }, insert:i + 1}); }
  }

  // ---- sessió d'edició amb desfer / refer
  let mode = 'view', sess = null, hist = [], hi = -1, returnPose = null;
  const setPressed = (id, v) => $(id).setAttribute('aria-pressed', String(v));
  const lockTools = on => ['limit', 'addT', 'addP', 'add', 'addZ', 'addM'].forEach(i => $(i).disabled = on);
  function updUndo() {
    document.querySelectorAll('.undo').forEach(b => b.disabled = !sess || hi <= 0);
    document.querySelectorAll('.redo').forEach(b => b.disabled = !sess || hi >= hist.length - 1);
    document.querySelectorAll('.delpt').forEach(b => b.disabled = sess && sess.canDel ? !sess.canDel() : !(sess && sess.ring && selIdx != null && sess.ring().length > (sess.minPts || 3)));
    document.querySelectorAll('.delw').forEach(b => b.disabled = !(sess && sess.canDel && sess.canDel()));
  }
  const histReset = () => { hist = [sess.snap()]; hi = 0; updUndo(); };
  const commit = () => { if (!sess) return; const s = sess.snap(); if (s === hist[hi]) { updUndo(); return; } hist = hist.slice(0, hi + 1); hist.push(s); hi++; updUndo(); };
  const rebuildHandles = () => { const keep = selIdx; clearHandles(); sess && sess.handles && sess.handles(); selIdx = keep; };
  const afterRestore = () => { selIdx = null; rebuildHandles(); sess.changed(); sess.sync && sess.sync(); updUndo(); };
  const undo = () => { if (sess && hi > 0) { sess.restore(hist[--hi]); afterRestore(); } };
  const redo = () => { if (sess && hi < hist.length - 1) { sess.restore(hist[++hi]); afterRestore(); } };
  const deletePoint = () => { if (sess && sess.del) return sess.del(); if (!sess || !sess.ring || selIdx == null) return; const r = sess.ring(); if (r.length <= (sess.minPts || 3)) return;
    r.splice(selIdx, 1); selIdx = null; rebuildHandles(); sess.changed(); commit(); };
  document.querySelectorAll('.undo').forEach(b => b.onclick = undo);
  document.querySelectorAll('.redo').forEach(b => b.onclick = redo);
  document.querySelectorAll('.delpt').forEach(b => b.onclick = deletePoint);
  addEventListener('keydown', e => {
    const typing = /INPUT|SELECT|TEXTAREA/.test(document.activeElement.tagName);
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z') { if (typing) return; e.preventDefault(); e.shiftKey ? redo() : undo(); }
    else if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'y') { e.preventDefault(); redo(); }
    else if ((e.key === 'Delete' || e.key === 'Backspace') && !typing && sess) { e.preventDefault(); if (mode === 'wall' && wcur) { wcur.pts.pop(); wcur.snap.pop(); if (!wcur.pts.length) wcur = null; wDraw(); } else if (mode === 'tdraw' && selIdx == null) { drawPts.pop(); rebuildHandles(); sess.changed(); commit(); } else deletePoint(); }
    else if (e.key === 'Escape') { if (sess && sess.cancel) sess.cancel(); else hideInfo(); }
    else if (e.key === 'Enter' && mode === 'tdraw' && !typing) closeDraw();
    else if (e.key === 'Enter' && mode === 'wall' && !typing) finishWall();
    else if (e.key === 'Enter' && mode === 'zdraw' && !typing) zClose();
  });

  let hintTimer = null;
  const HINT_VIEW = 'Arrastra para moverte · Shift o botón derecho para girar e inclinar · Rueda para acercar';
  function showHint(t, ms=8000) { $('hintT').textContent = t; $('hint').classList.remove('off'); clearTimeout(hintTimer); hintTimer = setTimeout(() => $('hint').classList.add('off'), ms); }
  $('hintX').onclick = () => $('hint').classList.add('off');
  $('help').onclick = () => showHint(sess ? sess.hint : HINT_VIEW, 12000);
  canvas.addEventListener('wheel', () => { if (!sess) $('hint').classList.add('off'); }, {passive:true});

  const PANELS = ['lpanel', 'tpanel', 'ppanel', 'panel', 'wpanel', 'zpanel', 'mpanel'];
  // ---- sistema únic d'eines: obrir i tancar passen només per aquí (abans hi havia 3–5 capes embolcallades)
  function startSession(m, panel, pose, s) {
    const light = !!(s && s.light);
    coach = null; renderCoach(); delHover(null); closePops();
    // una eina «pesada» (Límite, Bancales…) tanca el dock; una de lleugera s'hi queda dins
    if (dMode && !light) { dMode = null; delMode = false; document.body.classList.remove('delmode'); document.querySelectorAll('.db[data-m]').forEach(x => x.setAttribute('aria-pressed', 'false')); $('tray').hidden = true; }
    mode = m; sess = s; hideInfo(); lockTools(true); document.body.classList.add('editing');
    PANELS.forEach(i => $(i).style.display = i === panel ? 'block' : 'none');
    // v12: la càmera no salta en obrir una eina
    clearHandles(); s.handles && s.handles(); histReset(); showHint(s.hint, 10000);
    lockDock(!light);
    if (light) {
      $('tray').querySelectorAll('.panel').forEach(pn => { if (pn.id !== panel) document.body.append(pn); });   // només un panell a la safata
      $('tray').append($(panel)); $('tray').hidden = false; document.body.classList.add('lighttool'); $('tl').hidden = $('trayT').hidden = $('keys').hidden = !dMode;
      // a les eines de Zonas, tot el que es pot moure porta la seva ✥
      const hs = s.handles; s.handles = () => { hs && hs(); moveHandles(); }; s.sync = () => { saveMarks(); saveZones(); renderLegend(); }; clearHandles(); s.handles();
    }
    tools.begin(m, light);
  }
  function endSession(pose, done) {
    showFaceOutlines(false); pfLast = null; rectA = null; lockDock(false);
    if (document.body.classList.contains('lighttool')) { document.body.classList.remove('lighttool'); $('tray').querySelectorAll('.panel').forEach(pn => document.body.append(pn)); $('tl').hidden = $('trayT').hidden = $('keys').hidden = false;
      $('tl').querySelectorAll('.tile.on').forEach(t => t.classList.remove('on')); if (!KEEPTRAY) { if (dMode) setDock(dMode); else $('tray').hidden = true; } }
    $('cBancal').setAttribute('aria-pressed', 'false');
    clearHandles(); sess = null; hist = []; hi = -1; updUndo(); mode = 'view';
    PANELS.forEach(i => $(i).style.display = 'none'); lockTools(false); document.body.classList.remove('editing');
    catRef.visible = false; clearPreviews(); $('hint').classList.add('off'); renderLegend();
    returnPose = null; if (done) setTimeout(done, 0);
    tools.end(); checkFin();
  }
  const ringPose = (r, fill=1.25) => { const c = centroid(r); return topPose(fill, c, Math.max(8, ...r.map(([x, z]) => Math.hypot(x - c[0], z - c[1])))); };

  // ---- 1. límit
  const updLimit = () => { $('lA').textContent = Math.round(areaOf(fincaRing)).toLocaleString('es-ES') + ' m²'; $('lO').textContent = Math.round(outArea()).toLocaleString('es-ES') + ' m²'; };
  $('lC').textContent = target.area.toLocaleString('es-ES') + ' m²';
  $('limit').onclick = () => {
    const backup = JSON.stringify(fincaRing); catRef.visible = true;
    const restore = s => { fincaRing.length = 0; JSON.parse(s).forEach(q => fincaRing.push(q)); };
    startSession('limit', 'lpanel', ringPose(fincaRing), {
      hint:'Arrastra los puntos · + añade un punto · Clic en un punto y «Quitar punto» · Arrastra el terreno para moverte',
      ring:() => fincaRing, minPts:3, snap:() => JSON.stringify(fincaRing), restore,
      changed:() => { updLimit(); buildBoundary(); }, handles:() => ringHandles(() => fincaRing, true),
      cancel:() => { restore(backup); buildBoundary(); endSession(); } });
    updLimit();
  };
  $('lReset').onclick = () => { fincaRing.length = 0; catRing.forEach(q => fincaRing.push([...q])); selIdx = null; rebuildHandles(); sess.changed(); commit(); };
  $('lCancel').onclick = () => sess.cancel();
  $('lSave').onclick = () => { store(KEY_L, fincaRing); buildFine(); reAll(); endSession(); };

  // ---- previsualitzacions
  let drawLine = null, pPrev = null, prevObj = null, cursorPt = null;
  function clearPreviews() { if (window.__pRib) { scene.remove(window.__pRib); disposeObj(window.__pRib); window.__pRib = null; }
    [drawLine, pPrev, prevObj].forEach(o => { if (o) { scene.remove(o); disposeObj(o); } }); drawLine = pPrev = prevObj = null;
    if (pObjs.has('__prev')) pObjs.delete('__prev');
  }

  // ---- 2. bancals
  let drawPts = [];
  const tDrawUI = on => { $('tDrawRow').style.display = on ? 'flex' : 'none'; $('tForm').style.display = on ? 'none' : 'block';
    $('tSub').textContent = on ? 'Haz clic en el terreno para poner las esquinas. Ciérralo haciendo clic en el primer punto.' : 'Arrastra las esquinas para ajustar la forma.'; };
  const updDrawLine = () => {
    if (drawLine) { scene.remove(drawLine); disposeObj(drawLine); drawLine = null; }
    const pts = cursorPt && drawPts.length ? [...drawPts, cursorPt] : drawPts;
    if (pts.length > 1) { drawLine = new THREE.Line(new THREE.BufferGeometry().setFromPoints(drape(pts, .5, false).map(([x, z]) => new THREE.Vector3(x, heightAt(x, z) + .3, z))), new THREE.LineBasicMaterial({color:0xffffff, depthTest:false})); drawLine.renderOrder = 10; scene.add(drawLine); }
  };
  $('addT').onclick = () => {
    drawPts = []; tDrawUI(true); $('tTitle').textContent = 'Nuevo bancal';
    startSession('tdraw', 'tpanel', ringPose(fincaRing, 1.1), {
      hint:'Clic para poner esquinas · Clic en el primer punto para cerrar · Arrastra para moverte',
      ring:() => drawPts, minPts:1, snap:() => JSON.stringify(drawPts), restore:s => { drawPts = JSON.parse(s); },
      changed:updDrawLine, handles:() => drawPts.forEach((_, i) => addHandle(i ? 'v' : 'first', () => drawPts[i], (x, z) => { drawPts[i] = snapPt(x, z); }, {idx:i, click: i ? null : () => closeDraw()})),
      cancel:() => { drawPts = []; endSession(); } });
  };
  const outsideRange = t => { let lo = 1e9, hi = -1e9; const R = t.ring, sgn = Math.sign(R.reduce((a, [x, z], i) => { const [x2, z2] = R[(i+1) % R.length]; return a + x*z2 - x2*z; }, 0)) || 1;
    for (let i = 0; i < R.length; i++) { const [x0, z0] = R[i], [x1, z1] = R[(i+1) % R.length], len = Math.hypot(x1-x0, z1-z0) || 1, nx = sgn*(z1-z0)/len, nz = -sgn*(x1-x0)/len, n = Math.max(1, Math.ceil(len));
      for (let s = 0; s <= n; s++) { const x = x0 + (x1-x0)*s/n, z = z0 + (z1-z0)*s/n, g = heightAt(x + nx*.4, z + nz*.4, t.id); lo = Math.min(lo, g); hi = Math.max(hi, g); } }
    return {lo, hi}; };
  const meanInside = r => { let m = 0, n = 0; const bb = bbox(r); for (let x = bb[0]; x <= bb[1]; x += 1) for (let z = bb[2]; z <= bb[3]; z += 1) if (inPoly(x, z, r)) { m += heightN(x, z); n++; } if (!n) { const c = centroid(r); return heightN(c[0], c[1]); } return m/n; };
  const nextName = () => { let k = terraces.length + 1; while (terraces.some(t => t.name === 'Bancal ' + k)) k++; return 'Bancal ' + k; };
  function closeDraw() {
    if (drawPts.length < 3) { showHint('Hacen falta al menos 3 esquinas.', 4000); return; }
    const ring0 = drawPts.map(q => [...q]), ring = clipRing(ring0);
    if (!ring || areaOf(ring) < 2) { showHint('Este trozo ya es de otro bancal o queda fuera de la finca.', 5000); return; }
    drawPts = []; cursorPt = null; if (drawLine) { scene.remove(drawLine); drawLine = null; }
    const h = +meanInside(ring).toFixed(2);
    const t = {id:'t' + Date.now().toString(36), name:nextName(), ring, sloped:false, ha:h, hb:h, a:null, b:null, crop:''};
    terraces.push(t); t.bb = bbox(ring); drawMask(); buildTerrace(t);
    terraceSession(t, null);
  }
  function defaultAB(t) {
    const r = t.ring, bb = bbox(r), P = [];
    for (let x = bb[0]; x <= bb[1]; x += 1) for (let z = bb[2]; z <= bb[3]; z += 1) if (inPoly(x, z, r)) P.push([x, z, heightN(x, z)]);
    if (P.length < 3) r.forEach(([x, z]) => P.push([x, z, heightN(x, z)]));
    const n = P.length, mx = P.reduce((a, q) => a + q[0], 0)/n, mz = P.reduce((a, q) => a + q[1], 0)/n, mh = P.reduce((a, q) => a + q[2], 0)/n;
    let sxx = 0, szz = 0, sxz = 0, sxh = 0, szh = 0;
    P.forEach(([x, z, h]) => { const dx = x - mx, dz = z - mz, dh = h - mh; sxx += dx*dx; szz += dz*dz; sxz += dx*dz; sxh += dx*dh; szh += dz*dh; });
    const det = sxx*szz - sxz*sxz || 1, gx = (sxh*szz - szh*sxz)/det, gz = (szh*sxx - sxh*sxz)/det, gl = Math.hypot(gx, gz) || 1;
    const ux = gx/gl, uz = gz/gl, proj = r.map(([x, z]) => (x - mx)*ux + (z - mz)*uz), hi = Math.max(...proj), lo = Math.min(...proj);
    const plane = (x, z) => mh + gx*(x - mx) + gz*(z - mz);
    t.a = [mx + ux*hi, mz + uz*hi]; t.b = [mx + ux*lo, mz + uz*lo];
    t.ha = +plane(...t.a).toFixed(2); t.hb = +plane(...t.b).toFixed(2);
  }
  // alçada del veí (o del terreny) just a fora del bancal, en la direcció de B cap a A (o al revés)
  function neighbourLevel(t, from, away) {
    let dx = from[0] - away[0], dz = from[1] - away[1]; const l = Math.hypot(dx, dz) || 1; dx /= l; dz /= l;
    let x = from[0], z = from[1]; for (let k = 0; k < 400 && inPoly(x, z, t.ring); k++) { x += dx*.25; z += dz*.25; }
    x += dx*.5; z += dz*.5; const nb = terraceAt(x, z, t.id); return nb ? tH(nb, x, z) : heightN(x, z);
  }
  const strip = t => { const {bb, ...o} = t; return JSON.stringify(o); };
  function syncTForm(t) {
    $('tName').value = t.name; setPressed('tFlat', !t.sloped); setPressed('tSlope', !!t.sloped);
    $('tFlatBox').style.display = t.sloped ? 'none' : 'block'; $('tSlopeBox').style.display = t.sloped ? 'block' : 'none';
    const {lo} = outsideRange(t); $('tWall').value = (t.ha - lo).toFixed(1);
    if (t.sloped) { $('tOa').value = (t.ha - heightAt(...t.a, t.id)).toFixed(1); $('tOb').value = (t.hb - heightAt(...t.b, t.id)).toFixed(1); }
  }
  function updTStats(t) { const st = terraceStats(t);
    $('tsA').textContent = fmt(st.area) + ' m²'; $('tsW').textContent = fmt(st.wmax, 1) + ' m';
    $('tsP').textContent = t.sloped ? fmt(st.slope) + ' %' : 'Llano'; $('tsM').textContent = '≈ ' + Math.round(st.vol).toLocaleString('es-ES') + ' m³'; }
  function terraceSession(t, backup) {
    tDrawUI(false); $('tTitle').textContent = backup ? 'Editar bancal' : 'Nuevo bancal';
    const s = {
      hint:'Arrastra las esquinas' + ' · + añade un punto · Ajusta el muro con − y +',
      ring:() => t.ring, minPts:3, snap:() => strip(t), restore:x => { Object.assign(t, JSON.parse(x)); },
      changed:() => { t.bb = bbox(t.ring); drawMask(); buildTerrace(t); updTStats(t); },
      sync:() => syncTForm(t),
      handles:() => { ringHandles(() => t.ring, true, 'v', t.id); if (t.sloped) { addHandle('A', () => t.a, (x, z) => { t.a = [x, z]; }); addHandle('B', () => t.b, (x, z) => { t.b = [x, z]; }); } },
      cancel:() => { if (backup) Object.assign(t, JSON.parse(backup)); else { terraces = terraces.filter(o => o !== t); const o = tObjs.get(t.id); if (o) { tLayer.remove(o); disposeObj(o); } tObjs.delete(t.id); delLabel('t' + t.id); } refreshAll(); endSession(); },
      t };
    if (mode === 'tdraw') { mode = 'tedit'; sess = s; clearHandles(); s.handles(); histReset(); showHint(s.hint); }
    else startSession('tedit', 'tpanel', ringPose(t.ring, 1.5), s);
    s.changed(); s.sync();
  }
  const curT = () => sess && sess.t;
  const tApply = (fn) => { const t = curT(); if (!t) return; fn(t); sess.changed(); };
  $('tFlat').onclick = () => tApply(t => { t.sloped = false; t.hb = t.ha; rebuildHandles(); syncTForm(t); commit(); });
  $('tSlope').onclick = () => tApply(t => { if (!t.a) defaultAB(t); t.sloped = true; rebuildHandles(); syncTForm(t); commit(); });
  const setWall = (t, v) => { const {lo} = outsideRange(t); t.ha = t.hb = lo + v; };
  $('tWall').oninput = () => { const v = parseFloat($('tWall').value); if (isFinite(v)) tApply(t => setWall(t, v)); };
  $('tOa').oninput = () => { const v = parseFloat($('tOa').value); if (isFinite(v)) tApply(t => { t.ha = heightAt(...t.a, t.id) + v; }); };
  $('tOb').oninput = () => { const v = parseFloat($('tOb').value); if (isFinite(v)) tApply(t => { t.hb = heightAt(...t.b, t.id) + v; }); };
  ['tWall', 'tOa', 'tOb', 'tName', 'pW', 'pName', 'fL', 'fW', 'fT', 'fH', 'fName'].forEach(i => $(i).addEventListener('change', () => commit()));
  $('tName').oninput = () => { const t = curT(); if (t) t.name = $('tName').value; };
  document.querySelectorAll('[data-step]').forEach(b => b.onclick = () => {
    const [k, d] = b.dataset.step.split(':'), dv = parseFloat(d), inp = {wall:'tWall', a:'tOa', b:'tOb', pw:'pW'}[k];
    $(inp).value = (parseFloat($(inp).value || 0) + dv).toFixed(1); $(inp).dispatchEvent(new Event('input')); commit(); });
  document.querySelectorAll('[data-snap]').forEach(b => b.onclick = () => tApply(t => { const [k, how] = b.dataset.snap.split(':');
    const P = k === 'a' ? t.a : t.b, Q = k === 'a' ? t.b : t.a, v = how === 'ras' ? heightAt(P[0], P[1], t.id) : neighbourLevel(t, P, Q);
    if (k === 'a') t.ha = +v.toFixed(2); else t.hb = +v.toFixed(2); syncTForm(t); commit(); }));
  $('tFit').onclick = () => tApply(t => { if (t.sloped) { t.ha = +heightAt(...t.a, t.id).toFixed(2); t.hb = +heightAt(...t.b, t.id).toFixed(2); } else t.ha = t.hb = +meanInside(t.ring).toFixed(2); syncTForm(t); commit(); });
  $('tClose').onclick = () => closeDraw();
  $('tCancel').onclick = () => sess && sess.cancel();
  $('tSave').onclick = () => {
    if (mode === 'tdraw') { closeDraw(); return; }
    const t = curT(); if (!t) return; t.name = ($('tName').value || '').trim() || t.name;
    const cr = clipRing(t.ring, t.id); if (cr) t.ring = cr;
    saveTerraces(); refreshAll();
    const c = centroid(t.ring), y = heightAt(c[0], c[1]), d = Math.max(35, Math.sqrt(areaOf(t.ring))*2.2);
    endSession({p:new THREE.Vector3(c[0] + d*.7*Math.cos(AXIS + 2.1), y + d*.55, c[1] + d*.7*Math.sin(AXIS + 2.1)), t:new THREE.Vector3(c[0], y, c[1])}, () => showTerrace(t));
  };

  // ---- 3. camins i escales
  const updPPrev = () => { if (pPrev) { scene.remove(pPrev); disposeObj(pPrev); pPrev = null; } pObjs.delete('__prev');
    const pts = sess.q ? sess.q.pts : (sess.pts && sess.pts.length ? (cursorPt ? [...sess.pts, cursorPt] : sess.pts) : null);
    if (pts && pts.length >= 2 && !sess.q) pPrev = buildPath({id:'__prev', pts, kind:pKindNew, w:PKIND[pKindNew].w}, true);
    if (window.__pRib) { scene.remove(window.__pRib); disposeObj(window.__pRib); window.__pRib = null; }
    if (pts && pts.length >= 2 && !sess.q) { const rb = ribbon(pts, Math.max(1, PKIND[pKindNew].w), new THREE.MeshBasicMaterial({color:pKindNew === 'cotxe' ? 0xcdb98a : 0xe9d8a6, transparent:true, opacity:.9, depthTest:false})); rb.renderOrder = 13; scene.add(rb); window.__pRib = rb; } };
  function updPStats(q) { const pl = pathPlan(q);
    $('psL').textContent = fmt(pl.len) + ' m'; $('psD').textContent = fmt(Math.abs(pl.dh), 1) + ' m';
    setPressed('pkC', q.kind === 'corriol'); setPressed('pkT', q.kind === 'cotxe'); setPressed('pkE', q.kind === 'escales');
    $('pNote').textContent = {corriol:'Sendero: sigue el terreno suavizado, por muy inclinado que esté. Donde cruza un muro, lo abre.', cotxe:'Camino de coche: ancho y con pendiente suave (máx. 15 %). Rebaja y rellena el terreno, y abre los muros.', escales:'Escaleras: peldaños donde el camino cruza un muro.'}[q.kind];
    if (pl.ramp) { $('psS').textContent = PKIND[q.kind].nom.split(' ')[0]; $('psGl').textContent = 'Pendiente máx.'; $('psG').textContent = fmt(pl.maxG*100, 0) + ' %'; }
    else { $('psS').textContent = pl.stairs.length + (pl.stairs.length === 1 ? ' escalera' : ' escaleras'); $('psGl').textContent = 'Peldaños'; $('psG').textContent = String(pl.stairs.reduce((a, s) => a + s.n, 0)); } }
  const setKind = k => { const q = sess && sess.q; if (!q) return; q.kind = k; q.w = PKIND[k].w; $('pW').value = q.w.toFixed(1); sess.changed(); commit(); };
  $('pkC').onclick = () => setKind('corriol'); $('pkT').onclick = () => setKind('cotxe'); $('pkE').onclick = () => setKind('escales');
  let pKindNew = 'corriol';
  function pFinish() { const s = sess; if (!s || mode !== 'pdraw') return;
    if (s.ext) { savePaths(); refreshAll(); showHint(`«${s.ext.q.name}» alargado.`, 3000); s.ext = null; rebuildHandles(); return; }
    if (s.pts.length < 2) { s.pts = []; rebuildHandles(); updPPrev(); return; }
    cursorPt = null; const q = {id:'p' + Date.now().toString(36), name:(() => { let k = paths.length + 1; while (paths.some(o => o.name === 'Camino ' + k)) k++; return 'Camino ' + k; })(), pts:s.pts.map(v => [...v]), kind:pKindNew, w:PKIND[pKindNew].w};
    paths.push(q); savePaths(); refreshAll(); s.pts = []; rebuildHandles(); updPPrev(); histReset(); showHint(`«${q.name}» hecho. Para alargarlo, toca su +.`, 4000); }
  canvas.addEventListener('dblclick', () => { if (mode === 'pdraw' && sess) { if (!sess.ext && sess.pts.length > 2) sess.pts.pop(); pFinish(); } });
  addEventListener('keydown', e => { if (mode === 'pdraw' && sess && e.key === 'Enter') pFinish(); });
  $('addP').onclick = () => {
    $('pSave').textContent = 'Hecho'; $('pCancel').style.display = 'none'; $('pkNew').style.display = '';
    $('pForm').style.display = 'none'; $('pTitle2').textContent = 'Nuevo camino'; $('pSub2').textContent = 'Clic donde empieza y donde acaba. Puedes hacer varios seguidos. Para cambiar uno, tócalo después.'; $('pW').value = '1.2';
    const s = {light:true, hint:'Clic para ir poniendo puntos · Doble clic o clic en el último punto para terminar · El + de un camino lo alarga', pts:[], ring:() => s.pts, minPts:1,
      snap:() => JSON.stringify(s.pts), restore:x => { s.pts = JSON.parse(x); }, changed:updPPrev,
      handles:() => { s.pts.forEach((_, i) => addHandle('v', () => s.pts[i], (x, z) => { s.pts[i] = [x, z]; }, {idx:i}));
        if (!s.pts.length) paths.forEach(q => { if (q.pts.length < 2) return; [true, false].forEach(start => { if (s.ext && (s.ext.q !== q || s.ext.start !== start)) return;
          addHandle('m', () => { const P = q.pts, n = P.length, a = start ? P[0] : P[n-1], b = start ? P[1] : P[n-2], dx = a[0]-b[0], dz = a[1]-b[1], l = Math.hypot(dx, dz) || 1; return s.ext ? a : [a[0] + dx/l*2.5, a[1] + dz/l*2.5]; }, null,
            {click:() => { if (s.ext) { pFinish(); return; } s.ext = {q, start}; rebuildHandles(); showHint(`Alargando «${q.name}»: clic para añadir puntos · Doble clic o clic en el + para terminar.`, 6000); }}); }); }); },
      cancel:() => { if (s.ext) { pFinish(); return; } if (s.pts.length) { s.pts = []; rebuildHandles(); updPPrev(); showHint('Camino descartado.', 2000); return; } endSession(); },
      save:() => { pFinish(); endSession(); } };
    startSession('pdraw', 'ppanel', ringPose(fincaRing, 1.1), s);
  };
  let pTimer = null;
  function pathSession(q, backup) {
    $('pSave').textContent = 'Guardar'; $('pCancel').style.display = ''; $('pkNew').style.display = 'none';
    $('pForm').style.display = 'block'; $('pTitle2').textContent = backup ? 'Editar camino' : 'Nuevo camino'; $('pSub2').textContent = 'Haz clic más allá del final para alargarlo, o arrastra el + del final. Arrastra los puntos para moverlos.';
    $('pName').value = q.name; $('pW').value = (q.w || 1.2).toFixed(1);
    const s = {hint:'Haz clic más allá del final para alargar el camino · Arrastra los puntos · «Quitar punto» para borrar uno', q,
      ring:() => q.pts, minPts:2, snap:() => JSON.stringify(q), restore:x => { Object.assign(q, JSON.parse(x)); },
      changed:() => { buildPath(q); updPStats(q); schedFine(); }, sync:() => { $('pName').value = q.name; $('pW').value = (q.w || 1.2).toFixed(1); },
      handles:() => { q.pts.forEach((_, i) => addHandle('v', () => q.pts[i], (x, z) => { q.pts[i] = [x, z]; }, {idx:i}));
        addHandle('m', () => { const P = q.pts, n = P.length, a = P[n-1], b = P[n-2], dx = a[0]-b[0], dz = a[1]-b[1], l = Math.hypot(dx, dz) || 1; return [a[0] + dx/l*3, a[1] + dz/l*3]; }, null, {insert:q.pts.length}); },
      cancel:() => { if (backup) { Object.assign(q, JSON.parse(backup)); buildPath(q); } else { const o = pObjs.get(q.id); if (o) { pLayer.remove(o); disposeObj(o); } pObjs.delete(q.id); delLabel('p' + q.id); paths = paths.filter(o => o !== q); } refreshAll(); endSession(); } };
    if (mode === 'pdraw') { clearPreviews(); mode = 'pedit'; sess = s; clearHandles(); s.handles(); histReset(); showHint(s.hint); }
    else startSession('pedit', 'ppanel', ringPose(q.pts, 1.6), s);
    s.changed();
  }
  $('pW').oninput = () => { const v = parseFloat($('pW').value); if (sess && sess.q && v > 0.3) { sess.q.w = Math.min(6, v); sess.changed(); } };
  $('pName').oninput = () => { if (sess && sess.q) sess.q.name = $('pName').value; };
  $('pCancel').onclick = () => sess && sess.cancel();
  document.querySelectorAll('#pkNew [data-pk]').forEach(b => b.onclick = () => { pKindNew = b.dataset.pk; document.querySelectorAll('#pkNew [data-pk]').forEach(x => x.setAttribute('aria-pressed', String(x === b)));
    if (sess && mode === 'pdraw') { if (sess.ext) { const q = sess.ext.q; q.kind = pKindNew; q.w = PKIND[pKindNew].w; buildPath(q); schedFine(); savePaths(); } updPPrev(); } });
  $('pSave').onclick = () => { if (sess && mode === 'pdraw') { sess.cancel(); return; }
    if (!sess || !sess.q) { showHint('Haz clic en el inicio y en el final del camino.', 4000); return; }
    const q = sess.q; q.name = ($('pName').value || '').trim() || q.name; if (!paths.includes(q)) paths.push(q); savePaths(); refreshAll();
    endSession(null, () => showPath(q)); };

  // ---- 4. zones d'hort
  let draft = null;
  const updatePreview = () => {
    if (prevObj) { scene.remove(prevObj); disposeObj(prevObj); prevObj = null; }
    if (!draft || draft.L < .3 || draft.W < .3) { $('sA').textContent = '–'; $('sD').textContent = '–'; $('pWarn').style.display = 'none'; return; }
    prevObj = bedGroup(draft, true); scene.add(prevObj);
    const st = bedStats(draft); $('sA').textContent = fmt(st.area) + ' m²'; $('sD').textContent = fmt(st.dz, 2) + ' m';
    const out = [[-1,-1],[1,-1],[1,1],[-1,1]].some(([a, c]) => { const [x, z] = bedFrame(draft)(a*draft.L/2, c*draft.W/2); return !inPoly(x, z, fincaRing); });
    const warn = out ? 'Una parte queda fuera del límite de la finca.' : (st.sl > 8 || st.sw > 8) ? 'Pendiente fuerte: quizá haga falta un bancal antes.' : '';
    $('pWarn').textContent = warn; $('pWarn').style.display = warn ? 'block' : 'none';
  };
  const syncForm = () => { if (!draft) return; $('fName').value = draft.name; $('fL').value = draft.L ? +draft.L.toFixed(1) : ''; $('fW').value = draft.W ? +draft.W.toFixed(1) : '';
    $('fT').value = Math.round(((-draft.t*180/Math.PI) % 360 + 360) % 360); $('fH').value = Math.round(draft.h*100); };
  const newDraft = () => ({id:'b' + Date.now().toString(36), x:tc[0], z:tc[1], L:0, W:0, t:AXIS, h:.2, crop:'', name:$('fName').value || 'Huerto ' + (beds.length + 1)});
  const readForm = () => {
    if (!draft) draft = newDraft();
    const Lv = parseFloat($('fL').value), W = parseFloat($('fW').value), T = parseFloat($('fT').value), Hc = parseFloat($('fH').value);
    if (Lv > 0) draft.L = Math.min(200, Lv); if (W > 0) draft.W = Math.min(100, W);
    if (isFinite(T)) draft.t = -T*Math.PI/180; if (isFinite(Hc)) draft.h = Math.min(1.2, Math.max(0, Hc/100)); draft.name = $('fName').value;
    if (sess && sess.kind === 'bed' && !handles.length && draft.L > 0) rebuildHandles();
    updatePreview();
  };
  ['fL','fW','fT','fH'].forEach(i => $(i).addEventListener('input', readForm));
  $('fName').addEventListener('input', () => { if (draft) draft.name = $('fName').value; });
  function bedHandles() { if (!draft || !(draft.L > 0)) return;
    addHandle('mv', () => [draft.x, draft.z], (x, z) => { draft.x = x; draft.z = z; });
    addHandle('v', () => bedFrame(draft)(draft.L/2, draft.W/2), (x, z) => { const a = [Math.cos(draft.t), Math.sin(draft.t)], n = [-Math.sin(draft.t), Math.cos(draft.t)], dx = x - draft.x, dz = z - draft.z;
      draft.L = Math.max(.5, 2*Math.abs(dx*a[0] + dz*a[1])); draft.W = Math.max(.3, 2*Math.abs(dx*n[0] + dz*n[1])); }); }
  let bedCorner = null;
  function enterBed(bed) {
    draft = bed ? {...bed} : null; bedCorner = null;
    $('bTitle').textContent = bed ? 'Editar huerto' : 'Nuevo huerto';
    $('bSub').textContent = bed ? 'Arrastra ✥ para moverlo y el punto de la esquina para cambiar su tamaño.' : 'Haz clic en una esquina y después en la contraria. O escribe las medidas.';
    $('fName').value = bed ? bed.name : 'Huerto ' + (beds.length + 1); $('fH').value = Math.round((bed ? bed.h : .2)*100);
    if (bed) syncForm(); else { $('fL').value = ''; $('fW').value = ''; $('fT').value = Math.round(((-AXIS*180/Math.PI) % 360 + 360) % 360); }
    const pose = bed ? ringPose([[bed.x - bed.L, bed.z - bed.L], [bed.x + bed.L, bed.z + bed.L]], 1.2) : ringPose(fincaRing, 1.1);
    startSession('bed', 'panel', pose, {kind:'bed', hint:bed ? 'Arrastra ✥ para mover · Esquina para cambiar el tamaño' : 'Clic en una esquina y en la contraria · Arrastra para moverte',
      snap:() => JSON.stringify(draft), restore:x => { draft = JSON.parse(x); }, changed:updatePreview, sync:syncForm, handles:bedHandles,
      cancel:() => { draft = null; endSession(); } });
    updatePreview();
  }
  const obliqueOver = b => { const d = Math.max(28, Math.max(b.L, b.W)*3.2), az = b.t + Math.PI/2 + 0.6, y = heightAt(b.x, b.z);
    return {p:new THREE.Vector3(b.x + d*.75*Math.cos(az), y + d*.62, b.z + d*.75*Math.sin(az)), t:new THREE.Vector3(b.x, y, b.z)}; };
  $('save').onclick = () => {
    readForm(); if (!draft || draft.L < .3 || draft.W < .3) { $('pWarn').textContent = 'Haz clic en dos esquinas o escribe la longitud y la anchura.'; $('pWarn').style.display = 'block'; return; }
    draft.name = ($('fName').value || '').trim() || 'Huerto ' + (beds.length + 1);
    const b = {...draft}; const i = beds.findIndex(x => x.id === b.id);
    if (i >= 0) beds[i] = b; else beds.push(b);
    saveBeds(); renderBed(b); draft = null; endSession(obliqueOver(b), () => showBed(b));
  };
  $('add').onclick = () => enterBed(null);
  $('cancel').onclick = () => sess && sess.cancel();

  // ---- v5 · murs: dibuixar línies que tallen la finca
  let wcur = null, wLines = null, wTimer = null;
  const wallSegs = skip => { const S = [], add = (P, closed) => { const n = closed ? P.length : P.length - 1; for (let i = 0; i < n; i++) S.push([P[i], P[(i+1) % P.length]]); };
    add(fincaRing, true); walls.forEach(w => { if (w !== skip) add(w.pts, false); }); return S; };
  function wSnap(x, z, skip) {   // [x, z, enganxat?] al límit o a un altre mur
    const [sx, sy] = screenOf(x, heightAt(x, z), z); let best = null, bd = 18;
    fincaRing.concat(...walls.filter(w => w !== skip).map(w => w.pts)).forEach(([vx, vz]) => { const [a, b] = screenOf(vx, heightAt(vx, vz), vz), d = Math.hypot(a - sx, b - sy); if (d < bd) { bd = d; best = [vx, vz]; } });
    if (best) return [best[0], best[1], true]; bd = 14;
    wallSegs(skip).forEach(([p, q]) => { const dx = q[0]-p[0], dz = q[1]-p[1], l2 = dx*dx + dz*dz || 1, k = Math.max(0, Math.min(1, ((x-p[0])*dx + (z-p[1])*dz)/l2)), px = p[0] + dx*k, pz = p[1] + dz*k, [a, b] = screenOf(px, heightAt(px, pz), pz), d = Math.hypot(a - sx, b - sy); if (d < bd) { bd = d; best = [px, pz]; } });
    return best ? [best[0], best[1], true] : [x, z, false];
  }
  function extendEnd(P, i, j) {   // un extrem solt s'allarga fins al límit o al mur més proper
    const [x, z] = P[i], dx = x - P[j][0], dz = z - P[j][1], l = Math.hypot(dx, dz) || 1, ux = dx/l, uz = dz/l; let best = 60;
    wallSegs(null).forEach(([p, q]) => { const ex = q[0]-p[0], ez = q[1]-p[1], den = ux*ez - uz*ex; if (Math.abs(den) < 1e-9) return;
      const t = ((p[0]-x)*ez - (p[1]-z)*ex)/den, u = ((p[0]-x)*uz - (p[1]-z)*ux)/den; if (t > .05 && u >= 0 && u <= 1 && t < best) best = t; });
    if (best < 60) P[i] = [x + ux*best, z + uz*best]; }
  function wDraw() {
    if (wLines) { scene.remove(wLines); disposeObj(wLines); } wLines = new THREE.Group();
    const line = (P, col) => { const L = new THREE.Line(new THREE.BufferGeometry().setFromPoints(drape(P, .5, false).map(([x, z]) => new THREE.Vector3(x, heightAt(x, z) + .35, z))), new THREE.LineBasicMaterial({color:col, depthTest:false})); L.renderOrder = 12; wLines.add(L); };
    walls.forEach(w => line(w.pts, 0xff8a3d)); if (wcur) line(cursorPt ? [...wcur.pts, cursorPt] : wcur.pts, 0xffffff);
    scene.add(wLines); }
  const wClear = () => { if (wLines) { scene.remove(wLines); disposeObj(wLines); wLines = null; } wcur = null; };
  function wallMove(g) { if (!wcur) return; const r = wSnap(g.x, g.z); cursorPt = [r[0], r[1]]; wDraw(); }
  function wallClick(g) {
    selIdx = null; const [x, z, sn] = wSnap(g.x, g.z);
    if (!wcur) wcur = {pts:[[x, z]], snap:[sn]};
    else { const L = wcur.pts[wcur.pts.length - 1]; if (Math.hypot(x - L[0], z - L[1]) < .4) { finishWall(); return; }
      wcur.pts.push([x, z]); wcur.snap.push(sn); if (sn) { finishWall(); return; } }
    wDraw(); updUndo();
  }
  function finishWall() {
    if (!wcur || !sess) return; const P = wcur.pts;
    if (P.length >= 2) { const n = P.length - 1;
      // v13.2: si un extremo queda cerca (≤ 8 m) del límite o de otra línea, se engancha solo
      const near = q => { let best = null, bd = 8; wallSegs(null).forEach(([a, b]) => { const dx = b[0]-a[0], dz = b[1]-a[1], l2 = dx*dx + dz*dz || 1, k = Math.max(0, Math.min(1, ((q[0]-a[0])*dx + (q[1]-a[1])*dz)/l2)), px = a[0] + dx*k, pz = a[1] + dz*k, d = Math.hypot(px - q[0], pz - q[1]); if (d < bd) { bd = d; best = [px, pz]; } }); return best; };
      [[0, 'snap0'], [n, 'snapN']].forEach(([i]) => { if (!wcur.snap[i]) { const b = near(P[i]); if (b) { P[i] = b; wcur.snap[i] = true; } } });
      const open = !wcur.snap[0] || !wcur.snap[n];   // una línea que no llega a los dos lados no parte la finca
      walls.push(open ? {id:'w' + Date.now().toString(36), pts:P, open:true} : {id:'w' + Date.now().toString(36), pts:P});
      if (!open && typeof bancalHits === 'function') bancalHits(P);
      if (open) showHint('Esta línea no cierra ningún bancal: queda como un desnivel suave. Para hacer un bancal, llévala de un borde a otro (límite u otra línea).', 7000); }
    wcur = null; cursorPt = null; rebuildHandles(); sess.changed(); commit();
  }
  const updWStats = () => { $('wsN').textContent = String(walls.length); $('wsB').textContent = String(faces.length); };
  $('addT').onclick = () => {
    const backup = JSON.stringify({walls, props:props.map(({bb, ring, _m, ...p}) => p)});
    const contWas = $('vCont').checked; if (!contWas) { $('vCont').checked = true; U.uCont.value = 1; }
    const restoreCont = () => { if (!contWas) { $('vCont').checked = false; U.uCont.value = 0; } };
    const wsel = () => { const h = handles.find(q => q.idx === selIdx); return h && h.w ? h : null; };
    const s = {
      hint:'Clic donde empieza el muro (en el límite o en otro muro) · Clics para hacer curvas · Clic en el límite o en un muro para acabar',
      snap:() => JSON.stringify(walls), restore:x => { walls = JSON.parse(x); wcur = null; },
      changed:() => { wDraw(); clearTimeout(wTimer); wTimer = setTimeout(() => { repartition(); refreshAll(); updWStats(); }, 80); },
      handles:() => { let k = 0; walls.forEach(w => {
        w.pts.forEach((_, i) => addHandle('v', () => w.pts[i], (x, z) => { const r = wSnap(x, z, w); w.pts[i] = [r[0], r[1]]; }, {idx:k++, w, vi:i}));
        for (let i = 0; i < w.pts.length - 1; i++) addHandle('m', () => w.pts[i+1] ? [(w.pts[i][0] + w.pts[i+1][0])/2, (w.pts[i][1] + w.pts[i+1][1])/2] : null, null, {show:() => w.pts[i+1] && segPx(w.pts[i], w.pts[i+1]) > 70, insertIn:w, insert:i + 1}); }); },
      canDel:() => !!wsel(),
      del:() => { const h = wsel(); if (!h) return; if (h.w.pts.length > 2) h.w.pts.splice(h.vi, 1); else walls = walls.filter(w => w !== h.w); selIdx = null; rebuildHandles(); s.changed(); commit(); },
      delWall:() => { const h = wsel(); if (!h) return; walls = walls.filter(w => w !== h.w); selIdx = null; rebuildHandles(); s.changed(); commit(); },
      cancel:() => { if (wcur) { wcur = null; cursorPt = null; wDraw(); return; }
        const b = JSON.parse(backup); walls = b.walls; props = b.props; wClear(); restoreCont(); reAll(); endSession(); },
      save:() => { finishWall(); clearTimeout(wTimer); wClear(); restoreCont(); reAll(); saveTerraces(); endSession(); } };
    startSession('wall', 'wpanel', ringPose(fincaRing, 1.1), s); wDraw(); updWStats();
  };
  document.querySelectorAll('.delw').forEach(b => b.onclick = () => sess && sess.delWall && sess.delWall());
  $('wCancel').onclick = () => { if (sess) { wcur = null; sess.cancel(); } };
  $('wSave').onclick = () => sess && sess.save && sess.save();
  const updPExt = () => { if (drawLine) { scene.remove(drawLine); disposeObj(drawLine); drawLine = null; }
    const q = sess && sess.q; if (!q || !cursorPt || hDrag) return; const a = q.pts[q.pts.length - 1];
    drawLine = new THREE.Line(new THREE.BufferGeometry().setFromPoints(drape([a, cursorPt], .5, false).map(([x, z]) => new THREE.Vector3(x, heightAt(x, z) + .3, z))), new THREE.LineDashedMaterial({color:0xffffff, dashSize:.6, gapSize:.4, depthTest:false}));
    drawLine.computeLineDistances(); drawLine.renderOrder = 10; scene.add(drawLine); };

  // ---- zones: dibuixar (clic, clic... i clic al primer punt) i editar
  let zLine = null;
  const zPrevClear = () => { if (zLine) { scene.remove(zLine); disposeObj(zLine); zLine = null; } };
  function zPrev() { zPrevClear(); const s = sess; if (!s || !s.z) return; const z = s.z;
    $('zsA').textContent = z.ring.length >= 3 ? fmt(areaOf(z.ring), 0) + ' m²' : '–'; $('zsN').textContent = String(z.ring.length);
    if (!s.drawing) return; const P = cursorPt ? [...z.ring, cursorPt] : z.ring; if (P.length < 2) return;
    zLine = new THREE.Line(new THREE.BufferGeometry().setFromPoints(drape(P, .5, P.length > 2).map(([x, q]) => new THREE.Vector3(x, heightAt(x, q) + .35, q))), new THREE.LineBasicMaterial({color:z.color, depthTest:false})); zLine.renderOrder = 12; scene.add(zLine); }
  const swatches = (cur, on) => { $('zCols').innerHTML = ZCOL.map(c => `<button class="sw" style="background:${c}" aria-label="Color" aria-pressed="${c === cur}" data-c="${c}"></button>`).join('');
    $('zCols').querySelectorAll('.sw').forEach(b => b.onclick = () => on(b.dataset.c)); };
  function zClose() { const s = sess; if (!s || !s.z) return false; const z = s.z;
    if (z.ring.length < 3) { showHint('Hacen falta al menos 3 puntos.', 3000); return false; }
    s.drawing = false; mode = 'zedit'; s.minPts = 3; cursorPt = null; $('zSub').textContent = 'Arrastra los puntos para ajustarla. Los + añaden un punto.';
    if (!zones.includes(z)) zones.push(z); buildZone(z); rebuildHandles(); zPrev(); commit(); return true; }
  function zoneSession(z, isNew) {
    if (!isNew) z.of = null;   // si en canvies la forma, ja no segueix el bancal
    const backup = JSON.stringify({...z, _c:undefined});
    $('zTitle').textContent = isNew ? 'Nueva zona' : 'Editar zona'; $('zName').value = z.name;
    $('zSub').textContent = isNew ? 'Clic para poner puntos. Clic en el primer punto (o doble clic) para cerrarla. Se pueden solapar.' : 'Arrastra los puntos para ajustarla. Los + añaden un punto.';
    const pick = c => { z.color = c; swatches(c, pick); if (!sess.drawing) buildZone(z); zPrev(); }; swatches(z.color, pick);
    const s = { z, drawing:isNew, hint:isNew ? 'Clic para poner puntos · Clic en el primer punto o doble clic para cerrar la zona' : 'Arrastra los puntos · + añade un punto',
      ring:() => z.ring, minPts:isNew ? 1 : 3, snap:() => JSON.stringify(z.ring), restore:x => { z.ring = JSON.parse(x); },
      changed:() => { zPrev(); if (!s.drawing) buildZone(z); },
      handles:() => { if (s.drawing) z.ring.forEach((_, i) => addHandle(i ? 'v' : 'first', () => z.ring[i], (x, q) => { const sn = wSnap(x, q); z.ring[i] = [sn[0], sn[1]]; }, {idx:i, click:i ? null : () => zClose()})); else ringHandles(() => z.ring, true, 'v', ''); },
      cancel:() => { zPrevClear(); if (isNew) { zones = zones.filter(o => o !== z); dropZone(z); } else { Object.assign(z, JSON.parse(backup)); buildZone(z); } endSession(); },
      save:() => { if (s.drawing && !zClose()) return; z.name = ($('zName').value || '').trim() || z.name; zPrevClear(); saveZones(); buildZone(z); endSession(null, () => { if (z.kind === 'cultivo' && isNew) openCultivo(true); else showZone(z); }); } };
    startSession(isNew ? 'zdraw' : 'zedit', 'zpanel', ringPose(isNew ? fincaRing : z.ring, isNew ? 1.1 : 1.5), s); zPrev();
  }
  const zNext = () => { let k = zones.length + 1; while (zones.some(z => z.name === 'Zona ' + k)) k++; return 'Zona ' + k; };
  $('addZ').onclick = () => zoneSession({id:'z' + Date.now().toString(36), name:zNext(), color:ZCOL[zones.length % ZCOL.length], ring:[]}, true);
  $('zName').oninput = () => { if (sess && sess.z) sess.z.name = $('zName').value; };
  $('zCancel').onclick = () => sess && sess.cancel();
  $('zSave').onclick = () => sess && sess.save && sess.save();
  function inside(z) {   // cada element sap sol a quines zones és
    const r = z.ring, has = (x, q) => inPoly(x, q, r);
    return [...faces.filter(t => has(t.anchor[0], t.anchor[1])).map(t => t.name), ...beds.filter(b => has(b.x, b.z)).map(b => b.name), ...paths.filter(q => q.pts.some(([x, y]) => has(x, y))).map(q => q.name)]; }
  function showZone(z) {
    hideInfo(); highlight(z.ring, true, 0xffffff); const list = inside(z);
    $('infoBody').innerHTML = `${nameIn(z.name)}<p class="sub">${z.kind === 'agua' ? 'Agua' : z.tipo ? ({herbaceos:'Herbáceos (huerto)', lenosos:'Leñosos', ganaderia:'Ganadería · próximamente'})[z.tipo] + (z.cub ? ' · cubierta' : '') : 'Zona'} · ${fmt(areaOf(z.ring), 0)} m²${z.allFinca ? ' · toda la finca' : z.of ? ' · todo el bancal' : ''}</p>${z.kind === 'cultivo' ? '<p class="note">Los cultivos, el riego y el calendario de esta zona se configurarán más adelante.</p>' : ''}
      <div class="lbl">Color</div><div class="swatches" id="zcCols">${ZCOL.map(c => `<button class="sw" style="background:${c}" aria-label="Color" aria-pressed="${c === z.color}" data-c="${c}"></button>`).join('')}</div>
      <div class="lbl" style="margin-top:8px">Dentro hay</div><p class="note" style="margin-top:2px">${list.length ? list.map(esc).join(' · ') : 'Nada todavía.'}</p>${actions}`;
    $('info').style.display = 'block';
    onName(v => { z.name = v; saveZones(); buildZone(z); });
    $('zcCols').querySelectorAll('.sw').forEach(b => b.onclick = () => { z.color = b.dataset.c; saveZones(); buildZone(z); renderLegend(); showZone(z); });
    delBtn(() => { zones = zones.filter(o => o !== z); dropZone(z); saveZones(); hideInfo(); renderLegend(); });
    $('edit').onclick = () => zoneSession(z, false);
  }

  // ---- modelar amb pinzell
  let bMode = 'aplanar', bRing = null;
  const BM = {aplanar:['bmA', 'Allanar: deja el terreno a ras, a la altura de donde empiezas a pintar.'], suavitzar:['bmS', 'Suavizar: redondea los saltos y los bordes.'], pujar:['bmU', 'Subir: añade tierra poco a poco.'], baixar:['bmD', 'Bajar: quita tierra poco a poco.']};
  const setBM = m => { bMode = m; Object.entries(BM).forEach(([k, [id]]) => setPressed(id, k === m)); $('bmNote').textContent = BM[m][1]; };
  Object.entries(BM).forEach(([k, [id]]) => $(id).onclick = () => setBM(k));
  $('bmR').oninput = () => { $('bmRv').textContent = $('bmR').value; }; $('bmF').oninput = () => { $('bmFv').textContent = $('bmF').value; };
  const bCursor = (x, z) => { if (bRing) { scene.remove(bRing); disposeObj(bRing); bRing = null; } if (x == null) return; const r = +$('bmR').value, P = [];
    for (let a = 0; a <= 48; a++) { const t = a/48*Math.PI*2, px = x + Math.cos(t)*r, pz = z + Math.sin(t)*r; P.push(new THREE.Vector3(px, heightAt(px, pz) + .25, pz)); }
    bRing = new THREE.Line(new THREE.BufferGeometry().setFromPoints(P), new THREE.LineBasicMaterial({color:0xffffff, depthTest:false})); bRing.renderOrder = 12; scene.add(bRing); };
  $('addM').onclick = () => {
    const backup = JSON.stringify(strokes); setBM(bMode);
    const s = { hint:'Arrastra con el botón izquierdo para modelar · Botón derecho o Shift para moverte', stroke:null,
      snap:() => JSON.stringify(strokes), restore:x => { strokes = JSON.parse(x); }, changed:() => schedFine(),
      cancel:() => { strokes = JSON.parse(backup); s.stroke = null; bCursor(); recomputeFine(); refreshAll(); endSession(); },
      save:() => { s.stroke = null; bCursor(); store(KEY_B, strokes); refreshAll(); endSession(); } };
    startSession('brush', 'mpanel', null, s);
  };
  $('bmClear').onclick = () => { if (!sess || mode !== 'brush') return; strokes = []; sess.changed(); commit(); };
  $('mCancel').onclick = () => sess && sess.cancel(); $('mSave').onclick = () => sess && sess.save && sess.save();
  addEventListener('pointerdown', e => {   // abans que la càmera: el botó esquerre pinta
    if (mode !== 'brush' || e.target !== canvas || e.button !== 0 || e.shiftKey || anim) return;
    const g = groundHit(e); if (!g || !inPoly(g.x, g.z, fincaRing)) return; e.stopImmediatePropagation(); e.preventDefault(); controls.enabled = false; canvas.setPointerCapture(e.pointerId);
    sess.stroke = {mode:bMode, r:+$('bmR').value, s:+$('bmF').value/100, h:heightAt(g.x, g.z), pts:[[g.x, g.z]]}; schedFine();
  }, true);
  canvas.addEventListener('pointermove', e => { if (mode !== 'brush') return; const g = groundHit(e); bCursor(g ? g.x : null, g ? g.z : null);
    const st = sess && sess.stroke; if (!st || !g) return; const L = st.pts[st.pts.length - 1]; if (Math.hypot(g.x - L[0], g.z - L[1]) > st.r*.3) { st.pts.push([g.x, g.z]); schedFine(); } });
  addEventListener('pointercancel', () => { controls.enabled = true; });
  addEventListener('pointerup', () => { if (mode !== 'brush' || !sess || !sess.stroke) { if (!anim && !hDrag) controls.enabled = true; return; } strokes.push(sess.stroke); sess.stroke = null; controls.enabled = true; schedFine(); commit(); });

  // ---- punter: primer les nanses, després la càmera
  let down = null;
  addEventListener('pointerdown', e => {
    if (e.target !== canvas || anim) return;
    down = {x:e.clientX, y:e.clientY};
    if (!sess || e.button !== 0) return;
    if (mode === 'wall' && wcur) return;
    const h = pickHandle(e); if (!h) return;
    e.stopImmediatePropagation(); e.preventDefault(); controls.enabled = false;
    if (h.insert != null) { const r = h.insertIn ? h.insertIn.pts : sess.ring(); r.splice(h.insert, 0, h.get()); const idx = h.insert, owner = h.insertIn; rebuildHandles();
      const nh = owner ? handles.find(q => q.w === owner && q.vi === idx) : handles.find(q => q.idx === idx); selIdx = nh ? nh.idx : null; hDrag = {h:nh, moved:true}; sess.changed(); }
    else hDrag = {h, moved:false, x:e.clientX, y:e.clientY};
    canvas.setPointerCapture(e.pointerId);
  }, true);
  canvas.addEventListener('pointermove', e => {
    if (hDrag) { if (!hDrag.moved && Math.hypot(e.clientX - hDrag.x, e.clientY - hDrag.y) > 3) hDrag.moved = true;
      if (hDrag.moved && hDrag.h.set) { const g = groundHit(e); if (g) { hDrag.h.set(g.x, g.z); sess.changed(); } } return; }
    if (!sess) { canvas.style.cursor = ''; return; }
    if (mode === 'wall') { const g = groundHit(e); if (g) wallMove(g); }
    if (mode === 'zdraw' && sess.z.ring.length) { const g = groundHit(e); if (g) { cursorPt = [g.x, g.z]; zPrev(); } }
    if (mode === 'pedit' && sess.q) { const g = groundHit(e); if (g) { cursorPt = [g.x, g.z]; updPExt(); } }
    canvas.style.cursor = (mode === 'wall' && wcur) ? 'crosshair' : pickHandle(e) ? 'grab' : (mode === 'wall' || mode === 'zdraw' || mode === 'tdraw' || mode === 'pdraw' || (mode === 'bed' && !(draft && draft.L > 0)) ? 'crosshair' : '');
    if (mode === 'tdraw' && drawPts.length || mode === 'pdraw' && sess.pts.length || mode === 'bed' && bedCorner) {
      const g = groundHit(e); if (!g) return; cursorPt = [g.x, g.z];
      if (mode === 'tdraw') updDrawLine(); else if (mode === 'pdraw') updPPrev();
      else { const a = [Math.cos(draft.t), Math.sin(draft.t)], n = [-Math.sin(draft.t), Math.cos(draft.t)], dx = g.x - bedCorner[0], dz = g.z - bedCorner[1];
        draft.L = Math.abs(dx*a[0] + dz*a[1]); draft.W = Math.abs(dx*n[0] + dz*n[1]); draft.x = bedCorner[0] + dx/2; draft.z = bedCorner[1] + dz/2; syncForm(); updatePreview(); } }
  });
  canvas.addEventListener('pointerleave', () => { if (!sess || hDrag) return; cursorPt = null;
    if (mode === 'wall') wDraw(); else if (mode === 'zdraw') zPrev(); else if (mode === 'pedit') updPExt(); else if (mode === 'pdraw') updPPrev(); else if (mode === 'tdraw') updDrawLine(); });
  canvas.addEventListener('pointerup', e => {
    if (e._v11) return;
    if (hDrag) { const {h, moved} = hDrag; hDrag = null; controls.enabled = true;
      if (!moved) { if (h.click) h.click(); else if (h.idx != null) { selIdx = selIdx === h.idx ? null : h.idx; updUndo(); } }
      else { sess.sync && sess.sync(); commit(); }
      return; }
    if (!down || Math.hypot(e.clientX - down.x, e.clientY - down.y) > 5 || e.button !== 0 || anim) return;
    const g = groundHit(e);
    if (mode === 'wall') { if (g) wallClick(g); return; }
    if (mode === 'zdraw') { if (!g) return; const r = sess.z.ring, L = r[r.length - 1];
      if (L && Math.hypot(g.x - L[0], g.z - L[1]) < .5) { zClose(); return; }
      const sn = wSnap(g.x, g.z); r.push([sn[0], sn[1]]); rebuildHandles(); sess.changed(); commit(); return; }
    if (mode === 'pedit' && sess.q && g) { sess.q.pts.push([g.x, g.z]); rebuildHandles(); sess.changed(); commit(); return; }
    if (mode === 'tdraw') { if (g) { drawPts.push(snapPt(g.x, g.z)); rebuildHandles(); sess.changed(); commit(); } return; }
    if (mode === 'pdraw') { if (!g) return;
      // v13.4: un camino continuo; clic en el último punto, doble clic o Intro lo termina. Con el + de un camino se alarga ese.
      if (sess.ext) { const q = sess.ext.q; if (sess.ext.start) q.pts.unshift([g.x, g.z]); else q.pts.push([g.x, g.z]); buildPath(q); schedFine(); rebuildHandles(); return; }
      const L = sess.pts[sess.pts.length - 1]; if (L && sess.pts.length >= 2) { const [sx, sy] = screenOf(L[0], heightAt(L[0], L[1]), L[1]); if (Math.hypot(sx - e.clientX, sy - e.clientY) < 14) { pFinish(); return; } }
      sess.pts.push([g.x, g.z]); rebuildHandles(); updPPrev(); commit(); return; }
    if (mode === 'bed' && !(draft && draft.L > 0 && !bedCorner)) { if (!g) return;
      if (!bedCorner) { if (!draft) draft = newDraft(); draft.t = -parseFloat($('fT').value || 0)*Math.PI/180; bedCorner = [g.x, g.z]; }
      else { bedCorner = null; cursorPt = null; rebuildHandles(); commit(); $('bSub').textContent = 'Arrastra ✥ para moverlo y el punto de la esquina para cambiar su tamaño.'; }
      return; }
    if (sess) { selIdx = null; updUndo(); return; }
    setRay(e);
    const wh = ray.intersectObjects(tLayer.children, true)[0];
    const hit = ray.intersectObjects([bedLayer, pLayer], true).find(h => h.object.userData.bed || h.object.userData.path);
    if (wh && wh.object.userData.wall && (!hit || wh.distance < hit.distance)) { const t = terraces.find(x => x.id === wh.object.userData.wall); if (t) { showWall(t, wh.point); return; } }
    if (hit) { if (hit.object.userData.bed) showBed(beds.find(b => b.id === hit.object.userData.bed)); else showPath(paths.find(q => q.id === hit.object.userData.path)); return; }
    if (g) { const pq = paths.find(q => { if (q.kind === 'escales') return false; const r = corridor(q).w/2 + .25; for (let i = 0; i < q.pts.length - 1; i++) { const nb = nearestOn(g.x, g.z, [q.pts[i], q.pts[i+1]]); if (nb && nb[2] < r) return true; } return false; });
      if (pq) { showPath(pq); return; }
      let wb = null; terraces.forEach(t => { const nb = nearestOn(g.x, g.z, t.ring); if (nb && nb[2] < .8 && (!wb || nb[2] < wb.d)) { const wi = wallInfo(t, {x:g.x, z:g.z}); if (Math.abs(wi.hi - wi.go) > .3 && wi.hi >= wi.go) wb = {t, d:nb[2]}; } });
      if (wb) { showWall(wb.t, {x:g.x, z:g.z}); return; } }
    if (!g) { hideInfo(); return; }
    const cands = faces.filter(p => inPoly(g.x, g.z, p.ring)).map(p => ({a:areaOf(p.ring), f:() => showTerrace(p)}))
      .concat(HID.z ? [] : zones.filter(z => inPoly(g.x, g.z, z.ring)).map(z => ({a:areaOf(z.ring), f:() => showZone(z)})));
    if (cands.length) { cands.sort((a, b) => a.a - b.a)[0].f(); return; }
    if (inPoly(g.x, g.z, fincaRing)) showParcel(); else hideInfo();
  });

  // ---- targetes (estil tauler)
  let selected = null;
  const esc = s => String(s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  function hideInfo() { clearHi(); $('info').style.display = 'none'; if (selected) { bedObjs.get(selected)?.userData.outline?.material.color.set(0xf4e6cf); selected = null; } }
  const nameIn = n => `<input class="tin" id="nm" value="${esc(n)}" maxlength="40" aria-label="Nombre (toca para cambiarlo)" title="Toca para cambiar el nombre">`;
  const onName = fn => { $('nm').onchange = () => { const v = $('nm').value.trim(); if (v) { fn(v); renderLegend(); } }; $('nm').onkeydown = e => { if (e.key === 'Enter') $('nm').blur(); }; };
  const stat = (v, l) => `<div class="stat"><b>${v}</b><span>${l}</span></div>`;
  const cropSel = cur => `<label>Cultiu ara<select id="crop">${Object.keys(CROPS).map(k => `<option value="${esc(k)}"${k === (cur || '') ? ' selected' : ''}>${k ? esc(k) : '—'}</option>`).join('')}</select></label>`;
  const delBtn = (fn) => { $('del').onclick = () => { if ($('del').dataset.sure) fn(); else { $('del').dataset.sure = 1; $('del').textContent = '¿Seguro?'; } }; };
  const actions = `<div class="row" style="margin-top:12px"><button class="btn ghost" id="del">Borrar</button><button class="btn pri" id="edit">Editar forma</button></div>`;
  function showBed(b) {
    if (!b) return; hideInfo(); selected = b.id; bedObjs.get(b.id)?.userData.outline?.material.color.set(0xff6a1a);
    const st = bedStats(b);
    $('infoBody').innerHTML = `${nameIn(b.name)}<p class="sub">Huerto · ${fmt(b.L)} × ${fmt(b.W)} m</p>
      <div class="stats">${stat(fmt(st.area) + ' m²', 'Superficie')}${stat(fmt(st.dz, 2) + ' m', 'Desnivel')}</div>
      <button class="btn ghost" disabled style="width:100%">Entrar al huerto</button><p class="note">Pronto: dentro dibujarás los caballones, con la anchura y la distribución que quieras.</p>${actions}`;
    $('info').style.display = 'block';
    onName(v => { b.name = v; saveBeds(); renderBed(b); });
    delBtn(() => { removeBed(b.id); hideInfo(); renderLegend(); }); $('edit').onclick = () => enterBed(b);
  }
  function faceFill(ring, color=0xff8a3d, hf=heightAt) {
    const shape = new THREE.Shape(ring.map(([x, z]) => new THREE.Vector2(x, z)));
    let g = new THREE.ShapeGeometry(shape); g.deleteAttribute('normal'); g.deleteAttribute('uv'); g = tess.modify(g.index ? g.toNonIndexed() : g);
    const P = g.attributes.position, keep = [];
    for (let i = 0; i < P.count; i += 3) { const y = [0, 1, 2].map(k => hf(P.getX(i+k), P.getY(i+k)));   // fora els triangles que salten un mur
      if (Math.max(...y) - Math.min(...y) < .6) for (let k = 0; k < 3; k++) keep.push(P.getX(i+k), y[k] + .2, P.getY(i+k)); }
    g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(keep, 3));
    const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({color, transparent:true, opacity:.3, depthWrite:false, side:THREE.DoubleSide})); m.renderOrder = 14; return m; }
  function highlightFace(ring, hf) { highlight(ring, true, 0xff8a3d); if (FG) { hiRing = ring; schedPaint(); return; } const grp = new THREE.Group(); scene.remove(hiObj); grp.add(hiObj, faceFill(ring, 0xff8a3d, hf)); hiObj = grp; scene.add(grp); }
  const MODE_TXT = {pla:'Llano: todo el bancal a la misma altura.', incl:'Inclinado: baja en rampa hacia el lado de abajo, como un degradado.', natural:'Natural: se queda como el terreno real (talud, margen, la orilla del río). Sin muro.'};
  function showTerrace(t) {
    hideInfo(); highlightFace(t.ring, t.mode === 'natural' ? heightN : (x, q) => tH(t, x, q));
    const nat = t.mode === 'natural', incl = t.mode === 'incl', st = nat ? null : terraceStats(t);
    const L = incl ? Math.hypot(t.b[0]-t.a[0], t.b[1]-t.a[1]) || 1 : 1, slope = incl ? (t.ha - t.hb)/L*100 : 0;
    const alt = nat ? fmt(S.zmin + t._m) + ' m' : incl ? `${Math.round(S.zmin + Math.max(t.ha, t.hb))}–${Math.round(S.zmin + Math.min(t.ha, t.hb))} m` : `${fmt(S.zmin + t.ha)} m`;
    const step = (id, v, lbl) => `<div class="lbl" style="margin-top:8px">${lbl}</div><div class="step"><button class="btn" data-d="${id}:-1" aria-label="Menos">−</button><input id="${id}" type="number" inputmode="decimal" step="0.1" value="${v}"><button class="btn" data-d="${id}:1" aria-label="Más">+</button></div>`;
    let ctl = '';
    if (t.mode === 'pla') ctl = step('kH', (S.zmin + t.ha).toFixed(1), 'Altitud del bancal (m)') + `<p class="note">Súbelo o bájalo: los muros de alrededor se ajustan solos.</p>`;
    if (incl) ctl = step('kS', slope.toFixed(0), 'Inclinación (%)') + step('kH', (S.zmin + t.ha).toFixed(1), 'Altitud arriba (m)')
      + `<button class="btn ghost sm" id="kRamp" style="width:100%;margin-top:10px">A ras arriba y rampa hasta el bancal de abajo</button>`;
    if (!nat) ctl += `<button class="btn ghost sm" id="kFit" style="width:100%;margin-top:8px">Ajustar al terreno</button>`
      + `<div class="lbl" style="margin-top:10px">Bordes del bancal</div><div class="seg" role="group"><button class="btn sm" id="kMur" aria-pressed="${!t.talAll && !(t.tal && t.tal.length)}">Todos con muro</button><button class="btn sm" id="kTal" aria-pressed="${!!t.talAll}">Todos en talud</button></div><p class="note">O toca un muro para cambiar solo ese borde.</p>`;
    $('infoBody').innerHTML = `${nameIn(t.name)}<p class="sub">${nat ? 'Terreno natural' : 'Bancal con muro de piedra'} · ${fmt(areaOf(t.ring), 0)} m²</p>
      <div class="stats">${stat(alt, 'Altitud')}${nat ? stat('—', 'Muro') : stat(fmt(st.wmax, 1) + ' m', 'Muro más alto')}</div>
      <div class="lbl">Cómo es el suelo</div>
      <div class="seg" role="group" aria-label="Cómo es el suelo"><button class="btn" id="mPla" aria-pressed="${t.mode === 'pla'}">Llano</button><button class="btn" id="mIncl" aria-pressed="${incl}">Inclinado</button><button class="btn" id="mNat" aria-pressed="${nat}">Natural</button></div>
      <p class="note">${MODE_TXT[t.mode]}</p>${!nat && st.wmax > 3 ? `<p class="note" style="color:var(--acc2);font-weight:600">Ojo: quedan muros de ${fmt(st.wmax, 1)} m. Quizá es mejor «Natural» o «Inclinado», o partirlo con otro muro.</p>` : ''}${ctl ? `<details class="more2"><summary>Más ajustes</summary>${ctl}</details>` : ''}
      ${faces.length > 1 ? '<button class="btn ghost" id="kDelB" style="width:100%;margin-top:10px">Quitar este bancal (se une al de al lado)</button>' : ''}
      <p class="note" style="margin-top:10px">Para cambiar su forma, mueve sus líneas (Terreno › Bancales). Toca un borde para cambiar su altura.</p>`;
    $('info').style.display = 'block';
    onName(v => { t.name = v; t.autoName = false; saveTerraces(); if (t.mode === 'natural') reAll(); else buildTerrace(t); });
    const apply = fn => { fn(); t.auto = false; t.sloped = t.mode === 'incl'; saveTerraces(); reAll(); showTerrace(t); };
    if ($('kZone')) $('kZone').onclick = () => { let z = zones.find(o => o.of === t.id);
      if (!z) { z = {id:'z' + Date.now().toString(36), name:t.name, color:ZCOL[zones.length % ZCOL.length], ring:t.ring.map(q => [...q]), of:t.id}; zones.push(z); saveZones(); buildZone(z); renderLegend(); }
      showZone(z); };
    $('mPla').onclick = () => apply(() => { const h = t.mode === 'natural' ? t._m : (t.ha + t.hb)/2; t.mode = 'pla'; t.ha = t.hb = +h.toFixed(2); });
    $('mIncl').onclick = () => apply(() => { if (t.mode !== 'incl') { t.mode = 'incl'; defaultAB(t); } });
    $('mNat').onclick = () => apply(() => { t.mode = 'natural'; });
    const setH = v => apply(() => { const d = v - S.zmin - t.ha; t.ha += d; t.hb += d; });
    const setS = v => apply(() => { t.hb = t.ha - v/100*L; });
    if ($('kH')) $('kH').onchange = () => { const v = parseFloat($('kH').value); if (isFinite(v)) setH(v); };
    if ($('kS')) $('kS').onchange = () => { const v = parseFloat($('kS').value); if (isFinite(v)) setS(Math.max(0, Math.min(100, v))); };
    $('infoBody').querySelectorAll('[data-d]').forEach(btn => btn.onclick = () => { const [id, d] = btn.dataset.d.split(':'); const v = parseFloat($(id).value) + (id === 'kS' ? 1 : .1)*d; id === 'kS' ? setS(Math.max(0, Math.min(100, v))) : setH(v); });
    if ($('kRamp')) $('kRamp').onclick = () => apply(() => { t.ha = +heightN(t.a[0], t.a[1]).toFixed(2); t.hb = +neighbourLevel(t, t.b, t.a).toFixed(2); });
    if ($('kTal')) { $('kTal').onclick = () => { t.talAll = true; t.tal = []; saveTerraces(); refreshAll(); showTerrace(t); };
      $('kMur').onclick = () => { t.talAll = false; t.tal = []; saveTerraces(); refreshAll(); showTerrace(t); }; }
    if ($('kDelB')) $('kDelB').onclick = () => removeBancal(t);
    if ($('kFit')) $('kFit').onclick = () => apply(() => { if (t.mode === 'incl') defaultAB(t); else t.ha = t.hb = +t._m.toFixed(2); });
  }
  function showPath(q) {
    if (!q) return; hideInfo(); const pl = pathPlan(q);
    $('infoBody').innerHTML = `${nameIn(q.name)}<p class="sub">${PKIND[q.kind].nom} · ${fmt(corridor(q).w)} m de anchura</p>
      <div class="stats">${stat(fmt(pl.len) + ' m', 'Longitud')}${stat(fmt(Math.abs(pl.dh), 1) + ' m', 'Desnivel')}${(pl.ramp ? stat(PKIND[q.kind].nom.split(' ')[0], 'Tipo') + stat(fmt(pl.maxG*100, 0) + ' %', 'Pendiente máx.') : stat(String(pl.stairs.length), 'Escaleras') + stat(String(pl.stairs.reduce((a, s) => a + s.n, 0)), 'Peldaños'))}</div>${actions}`;
    $('info').style.display = 'block';
    onName(v => { q.name = v; savePaths(); buildPath(q); });
    delBtn(() => { const o = pObjs.get(q.id); if (o) { pLayer.remove(o); disposeObj(o); } pObjs.delete(q.id); delLabel('p' + q.id); paths = paths.filter(x => x !== q); savePaths(); hideInfo(); refreshAll(); });
    $('edit').onclick = () => pathSession(q, JSON.stringify(q));
  }
  function showParcel() {
    hideInfo(); let mn = 1e9, mx = -1e9; const bb = bbox(fincaRing);
    for (let x = bb[0]; x <= bb[1]; x += 2) for (let z = bb[2]; z <= bb[3]; z += 2) if (inPoly(x, z, fincaRing)) { const h = heightN(x, z); mn = Math.min(mn, h); mx = Math.max(mx, h); }
    const tA = terraces.reduce((a, t) => a + areaOf(t.ring), 0);
    $('infoBody').innerHTML = `<h2>La finca</h2><p class="sub">${S.selLabel || ''}${S.town ? ' · ' + S.town : ''} (Catastro)</p>
      <div class="stats">${stat(Math.round(areaOf(fincaRing)).toLocaleString('es-ES') + ' m²', 'Superficie')}${stat(`${Math.round(S.zmin + mn)}–${Math.round(S.zmin + mx)} m`, 'Altitud')}
      ${outArea() > 2 ? stat(Math.round(outArea()).toLocaleString('es-ES') + ' m²', 'Fuera del Catastro') : ''}${stat(String(terraces.length), 'Bancales')}${stat(fmt(tA, 0) + ' m²', 'En bancales')}${stat(String(paths.length), 'Caminos')}${stat(String(zones.length), 'Zonas')}</div>`;
    $('info').style.display = 'block';
  }
  $('close').onclick = hideInfo;

  // ---- ressaltat temporal (mur o tros sense bancal)
  let hiObj = null;
  function clearHi() { if (hiObj) { scene.remove(hiObj); disposeObj(hiObj); hiObj = null; } if (hiRing) { hiRing = null; schedPaint(); } }
  function highlight(pts, closed, color=0xffffff) { clearHi();
    const P = drape(pts, .5, closed).map(([x, z]) => new THREE.Vector3(x, heightAt(x, z) + .4, z));
    hiObj = new THREE.Line(new THREE.BufferGeometry().setFromPoints(P), new THREE.LineDashedMaterial({color, dashSize:.8, gapSize:.5, depthTest:false}));
    hiObj.computeLineDistances(); hiObj.renderOrder = 15; scene.add(hiObj); }
  const focusOn = (c, size) => { const y = heightAt(c[0], c[1]), d = Math.max(30, size*2.4);
    flyTo({p:new THREE.Vector3(c[0] + d*.7*Math.cos(AXIS + 2.1), y + d*.6, c[1] + d*.7*Math.sin(AXIS + 2.1)), t:new THREE.Vector3(c[0], y, c[1])}); };

  // ---- tros sense bancal: l'app ho detecta i proposa
  let gapList = [];
  function showGap(r) {
    hideInfo(); highlight(r, true, 0xffd9c4);
    $('infoBody').innerHTML = `<h2>Trozo sin bancal</h2><p class="sub">Queda entre los bancales o el límite. ¿Qué hay?</p>
      <div class="stats">${stat(fmt(areaOf(r)) + ' m²', 'Superficie')}${stat(fmt(S.zmin + meanInside(r)) + ' m', 'Altitud media')}</div>
      <button class="btn pri" id="gapT" style="width:100%">Hacer un bancal</button>
      <button class="btn ghost" id="gapNo" style="width:100%;margin-top:8px">Es un margen o un talud: dejarlo así</button>`;
    $('info').style.display = 'block';
    $('gapT').onclick = () => { hideInfo(); const h = +meanInside(r).toFixed(2);
      const t = {id:'t' + Date.now().toString(36), name:nextName(), ring:r.map(q => [...q]), sloped:false, ha:h, hb:h, a:null, b:null, crop:''};
      terraces.push(t); t.bb = bbox(t.ring); drawMask(); buildTerrace(t); terraceSession(t, null); };
    $('gapNo').onclick = hideInfo;
  }

  // ---- mur: alçada amb − i +, o rampa
  function wallInfo(t, pt) {
    const R = t.ring, sgn = Math.sign(R.reduce((a, [x, z], i) => { const [x2, z2] = R[(i+1) % R.length]; return a + x*z2 - x2*z; }, 0)) || 1;
    let best = null;
    R.forEach(([x0, z0], i) => { const [x1, z1] = R[(i+1) % R.length], dx = x1-x0, dz = z1-z0, l2 = dx*dx + dz*dz || 1, k = Math.max(0, Math.min(1, ((pt.x-x0)*dx + (pt.z-z0)*dz)/l2));
      const mx = x0 + dx*k, mz = z0 + dz*k, d = Math.hypot(pt.x - mx, pt.z - mz); if (!best || d < best.d) { const l = Math.sqrt(l2); best = {d, i, m:[mx, mz], n:[sgn*dz/l, -sgn*dx/l], e:[[x0, z0], [x1, z1]]}; } });
    const [mx, mz] = best.m, ox = mx + best.n[0]*.4, oz = mz + best.n[1]*.4, nb = terraceAt(ox, oz, t.id);
    return {...best, hi:tH(t, mx, mz), go:nb ? tH(nb, ox, oz) : heightN(ox, oz), nb};
  }
  function showWall(t, pt) {
    hideInfo(); const w = wallInfo(t, pt); highlight(w.e, false, 0xff8a3d);
    const owner = w.hi >= w.go || !w.nb ? t : w.nb;   // la vora és del bancal de dalt
    w.tal = isTal(w.m[0], w.m[1]);
    const other = w.nb ? esc(w.nb.name) : 'el terreno';
    $('infoBody').innerHTML = `<h2>Muro de ${esc(t.name)}</h2><p class="sub">Separa ${esc(t.name)} de ${other}</p>
      <div class="lbl">Altura del muro en este punto (m)</div>
      <div class="step"><button class="btn" id="wDn" aria-label="Más bajo">−</button><input id="wH" type="number" step="0.1" inputmode="decimal" value="${Math.abs(w.hi - w.go).toFixed(1)}"><button class="btn" id="wUp" aria-label="Más alto">+</button></div>
      <p class="note">${w.hi >= w.go ? `Mueve ${esc(t.name)} arriba o abajo.` : `${esc(t.name)} queda por debajo: el muro aguanta la tierra de arriba.`}</p>
      <div class="lbl" style="margin-top:10px">Este borde</div>
      <div class="seg" role="group"><button class="btn sm" id="vMur" aria-pressed="${!w.tal}">Muro de piedra</button><button class="btn sm" id="vTal" aria-pressed="${!!w.tal}">Talud de tierra</button></div>
      <p class="note">Talud: en lugar de muro, una pendiente de tierra suave hasta el terreno de al lado.</p>
      <button class="btn ghost" id="wRamp" style="width:100%;margin-top:6px">Sin muro: hacer rampa hasta aquí</button>
      <button class="btn ghost" id="wEdit" style="width:100%;margin-top:8px">Ver ${esc(t.name)}</button>`;
    $('info').style.display = 'block';
    const sign = w.hi >= w.go ? 1 : -1;
    const apply = v => { const cur = Math.abs(w.hi - w.go), d = (v - cur)*sign; t.ha += d; t.hb += d; t.auto = false; saveTerraces(); refreshAll(); showWall(t, pt); };
    $('wUp').onclick = () => apply(Math.abs(w.hi - w.go) + .1);
    $('wDn').onclick = () => apply(Math.max(0, Math.abs(w.hi - w.go) - .1));
    $('wH').onchange = () => { const v = parseFloat($('wH').value); if (isFinite(v) && v >= 0) apply(v); };
    $('wRamp').onclick = () => {   // el bancal fa pendent fins a l'alçada del veí en aquest mur
      const [mx, mz] = w.m, nx = w.n[0], nz = w.n[1];
      const far = Math.max(...t.ring.map(([x, z]) => (mx - x)*nx + (mz - z)*nz));
      const A = [mx - nx*far, mz - nz*far], hA = tH(t, A[0], A[1]);
      Object.assign(t, {mode:'incl', auto:false, sloped:true, a:A, b:[mx - nx*.2, mz - nz*.2], ha:+hA.toFixed(2), hb:+w.go.toFixed(2)});
      saveTerraces(); refreshAll(); showTerrace(t); showHint('Ahora ' + t.name + ' hace rampa hasta el muro.', 5000); };
    $('wEdit').onclick = () => showTerrace(t);
    const side = () => {   // totes les vores seguides que toquen el mateix veí
      const R = t.ring, n = R.length, key = i => { const [x0, z0] = R[i], [x1, z1] = R[(i+1) % n], wi = wallInfo(t, {x:(x0+x1)/2, z:(z0+z1)/2}); return wi.nb ? wi.nb.id : '-'; };
      const k0 = key(w.i), out = [w.i]; for (let d = 1; d < n; d++) { const i = (w.i + d) % n; if (key(i) !== k0) break; out.push(i); }
      for (let d = 1; d < n; d++) { const i = (w.i - d + n) % n; if (out.includes(i) || key(i) !== k0) break; out.push(i); }
      return out.map(i => [R[i].slice(), R[(i+1) % n].slice()]); };
    $('vTal').onclick = () => { if (w.tal) return; const S = side(); owner.tal = [...(owner.tal || []), ...S]; saveTerraces(); refreshAll(); showWall(t, pt); showHint('Borde en talud de tierra.', 3000); };
    $('vMur').onclick = () => { if (!w.tal) return; const S = side(), near = ([a, b]) => S.some(([c]) => segD(c[0], c[1], a, b)[0] < .35);
      [t, w.nb].forEach(o => { if (!o) return; if (o.talAll) { o.talAll = false; o.tal = talSegs({...o, talAll:true}).filter(sg => !near(sg)); } else if (o.tal) o.tal = o.tal.filter(sg => !near(sg) && !S.some(([c, d]) => segD((sg[0][0]+sg[1][0])/2, (sg[0][1]+sg[1][1])/2, c, d)[0] < .35)); });
      saveTerraces(); refreshAll(); showWall(t, pt); };
  }

  // ---- llegenda: tot el que hi ha, a un clic
  const hex = c => '#' + c.toString(16).padStart(6, '0');
  var V11 = false, V12 = false, V13 = false, marks = [], rectA = null;
  function renderLegend() {
    if (!V11) return; if (V13) v13Refresh();
    gapList = [];
    const tr = (k, id) => `<button class="ico del" data-del="${k}:${id}" aria-label="Borrar" title="Borrar"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v6M14 11v6"/></svg></button>`;
    const row = (k, id, col, name, extra, del=true) => `<div class="lay"><button class="li" data-k="${k}:${id}"><i class="dot" style="background:${col}"></i><b>${esc(name)}</b><span>${extra}</span></button>${del ? tr(k, id) : ''}</div>`;
    const eye = (l, n) => `<button class="eye" data-l="${l}" aria-pressed="${!HID[l]}" aria-label="${HID[l] ? 'Mostrar' : 'Ocultar'} ${n}">${HID[l] ? 'mostrar' : 'ocultar'}</button>`;
    const none = t => `<p class="empty">${t}</p>`;
    const cult = zones.filter(z => z.kind !== 'agua'), agua = zones.filter(z => z.kind === 'agua');
    const mk = c => marks.filter(m => m.cat === c), mrow = m => row('m', m.id, CATCOL[m.cat], m.name, m.shape === 'rect' ? fmt(areaOf(m.pts), 0) + ' m²' : m.pts.length > 1 ? fmt(m.pts.reduce((a, q, i) => i ? a + Math.hypot(q[0] - m.pts[i-1][0], q[1] - m.pts[i-1][1]) : 0, 0), 0) + ' m' : (m.type !== m.name.replace(/ \d+$/, '') ? m.type : ''));
    const zx = z => fmt(areaOf(z.ring), 0) + ' m²' + (z.kind === 'agua' ? '' : ' · ' + ({herbaceos:'herbáceos', lenosos:'leñosos', ganaderia:'ganadería'}[z.tipo] || 'zona') + (z.cub ? ' · cubierta' : ''));
    let h = `<div class="ttl">Capas</div>`;
    h += `<h3>Terreno</h3>` + row('f', '', '#ff8a3d', 'Límite de la finca', Math.round(areaOf(fincaRing)).toLocaleString('es-ES') + ' m²', false);
    h += `<h4>Bancales (${faces.length})</h4>` + (faces.length ? faces.map(t => row('t', t.id, t.mode === 'natural' ? '#93a96f' : '#b9a88a', t.name, (t.mode === 'natural' ? 'natural · ' : t.mode === 'incl' ? 'inclinado · ' : 'llano · ') + Math.round(areaOf(t.ring)) + ' m²', faces.length > 1)).join('') : none('Pon muros para dividir la finca en bancales.'));
    if (walls.length) h += `<h4>Líneas de bancal (${walls.length})</h4>` + walls.map((w, i) => row('w', i, '#8b7a62', 'Línea ' + (i + 1), fmt(w.pts.reduce((a, q, k) => k ? a + Math.hypot(q[0] - w.pts[k-1][0], q[1] - w.pts[k-1][1]) : 0, 0), 0) + ' m')).join('');
    h += `<h4>Caminos (${paths.length})${eye('p', 'caminos')}</h4>` + (paths.length ? paths.map(q => row('p', q.id, '#d9c7a0', q.name, fmt(pathPlan(q).len, 0) + ' m')).join('') : none('Ninguno todavía.'));
    h += `<h3>Cultivos (${cult.length + beds.length})${eye('z', 'zonas')}</h3>` + (cult.length ? cult.map(z => row('z', z.id, z.color, z.name, zx(z))).join('') : none('Ninguna zona de cultivo todavía.'));
    if (beds.length) h += beds.map(b => row('b', b.id, '#6b4a30', b.name, Math.round(b.L*b.W) + ' m²')).join('');
    h += `<h3>Árboles (${mk('arbol').length})${eye('A', 'árboles')}</h3>` + (mk('arbol').length ? mk('arbol').map(mrow).join('') : none('Ninguno todavía.'));
    h += `<h3>Lugares (${mk('lugar').length})${eye('L', 'lugares')}</h3>` + (mk('lugar').length ? mk('lugar').map(mrow).join('') : none('Ninguno todavía.'));
    h += `<h3>Agua (${mk('agua').length + agua.length})${eye('W', 'agua')}</h3>` + (mk('agua').length + agua.length ? mk('agua').map(mrow).join('') + agua.map(z => row('z', z.id, z.color, z.name, zx(z))).join('') : none('Ninguna todavía.'));
    $('legend').innerHTML = h;
    $('legend').querySelectorAll('.eye').forEach(e => e.onclick = ev => { ev.stopPropagation(); HID[e.dataset.l] = !HID[e.dataset.l]; applyHid(); renderLegend(); });
    $('legend').querySelectorAll('[data-del]').forEach(b => b.onclick = ev => { ev.stopPropagation(); if (sess) return; const [k, id] = b.dataset.del.split(':');
      if (k === 't') { const t = faces.find(x => x.id === id); if (t) removeBancal(t); return; }
      const it = k === 'w' ? walls[+id] : k === 'm' ? marks.find(x => x.id === id) : k === 'z' ? zones.find(x => x.id === id) : k === 'p' ? paths.find(x => x.id === id) : beds.find(x => x.id === id); if (it) delItem(k, it); });
    $('legend').querySelectorAll('.li').forEach(b => b.onclick = () => { if (sess) return; const [k, id] = b.dataset.k.split(':');
      if (k === 't') { const t = faces.find(x => x.id === id); focusOn(centroid(t.ring), Math.sqrt(areaOf(t.ring))); showTerrace(t); }
      else if (k === 'p') { const q = paths.find(x => x.id === id); focusOn(centroid(q.pts), pathPlan(q).len/2); showPath(q); }
      else if (k === 'z') { const z = zones.find(x => x.id === id); focusOn(centroid(z.ring), Math.sqrt(areaOf(z.ring))); showZone(z); }
      else if (k === 'b') { const bd = beds.find(x => x.id === id); focusOn([bd.x, bd.z], Math.max(bd.L, bd.W)); showBed(bd); }
      else if (k === 'w') { const w = walls[+id]; focusOn(centroid(w.pts), 20); }
      else if (k === 'm') { const m = marks.find(x => x.id === id); focusOn(m.pts.length > 1 ? centroid(m.pts) : m.pts[0], 18); }
      else { focusOn(centroid(fincaRing), ext); showParcel(); } });
    if (typeof renderGuide === 'function') renderGuide();
  }
  const CATCOL = {arbol:'#4d7a33', lugar:'#5d7488', agua:'#3d86c6'};
  // ===================== v11 · Construye tu primera finca =====================
  // dock (Terreno / Zonas / Borrar + Capas, Vista, Ajustes, Ayuda), guía de 8 pasos, zonas de cultivo, árboles, lugares, agua y borrar
  const KEY_M = 'finca3d.v11.marcas', KEY_G = 'finca3d.v11.guia'; const CATL = {arbol:'A', lugar:'L', agua:'W'};
  marks = load(KEY_M, []); if (!Array.isArray(marks)) marks = []; marks = marks.filter(m => m && Array.isArray(m.pts) && m.pts.length && CATL[m.cat]);
  const saveMarks = () => store(KEY_M, marks);
  const G = Object.assign({skip:[], ok:[], off:false}, load(KEY_G, {}) || {}); const saveG = () => store(KEY_G, G);
  const mLayer = new THREE.Group(); scene.add(mLayer); const mObjs = new Map(); const mG = {}; Object.values(CATL).forEach(l => { mG[l] = new THREE.Group(); mLayer.add(mG[l]); });
  const CAT = {arbol:{col:'#3f6b2a', nom:'Árbol'}, lugar:{col:'#5d7488', nom:'Lugar'}, agua:{col:'#3d86c6', nom:'Agua'}};
  const LUGARES = ['Casa', 'Caseta de herramientas', 'Almacén', 'Garaje', 'Corral', 'Aparcamiento', 'Bomba de agua', 'Compost', 'Grifo', 'Pozo', 'Cuadro eléctrico', 'Leñera', 'Barbacoa', 'Mesa', 'Banco', 'Portón de entrada', 'Placas solares', 'Contenedor', 'Colmenas (próximamente)', 'Gallinero (próximamente)'];
  const ARBOLES = ['Olivo', 'Almendro', 'Higuera', 'Nogal', 'Cerezo', 'Melocotonero', 'Albaricoquero', 'Ciruelo', 'Manzano', 'Peral', 'Membrillero', 'Granado', 'Caqui', 'Algarrobo', 'Avellano', 'Limonero', 'Naranjo', 'Kiwi', 'Vid (parra)', 'Pino', 'Encina', 'Chopo'];
  const mkMat = c => new THREE.MeshStandardMaterial({color:c, roughness:.85});
  const trunkM = mkMat(0x6d5236), leafM = mkMat(0x4d7a33), pinM = mkMat(0xfffaf0), waterM = new THREE.MeshStandardMaterial({color:0x3d86c6, roughness:.3, metalness:.1});
  function dropMark(m) { const o = mObjs.get(m.id); if (o) { o.parent && o.parent.remove(o); disposeObj(o); mObjs.delete(m.id); } delLabel(CATL[m.cat] + m.id); }
  function buildMark(m) {
    dropMark(m); const g = new THREE.Group(), [x, z] = m.pts[0], y = heightAt(x, z);
    if (m.shape === 'rect') { g.add(buildHouse(m)); const c = centroid(m.pts); setLabel(CATL[m.cat] + m.id, m.name, () => [c[0], heightAt(c[0], c[1]) + 4.2, c[1]], 'z'); }
    else if (m.type === 'Río' && m.pts.length > 1) { g.add(ribbon(m.pts, m.w || 3.2)); const c = m.pts[Math.floor(m.pts.length/2)]; setLabel(CATL[m.cat] + m.id, m.name, () => [c[0], heightAt(c[0], c[1]) + 1.6, c[1]], 'z'); }
    else if (m.pts.length > 1) {   // línea (acequia)
      const P = drape(m.pts, .5, false).map(([a, b]) => new THREE.Vector3(a, heightAt(a, b) + .15, b));
      if (P.length > 1) { const tube = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(P), Math.max(8, P.length*2), .28, 6), waterM); g.add(tube); }
      const c = m.pts[Math.floor(m.pts.length/2)]; setLabel(CATL[m.cat] + m.id, m.name, () => [c[0], heightAt(c[0], c[1]) + 1.6, c[1]], 'z');
    } else if (m.cat === 'arbol') {
      const t = new THREE.Mesh(new THREE.CylinderGeometry(.25, .35, 2.2, 6), trunkM); t.position.set(x, y + 1.1, z); t.castShadow = true; g.add(t);
      const c = new THREE.Mesh(new THREE.IcosahedronGeometry(2.1, 0), leafM); c.position.set(x, y + 3.2, z); c.scale.set(1, .85, 1); c.castShadow = true; g.add(c);
      setLabel(CATL[m.cat] + m.id, m.name, () => [x, y + 5.6, z], 'z');
      const circ = [...Array(40)].map((_, i) => [x + 2.6*Math.cos(i/40*6.2832), z + 2.6*Math.sin(i/40*6.2832)]); circ.push(circ[0]);
      const cl = new THREE.Line(new THREE.BufferGeometry().setFromPoints(circ.map(([a, b]) => new THREE.Vector3(a, heightAt(a, b) + .25, b))), new THREE.LineDashedMaterial({color:0x7cd23a, dashSize:.7, gapSize:.45}));
      cl.computeLineDistances(); g.add(cl);
    } else if (m.type === 'Depósito') {
      const d = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.1, 1.8, 16), waterM); d.position.set(x, y + .9, z); d.castShadow = true; g.add(d);
      setLabel(CATL[m.cat] + m.id, m.name, () => [x, y + 2.8, z], 'z');
    } else {
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(.06, .06, 1.8, 6), pinM); pole.position.set(x, y + .9, z); g.add(pole);
      const head = new THREE.Mesh(new THREE.SphereGeometry(.42, 14, 10), mkMat(new THREE.Color(CAT[m.cat].col))); head.position.set(x, y + 2, z); head.castShadow = true; g.add(head);
      setLabel(CATL[m.cat] + m.id, m.name, () => [x, y + 3, z], 'z');
    }
    g.userData.mark = m.id; g.traverse(o => o.userData.mark = m.id); mObjs.set(m.id, g); mG[CATL[m.cat]].add(g);
  }
  marks.forEach(buildMark);
  const applyHidM = () => { Object.entries(mG).forEach(([l, g]) => g.visible = !HID[l]); };
  applyHidM();

  // ---- avisos con «Deshacer»
  const toast = document.createElement('div'); toast.id = 'toast'; toast.className = 'card'; toast.innerHTML = '<span id="toastT"></span><button class="btn ghost sm" id="toastU">Deshacer</button>'; document.body.appendChild(toast);
  let toastTimer = null, undoFn = null;
  const showToast = (t, undo) => { $('toastT').textContent = t; undoFn = undo; $('toastU').style.display = undo ? '' : 'none'; toast.classList.add('on'); clearTimeout(toastTimer); toastTimer = setTimeout(() => toast.classList.remove('on'), 4000); };
  $('toastU').onclick = () => { if (undoFn) undoFn(); undoFn = null; toast.classList.remove('on'); };

  // ---- borrar (con deshacer)
  function delItem(k, it) {
    delHover(null); hideInfo();
    if (k === 'm') { const i = marks.indexOf(it); marks.splice(i, 1); dropMark(it); saveMarks(); renderLegend();
      showToast(`«${it.name}» borrado.`, () => { marks.splice(i, 0, it); buildMark(it); saveMarks(); renderLegend(); }); }
    else if (k === 'z') { const i = zones.indexOf(it); zones = zones.filter(o => o !== it); dropZone(it); saveZones(); renderLegend();
      showToast(`«${it.name}» borrada.`, () => { zones.splice(i, 0, it); buildZone(it); saveZones(); renderLegend(); }); }
    else if (k === 'p') { const o = pObjs.get(it.id); if (o) { pLayer.remove(o); disposeObj(o); } pObjs.delete(it.id); delLabel('p' + it.id); paths = paths.filter(x => x !== it); savePaths(); refreshAll();
      showToast(`«${it.name}» borrado.`, () => { paths.push(it); savePaths(); refreshAll(); }); }
    else if (k === 'w') { walls = walls.filter(w => w !== it); reAll(); saveTerraces();
      showToast('Muro borrado. Los bancales se han recalculado.', () => { walls.push(it); reAll(); saveTerraces(); }); }
    else if (k === 'b') { const bk = {...it}; removeBed(it.id); renderLegend();
      showToast(`«${it.name}» borrado.`, () => { beds.push(bk); saveBeds(); renderBed(bk); renderLegend(); }); }
  }
  const segDist = (x, z, P) => { let d = 1e9; for (let i = 0; i < P.length - 1; i++) { const nb = nearestOn(x, z, [P[i], P[i+1]]); if (nb) d = Math.min(d, nb[2]); } return d; };
  function hitForDelete(e, g) {
    setRay(e); const mh = ray.intersectObjects(Object.entries(mG).filter(([l]) => !HID[l]).map(a => a[1]), true)[0]; if (mh) { const m = marks.find(o => o.id === mh.object.userData.mark); if (m) return ['m', m]; }
    if (!g) return null;
    { const vis = marks.filter(o => !HID[CATL[o.cat]]); const m = vis.find(o => o.shape === 'rect' && inPoly(g.x, g.z, o.pts)) || vis.filter(o => o.pts.length > 1 && o.shape !== 'rect').find(o => segDist(g.x, g.z, o.pts) < 1.2) || vis.find(o => o.pts.length === 1 && Math.hypot(o.pts[0][0] - g.x, o.pts[0][1] - g.z) < 1.8); if (m) return ['m', m]; }
    if (!HID.p) { const q = paths.find(q => segDist(g.x, g.z, q.pts) < corridor(q).w/2 + .4); if (q) return ['p', q]; }
    const w = walls.map(w => [w, segDist(g.x, g.z, w.pts)]).filter(a => a[1] < 1).sort((a, b) => a[1] - b[1])[0]; if (w) return ['w', w[0]];
    const bh = ray.intersectObjects([bedLayer], true).find(h => h.object.userData.bed); if (bh && !HID.b) return ['b', beds.find(b => b.id === bh.object.userData.bed)];
    if (!HID.z) { const z = zones.filter(z => inPoly(g.x, g.z, z.ring)).sort((a, b) => areaOf(a.ring) - areaOf(b.ring))[0]; if (z) return ['z', z]; }
    return null;
  }

  // ---- paneles nuevos
  const panelHTML = `
  <div id="cpanel" class="panel card"><h2>Nueva zona de cultivo</h2><p class="sub">Marca todas las zonas que quieras planificar y llevar al día: puedes hacer tantas como quieras.</p>
    <div class="cRow"><div class="seg" role="group" style="flex-wrap:wrap"><button class="btn" id="cH" aria-pressed="true">Herbáceos</button><button class="btn" id="cL" aria-pressed="false">Leñosos</button><button class="btn" id="cG" aria-pressed="false">Ganadería</button></div>
    <label class="chk"><input type="checkbox" id="cCub"> Invernadero o túnel</label></div>
    <p class="note" id="cNote"></p>
    <div class="pick3"><button class="btn ghost" id="cDraw">Dibujarla</button><button class="btn ghost" id="cBancal">Todo un bancal</button><button class="btn ghost" id="cFinca">Toda la finca</button><button class="btn ghost" id="cArb">Árbol individual</button></div>
    <p class="note lpHide">¿Árboles repartidos por toda la finca? Crea una zona de Leñosos con «Toda la finca» o «Todo un bancal». Después solo tendrás que marcar dónde está cada árbol.</p>
    </div>
  <div id="apanel" class="panel card"><h2>Agua</h2><p class="sub">Marca por dónde pasa y dónde se guarda el agua. El riego de cada cultivo se configurará más adelante, dentro de las zonas de cultivo.</p>
    <div class="pick2"><button class="btn ghost" id="aRio">Río<small>línea ancha</small></button><button class="btn ghost" id="aPis">Piscina<small>zona</small></button><button class="btn ghost" id="aAce">Acequia<small>línea</small></button><button class="btn ghost" id="aDep">Depósito<small>punto</small></button><button class="btn ghost" id="aBal">Balsa<small>zona</small></button><button class="btn ghost" id="aOtr">Otro punto de agua<small>fuente, aljibe…</small></button></div>
    <p class="note" id="aNote"></p></div>
  <div id="kpanel" class="panel card"><h2 id="kTitle">Nuevo lugar</h2><p class="sub" id="kSub"></p>
    <div class="combo"><input id="kQ" autocomplete="off" role="combobox" aria-expanded="false" aria-controls="kSug" aria-label="¿Qué quieres marcar?"><ul id="kSug" role="listbox" hidden></ul></div>
    <div id="kWr" hidden><div class="lbl">Ancho del río: <b id="kWv">3</b> m</div><input type="range" id="kW" min="1" max="15" step="0.5" value="3"></div>
    <p class="note" id="kNote"></p></div>`;
  document.body.insertAdjacentHTML('beforeend', panelHTML);
  document.body.insertAdjacentHTML('beforeend', `<div id="mkpanel" class="panel card"><h2 id="mkTitle"></h2><p class="sub" id="mkSub"></p>
    <div id="mkWr" hidden><div class="lbl">Ancho del río: <b id="mkWv">3</b> m</div><input type="range" id="mkW" min="1" max="15" step="0.5" value="3"></div>
    <div class="row" id="mkRot"><button class="btn ghost" id="mkL">↺ Girar</button><button class="btn ghost" id="mkR">Girar ↻</button></div>
    <div class="row"><button class="btn ghost" id="mkDel">Borrar</button><button class="btn pri" id="mkOk">Hecho</button></div></div>`);
  PANELS.push('cpanel', 'apanel', 'kpanel', 'mkpanel');
  $('mkOk').onclick = () => sess && sess.save && sess.save();
  $('mkL').onclick = () => { const m = sess && marks.find(o => o.pts === sess.ring()); if (m) rotMark(m, -Math.PI/12); };
  $('mkR').onclick = () => { const m = sess && marks.find(o => o.pts === sess.ring()); if (m) rotMark(m, Math.PI/12); };
  $('mkDel').onclick = () => { const m = sess && marks.find(o => o.pts === sess.ring()); if (!m) return; sess.save(); delItem('m', m); };

  // ---- zona de cultivo
  const TIPOS = {herbaceos:['cH', 'Herbáceos (huerto): hortalizas y cultivos de ciclo corto.', '#f2b233'], lenosos:['cL', 'Leñosos: frutales, olivos, almendros y viña.', '#e0623a'], ganaderia:['cG', 'Ganadería (próximamente): corral, gallinero, colmenas. Ya puedes marcar dónde están.', '#b07cd8']};
  let cTipo = 'herbaceos';
  const setTipo = t => { cTipo = t; Object.entries(TIPOS).forEach(([k, [id]]) => setPressed(id, k === t)); $('cNote').textContent = TIPOS[t][1]; };
  Object.entries(TIPOS).forEach(([k, [id]]) => $(id).onclick = () => setTipo(k));
  const tipoNom = z => z.kind === 'agua' ? 'Agua' : ({herbaceos:'Herbáceos', lenosos:'Leñosos', ganaderia:'Ganadería'})[z.tipo] || 'Zona';
  const zName = base => { let k = 1; while (zones.some(z => z.name === base + (k > 1 ? ' ' + k : ''))) k++; return base + (k > 1 ? ' ' + k : ''); };
  const newCultivo = extra => ({id:'z' + Date.now().toString(36), kind:'cultivo', tipo:cTipo, cub:$('cCub').checked, color:TIPOS[cTipo][2], name:zName(cTipo === 'herbaceos' ? 'Huerto' : cTipo === 'lenosos' ? 'Leñosos' : 'Ganadería'), ring:[], ...extra});
  const finishZone = z => { zones.push(z); buildZone(z); saveZones(); renderLegend(); showHint(`«${z.name}» hecha · ${fmt(areaOf(z.ring), 0)} m². Puedes seguir con otra.`, 4000); };
  function openCultivo(keep) {
    if (!keep) { setTipo('herbaceos'); $('cCub').checked = false; }
    QD.make = r => newCultivo({ring:r}); QD.color = () => TIPOS[cTipo][2]; QD.pts = [];
    startSession('cpick', 'cpanel', null, {light:true, hint:'Clic para poner puntos · Clic en el primer punto o doble clic para cerrar la zona', snap:() => '', restore:() => {}, cancel:qdCancel, save:() => endSession()});
    setCMode('draw');
  }
  $('cDraw').onclick = () => setCMode('draw');
  $('cFinca').onclick = () => finishZone(newCultivo({allFinca:true, ring:fincaRing.map(q => [...q])}));
  $('cBancal').onclick = () => { if (faces.length <= 1) { showHint('Todavía no hay bancales separados por muros: la zona ocupa toda la finca.', 5000); $('cFinca').click(); return; } setCMode('bancal'); };

  // ---- árboles, lugares y agua (puntos y líneas)
  let kCat = 'lugar', kType = '', kLine = null;
  function suggestK() {
    const v = $('kQ').value.trim(), n = norm(v), list = kCat === 'arbol' ? ARBOLES : LUGARES;
    const opts = n ? list.filter(o => norm(o).includes(n)).slice(0, 6) : [];
    if (v && !list.some(o => norm(o) === n)) opts.push('＋ ' + v);
    $('kSug').innerHTML = opts.map((o, i) => `<li role="option" data-v="${esc(o.replace(/^＋ /, ''))}"${i ? '' : ' aria-selected="true"'}>${esc(o)}</li>`).join('');
    $('kSug').hidden = !opts.length || document.activeElement !== $('kQ'); $('kQ').setAttribute('aria-expanded', String(!$('kSug').hidden));
    $('kSug').querySelectorAll('li').forEach(li => li.onpointerdown = ev => { ev.preventDefault(); pickK(li.dataset.v); });
  }
  const norm = s => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
  function pickK(v) { kType = v.replace(/ \(próximamente\)$/, ''); $('kQ').value = kType; $('kSug').hidden = true;
    $('kNote').textContent = isBuild(kType) ? 'Toca en el mapa dónde está. Luego lo puedes mover, girar o cambiar de tamaño.' : kLine ? `Clic en el mapa para ir poniendo puntos de la ${kType.toLowerCase()} · Doble clic para terminar y empezar otra.` : `Ahora toca en el mapa dónde está. Puedes poner varios seguidos.`; }
  $('kQ').oninput = () => { kType = ''; suggestK(); }; $('kQ').onfocus = suggestK; $('kQ').onblur = () => setTimeout(() => { $('kSug').hidden = true; }, 150);
  $('kQ').onkeydown = e => { if (e.key === 'Enter') { const f = $('kSug').querySelector('li'); pickK(f ? f.dataset.v : $('kQ').value.trim()); } };
  function openMark(cat, type, line) {
    kCat = cat; kType = type || ''; kLine = line ? [] : null;
    $('kTitle').textContent = cat === 'arbol' ? 'Árbol importante' : cat === 'agua' ? (line ? 'Acequia' : type || 'Punto de agua') : 'Nuevo lugar';
    $('kSub').textContent = cat === 'arbol' ? 'Algunos árboles merecen su propia ficha: la higuera vieja, el nogal de la entrada. Si son muchos en filas, mejor una zona de cultivo de leñosos.' : cat === 'agua' ? 'Se guardará como agua de la finca.' : 'Lo que te ayuda a orientarte o necesita mantenimiento: la casa, la caseta, la bomba de agua…';
    $('kQ').value = kType; $('kQ').placeholder = cat === 'arbol' ? 'Especie (olivo, higuera…)' : '¿Qué quieres marcar?';
    $('kQ').parentElement.style.display = cat === 'agua' && type ? 'none' : '';
    $('kNote').textContent = kType ? (line ? 'Clic en el mapa para ir poniendo puntos · Doble clic para terminar y empezar otra.' : 'Toca en el mapa dónde está. Puedes poner varios seguidos.') : 'Escribe o elige de la lista y después toca en el mapa.';
    $('kWr').hidden = type !== 'Río';
    startSession(line ? 'mline' : 'mark', 'kpanel', null, {light:true, snap:() => JSON.stringify(kLine), restore:x => { kLine = JSON.parse(x); previewLine(kLine); }, hint:line ? 'Clic para poner puntos · Doble clic para terminar' : 'Toca en el mapa dónde está',
      cancel:() => { if (kLine && kLine.length) { kLine = []; previewLine(null); showHint('Línea descartada.', 2000); return; } previewLine(null); endSession(); },
      save:() => { if (kLine && kLine.length > 1) addMark(kLine, kType === 'Río' ? {w:+$('kW').value} : null); previewLine(null); endSession(); }});
    if (!kType) setTimeout(() => $('kQ').focus(), 60);
  }
  function addMark(pts, extra) {
    const base = kType || CAT[kCat].nom; let k = 1; while (marks.some(m => m.name === base + (k > 1 ? ' ' + k : ''))) k++;
    const m = {id:'m' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5), cat:kCat, type:base, name:base + (k > 1 ? ' ' + k : ''), pts:pts.map(q => [...q]), ...(extra || {})};
    marks.push(m); buildMark(m); saveMarks(); renderLegend(); if (sess && sess.light && sess.handles && typeof moveHandles === 'function') { clearHandles(); sess.handles(); } return m;
  }
  let lineObj = null; var rPrev = null;
  function previewLine(P) { if (rPrev) { scene.remove(rPrev); disposeObj(rPrev); rPrev = null; }
    if (lineObj) { scene.remove(lineObj); disposeObj(lineObj); lineObj = null; }
    if (mode === 'mline' && kType === 'Río' && P && P.length > 1) { rPrev = ribbon(P, +$('kW').value); scene.add(rPrev); return; }   // el riu, amb el seu ample real
    if (!P || P.length < 2) return;
    lineObj = new THREE.Line(new THREE.BufferGeometry().setFromPoints(drape(P.length > 1 ? P : [P[0], P[0]], .5, false).map(([a, b]) => new THREE.Vector3(a, heightAt(a, b) + .3, b))), new THREE.LineBasicMaterial({color:0x3d86c6, depthTest:false})); lineObj.renderOrder = 12; scene.add(lineObj); }
  $('aAce').onclick = () => { sess = null; openMark('agua', 'Acequia', true); };
  $('aDep').onclick = () => { sess = null; openMark('agua', 'Depósito'); };
  $('aRio').onclick = () => { sess = null; openMark('agua', 'Río', true); };
  $('aPis').onclick = () => aZone('piscina');
  $('aOtr').onclick = () => { sess = null; openMark('agua', ''); $('kQ').parentElement.style.display = ''; $('kQ').placeholder = 'Fuente, aljibe, abrevadero…'; };
  $('aBal').onclick = () => aZone('balsa');
  const openAgua = () => { QD.make = null; QD.pts = []; startSession('apick', 'apanel', null, {light:true, hint:'Elige qué quieres marcar', snap:() => '', restore:() => {}, cancel:qdCancel, save:() => endSession()}); $('aNote').textContent = ''; ['aPis', 'aBal'].forEach(i => setPressed(i, false)); };

  // ---- clics en el mapa para los modos nuevos (antes que el resto)
  canvas.addEventListener('pointerup', e => {
    if (e._v11 || hDrag || !down || Math.hypot(e.clientX - down.x, e.clientY - down.y) > 5 || e.button !== 0 || anim) return;
    if (mode === 'mark') { if (!kType && $('kQ').value.trim()) { const v = $('kQ').value.trim(), n0 = norm(v), lst = kCat === 'arbol' ? ARBOLES : LUGARES, hit = lst.find(o => norm(o).startsWith(n0)); pickK(hit || v); }
      if (!kType) { showHint(kCat === 'arbol' ? 'Primero escribe la especie (olivo, higuera…).' : 'Primero escribe qué es.', 3000); $('kQ').focus(); return; } const g = groundHit(e); if (!g) return;
      if (!inPoly(g.x, g.z, fincaRing)) { showHint('Eso queda fuera de tu terreno. Amplía el límite si también lo usáis.', 4000); return; }
      if (isBuild(kType)) { const m = addMark(rectAt([g.x, g.z], BSIZE[kType] || [4, 3]), {shape:'rect'}); showHint(`«${m.name}» puesto. Después lo puedes tocar para moverlo o cambiar su tamaño.`, 5000); e._v11 = true; return; }
      const m = addMark([[g.x, g.z]]); showHint(`«${m.name}» puesto. Toca otro sitio para poner más.`, 4000); e._v11 = true; return; }
    if (mode === 'mline') { const g = groundHit(e); if (!g) return; if (e.detail > 1) return; kLine.push([g.x, g.z]); previewLine(kLine); e._v11 = true; return; }
    if (mode === 'pickface') { const g = groundHit(e); const f = g && faces.find(p => inPoly(g.x, g.z, p.ring)); if (!f) { showHint('Toca dentro de un bancal.', 3000); return; }
      e._v11 = true; finishZone(newCultivo({of:f.id, ring:f.ring.map(q => [...q]), name:zName(f.name + ' · ' + (cTipo === 'herbaceos' ? 'huerto' : cTipo === 'lenosos' ? 'leñosos' : 'ganadería'))})); return; }
    if (!sess && !delMode) { setRay(e); const mh = ray.intersectObjects(Object.entries(mG).filter(([l]) => !HID[l]).map(a => a[1]), true)[0]; const mk = mh && marks.find(o => o.id === mh.object.userData.mark);
      if (mk) { e._v11 = true; editMark(mk); return; } }
    if (!sess && delMode) { const g = groundHit(e); const h = hitForDelete(e, g); e._v11 = true;
      if (h && e.pointerType === 'touch' && armed !== h[1]) { delHover(h, e); armed = h[1]; return; } armed = null;
      if (h) delItem(h[0], h[1]); else showHint('Aquí no hay nada que borrar. El límite y los bancales no se borran: para quitar un bancal, borra su línea.', 5000); }
  }, true);
  canvas.addEventListener('dblclick', () => { if (mode === 'mline' && sess && kLine && kLine.length > 1) { const m = addMark(kLine, kType === 'Río' ? {w:+$('kW').value} : null); kLine = []; previewLine(null); showHint(`«${m.name}» hecho. Puedes dibujar otro.`, 4000); } });

  // ---- dock
  const ico = {terr:'<path d="M2 19l6-9 4 5 3-4 7 8z"/><path d="M8 10l2-3"/>', zona:'<rect x="4" y="5" width="16" height="14" rx="2" stroke-dasharray="3 2.5"/><path d="M8 15c2-4 6-4 8 0"/>', borr:'<path d="M7 20h11"/><path d="M4.5 14.5l8-8a2 2 0 012.8 0l3.2 3.2a2 2 0 010 2.8L13 18H8z"/><path d="M9 10l5 5"/>',
    cap:'<path d="M12 3l9 5-9 5-9-5 9-5z"/><path d="M3 13l9 5 9-5"/>', vis:'<path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>', aj:'<circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M4.2 4.2l2.1 2.1M17.7 17.7l2.1 2.1M2 12h3M19 12h3M4.2 19.8l2.1-2.1M17.7 6.3l2.1-2.1"/>', ay:'<circle cx="12" cy="12" r="9"/><path d="M9.5 9.5a2.5 2.5 0 114 2c-1 .7-1.5 1.2-1.5 2.5"/><path d="M12 17h.01"/>',
    lim:'<path d="M4 6l6-2 8 3 2 9-7 4-8-3z" stroke-dasharray="3 2"/>', mur:'<path d="M3 17h18M3 13h18M6 13v4M12 13v4M18 13v4M9 9v4M15 9v4M3 9h18"/>', cam:'<path d="M7 21c0-6 10-6 10-12 0-3-2-5-4-6"/><path d="M11 21c0-4 8-5 8-11"/>', mod:'<path d="M4 20c3-8 6-8 8-4s5 3 8-6"/><circle cx="17" cy="6" r="2"/>',
    cul:'<path d="M12 21V11"/><path d="M12 11c0-4 3-6 7-6 0 4-3 6-7 6zM12 13c0-3-2-5-6-5 0 3 2 5 6 5z"/>', arb:'<circle cx="12" cy="9" r="6"/><path d="M12 15v6"/>', lug:'<path d="M12 21s-6-6-6-11a6 6 0 0112 0c0 5-6 11-6 11z"/><circle cx="12" cy="10" r="2"/>', agu:'<path d="M12 3s6 7 6 11a6 6 0 01-12 0c0-4 6-11 6-11z"/>'};
  const sv = (k, w=1.9) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round">${ico[k]}</svg>`;
  const TOOLS = {t:['Terreno · la forma de la finca', [['lim', 'Límite', 1, () => $('limit').click()], ['mur', 'Bancales', 2, () => $('addT').click()], ['cam', 'Camino', 3, () => $('addP').click()], ['mod', 'Modelar (avanzado)', 4, () => $('addM').click()]]],
    z:['Zonas · qué haces en la finca', [['cul', 'Zona de cultivo', 5, openCultivo], ['lug', 'Lugar', 7, () => openMark('lugar')], ['agu', 'Agua', 8, openAgua]]]};
  document.body.insertAdjacentHTML('beforeend', `
    <div id="tray" class="card" hidden><div id="trayT"></div><div id="tl"></div><div id="keys"></div></div>
    <div id="capPop" class="card pop"></div>
    <div id="viewPop" class="card pop"><div class="ttl" style="margin:0 2px 8px">Vista</div></div>
    <div id="ajPop" class="card pop"><div class="ttl" style="margin:0 2px 8px">Ajustes</div>
      <button class="btn ghost aj" id="ajTut">Ver la guía otra vez</button><button class="btn ghost aj" id="ajCopy">Copiar mis datos (JSON)</button><button class="btn ghost aj" id="ajDown">Descargar mis datos (JSON)</button><button class="btn ghost aj" id="ajImp">Importar datos (JSON)</button><input type="file" id="ajFile" accept="application/json,.json" hidden><button class="btn ghost aj" id="ajReset">Volver a empezar</button>
      <p class="note">Idioma: español · Català (próximamente) · Unidades: m, m², ha</p></div>
    <nav id="dock" aria-label="Herramientas">
      <div class="dg"><button class="db" data-m="t" aria-pressed="false">${sv('terr')}<span>Terreno</span></button><button class="db" data-m="z" aria-pressed="false">${sv('zona')}<span>Zonas</span></button><button class="db" data-m="b" aria-pressed="false">${sv('borr')}<span>Borrar</span></button><button class="db sm hU" id="gUndo" disabled aria-label="Deshacer">↶<span>Deshacer</span></button><button class="db sm hU" id="gRedo" disabled aria-label="Rehacer">↷<span>Rehacer</span></button></div>
      <div class="dg"><button class="db sm" data-p="capPop">${sv('cap')}<span>Capas</span></button><button class="db sm" data-p="viewPop">${sv('vis')}<span>Vista</span></button><button class="db sm" data-p="ajPop">${sv('aj')}<span>Ajustes</span></button><button class="db sm" id="dHelp">${sv('ay')}<span>Ayuda</span></button></div>
    </nav>
    <aside id="guide" class="card"></aside>`);
  $('viewPop').append(...[...$('view').querySelector('.vbody').children]);
  $('capPop').append($('legend'));
  let dMode = null, delMode = false;
  const closePops = () => { document.querySelectorAll('.pop').forEach(q => q.classList.remove('on')); document.querySelectorAll('.db[data-p]').forEach(q => q.setAttribute('aria-pressed', 'false')); };
  function setDock(m) { dockSet(m); renderCoach(); if (!delMode) delHover(null); }
  function dockSet(m) {
    closePops(); dMode = dMode === m ? null : m; delMode = dMode === 'b'; document.body.classList.toggle('delmode', delMode);
    document.querySelectorAll('.db[data-m]').forEach(x => x.setAttribute('aria-pressed', String(x.dataset.m === dMode)));
    $('tray').hidden = !dMode; if (!dMode) return;
    if (dMode === 'b') { $('trayT').textContent = 'Borrar · toca lo que quieras quitar'; $('tl').innerHTML = '<p class="note" style="max-width:340px;margin:2px 4px">Toca una línea de bancal, un camino, una zona, un árbol o un lugar y se borra. Si te equivocas, «Deshacer». El límite y los bancales no se borran.</p>'; $('keys').innerHTML = '<span><kbd>Esc</kbd> salir de borrar</span>'; return; }
    const [t, list] = TOOLS[dMode], cur = curStep();
    $('trayT').textContent = t;
    $('tl').innerHTML = list.map(([k, n, st]) => `<button class="tile${cur && cur.n === st ? ' hl' : ''}" data-st="${st}">${sv(k, 1.8)}<span>${n}</span></button>`).join('');
    $('keys').innerHTML = dMode === 't' ? '<span><kbd>Clic</kbd> poner punto</span><span><kbd>Doble clic</kbd> terminar</span><span><kbd>Esc</kbd> cancelar</span>' : '<span><kbd>Clic</kbd> colocar</span><span><kbd>Esc</kbd> cancelar</span>';
    $('tl').querySelectorAll('.tile').forEach(b => b.onclick = () => { const it = list.find(x => x[2] === +b.dataset.st); closePops();
      const was = b.classList.contains('on'); if (sess && sess.light) { KEEPTRAY = true; closeLight(); KEEPTRAY = false; } if (was) return; it[3](); if (sess && sess.light) b.classList.add('on'); });
  }
  document.querySelectorAll('.db[data-m]').forEach(x => x.onclick = () => { if (sess) { if (!sess.light) return; closeLight(); } setDock(x.dataset.m); });
  document.querySelectorAll('.db[data-p]').forEach(x => x.onclick = () => { const p = $(x.dataset.p), on = !p.classList.contains('on'); closePops(); if (dMode) setDock(dMode); p.classList.toggle('on', on); x.setAttribute('aria-pressed', String(on)); });
  $('dHelp').onclick = () => { if (G.off) { G.off = false; saveG(); renderGuide(); showHint('La guía vuelve a estar a la izquierda. Ciérrala cuando quieras.', 5000); return; } showHint(sess ? sess.hint : HINT_VIEW, 12000); };
  $('ajTut').onclick = () => { G.off = false; G.skip = []; saveG(); renderGuide(); closePops(); };
  $('ajReset').onclick = () => { closePops(); $('rst').hidden = false; };
  // exportació: el document del model (src/model/export.ts), amb dates i història
  $('ajCopy').onclick = async () => { closePops();
    try { await navigator.clipboard.writeText(exportJSON(FS.doc)); showToast('Datos copiados. Pégalos en un archivo para guardarlos.'); } catch { showToast('No se ha podido copiar en este navegador.'); } };
  $('ajDown').onclick = () => { closePops(); const a = document.createElement('a'), url = URL.createObjectURL(new Blob([exportJSON(FS.doc)], {type:'application/json'}));
    a.href = url; a.download = exportFileName(FS.doc); document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 1000); showToast('Archivo descargado.'); };
  $('ajImp').onclick = () => { closePops(); $('ajFile').value = ''; $('ajFile').click(); };
  $('ajFile').onchange = async () => { const f = $('ajFile').files[0]; if (!f) return;
    try { const d = parseImport(await f.text()); FS.replaceAll(d); showToast('Datos importados. Recargando…'); setTimeout(() => location.reload(), 900); }
    catch (e) { showToast(e.message || 'No se ha podido importar.'); } };
  addEventListener('keydown', e => { if (e.key === 'Escape' && !sess) { if (dMode) setDock(dMode); closePops(); } });
  const lockDock = on => document.querySelectorAll('#dock .db[data-m]').forEach(b => b.disabled = on);

  // ---- guía «Construye tu primera finca»
  const STEPS = [
    {n:1, sec:'Terreno', t:'Marca todo tu terreno', m:'t', st:1, done:() => G.ok.includes(1) || FS.has(KEY_L), ok:'Ya está bien así',
      why:'Solo existe lo que queda dentro de la línea naranja. Cógelo todo: aparcamiento, acceso…', how:['Terreno › Límite', 'Arrastra los puntos naranjas', 'Guardar']},
    {n:2, sec:'Terreno', t:'Bancales', m:'t', st:2, done:() => walls.some(w => !w.open),
      why:'Dibuja dónde cambia el nivel: lo que queda entre líneas es un bancal. Las alturas se ponen solas.', how:['Terreno › Bancales', 'Clic donde empieza el cambio de nivel y clics siguiendo la curva', 'Termina en el límite o en otra línea']},
    {n:3, sec:'Terreno', t:'Caminos', m:'t', st:3, done:() => paths.length > 0,
      why:'Por dónde pasas a pie o con el coche. Puedes hacer varios seguidos.', how:['Terreno › Camino', 'Elige sendero, coche o escaleras', 'Clic al inicio y al final']},
    {n:5, sec:'Zonas', t:'Zonas de cultivo', m:'z', st:5, done:() => zones.some(z => z.kind !== 'agua'),
      why:'Todas las zonas que quieras planificar y llevar al día: cada huerto, los frutales, los olivos, la viña…', how:['Zonas › Zona de cultivo', 'Elige el tipo', 'Dibújala, o coge un bancal o toda la finca'],
      more:'¿Árboles repartidos por toda la finca? Zona de Leñosos con «Toda la finca». El riego y los semilleros se configurarán más adelante, dentro de cada zona. Ganadería: próximamente.'},
    {n:6, sec:'Zonas', t:'Árboles importantes', m:'z', st:5, done:() => marks.some(m => m.cat === 'arbol'),
      why:'Los que merecen ficha propia: la higuera vieja, el nogal de la entrada.', how:['Zonas › Zona de cultivo › Árbol individual', 'Elige la especie', 'Toca dónde está']},
    {n:7, sec:'Zonas', t:'Lugares', m:'z', st:7, done:() => marks.some(m => m.cat === 'lugar'),
      why:'La casa, la caseta, el aparcamiento, la bomba de agua, el compost…', how:['Zonas › Lugar', 'Escribe qué es', 'Toca dónde está']},
    {n:8, sec:'Zonas', t:'Agua', m:'z', st:8, done:() => marks.some(m => m.cat === 'agua') || zones.some(z => z.kind === 'agua'),
      why:'La acequia, el depósito, la balsa. El riego vendrá después, dentro de cada cultivo.', how:['Zonas › Agua', 'Elige qué es', 'Dibuja la línea o toca dónde está']}];
  const curStep = () => STEPS.find(s => !s.done() && !G.skip.includes(s.n)) || null;
  let openStep = null;
  function renderGuide() {
    const el = $('guide'); document.body.classList.toggle('guideoff', G.off);
    if (G.off) { const nm = load('finca3d.v13.nombre', ''); el.innerHTML = nm ? `<div class="fName">${esc(nm)}</div>` : ''; return; }
    const cur = curStep(), nd = STEPS.filter(s => s.done()).length; if (openStep == null && cur) openStep = cur.n;
    const isMin = G.min ?? matchMedia('(max-width:760px)').matches; el.classList.toggle('min', isMin);
    let h = `<button class="ghd" id="gHd" aria-expanded="${!isMin}"><b>Construye tu primera finca</b><span>${nd} de ${STEPS.length}</span><i class="gmin">${isMin ? '▾' : '▴'}</i></button><button class="gX" id="gX" aria-label="Cerrar la guía" title="Cerrar la guía">×</button><div class="gbar"><i style="width:${nd/STEPS.length*100}%"></i></div>${isMin ? '' : '<p class="gtip">Usa la foto satélite como guía: lo que queda es el dibujo. Aproximado es suficiente.</p>'}`
      + (isMin && cur ? `<div class="gnow"><span>Ahora: <b>${STEPS.indexOf(cur) + 1}. ${cur.t}</b></span><button class="btn pri sm gg" data-n="${cur.n}">Enséñame</button></div>` : '') + `<div class="gl">`;
    let sec = '';
    STEPS.forEach((s, ix) => { if (s.sec !== sec) { sec = s.sec; h += `<div class="gsec">${s.n === 1 ? '1 · Terreno' : '2 · Zonas'}</div>`; }
      const d = s.done(), sk = !d && G.skip.includes(s.n), now = cur && cur.n === s.n, op = openStep === s.n;
      h += `<div class="gm${d ? ' done' : ''}${now ? ' now' : ''}${op ? ' open' : ''}"><button class="gh" data-n="${s.n}" aria-expanded="${op}"><span class="st"></span><b>${ix + 1}. ${s.t}</b><small>${d ? 'Hecho' : sk ? 'Saltado' : now ? 'Ahora' : s.opt ? 'Opcional' : ''}</small></button>
        <div class="gb"><p class="why">${s.why}</p><p class="how">${s.how.join(' <span>›</span> ')}</p>${s.more ? `<details class="more2"><summary>Más info</summary><p class="ex">${s.more}</p></details>` : ''}
        <div class="row"><button class="btn pri gg" data-n="${s.n}">${d ? 'Hacer otro' : 'Enséñame'}</button>${!d ? `<button class="btn ghost gs" data-n="${s.n}">${s.ok || (sk ? 'Recuperar' : 'Saltar')}</button>` : ''}</div></div></div>`; });
    const allDone = STEPS.every(s => s.done() || G.skip.includes(s.n));
    setTimeout(() => { const x = $('gX'); if (x) x.onclick = () => { G.off = true; saveG(); renderGuide(); showHint('Guía cerrada. La vuelves a abrir con «Ayuda».', 4000); }; }, 0);
    h += `</div>${allDone && !G.fin ? '<div class="gfin"><b>¿Has acabado con tu finca?</b><span>Podrás retocarla más adelante.</span><button class="btn pri" id="gFin">Sí, he terminado</button></div>' : ''}${G.fin ? '<span id="gOff" hidden></span>' : '<button class="skipT" id="gOff">Omitir tutorial <span>(no recomendado si es tu primera vez)</span></button>'}`;
    el.innerHTML = h;
    $('gHd').onclick = () => { G.min = !isMin; saveG(); renderGuide(); };
    el.querySelectorAll('.gh').forEach(b => b.onclick = () => { openStep = openStep === +b.dataset.n ? -1 : +b.dataset.n; renderGuide(); });
    el.querySelectorAll('.gg').forEach(b => b.onclick = () => { if (sess) return; const s = STEPS.find(x => x.n === +b.dataset.n); startCoach(s); });
    el.querySelectorAll('.gs').forEach(b => b.onclick = () => { const n = +b.dataset.n, s = STEPS.find(x => x.n === n);
      if (s.ok) { if (!G.ok.includes(n)) G.ok.push(n); } else if (G.skip.includes(n)) G.skip = G.skip.filter(x => x !== n); else G.skip.push(n);
      saveG(); openStep = null; renderGuide(); });
    if ($('gFin')) $('gFin').onclick = () => openNameDlg();
    $('gOff').onclick = () => { G.off = true; saveG(); renderGuide(); };
    if (dMode && dMode !== 'b') { const c = curStep(); $('tl').querySelectorAll('.tile').forEach(t => t.classList.toggle('hl', !!c && +t.dataset.st === c.n)); }
    if (V12) checkFin();
    if (V13) placeLegend();
  }
  // la guía se actualiza cada vez que cambia algo (renderLegend se llama tras cada cambio)
  V11 = true; renderGuide();
  // al empezar y acabar una edición: cerrar desplegables y bloquear el dock
  $('lSave').addEventListener('click', () => { if (!G.ok.includes(1)) { G.ok.push(1); saveG(); } renderGuide(); });

  // vista plegable
  const setView = open => { $('view').classList.toggle('closed', !open); $('viewHead').setAttribute('aria-expanded', String(open)); $('viewArrow').textContent = open ? 'amagar' : 'mostrar'; store('finca3d.vista', open); };
  $('viewHead').onclick = () => setView($('view').classList.contains('closed'));
  setView(load('finca3d.vista', true) !== false);
  renderLegend();

  // ---- vista
  $('vDrone').onclick = () => { setPressed('vDrone', true); setPressed('vTop', false); flyTo(sess ? {p:controls.target.clone().add(new THREE.Vector3(60, 70, 60)), t:controls.target.clone()} : dronePose()); };
  $('vTop').onclick = () => { setPressed('vTop', true); setPressed('vDrone', false); flyTo(sess && sess.ring ? ringPose(sess.ring().length > 1 ? sess.ring() : fincaRing, 1.3) : topPose()); };
  // ---- pell «Juego» (esbós): mateixes dades, un altre aspecte
  let gameTrees = null;
  const segD2 = (x, z, P) => { let d = 1e9; for (let i = 0; i < P.length - 1; i++) d = Math.min(d, segD(x, z, P[i], P[i+1])[0]); return d; };
  const treeBlocked = (x, z) => zones.some(o => (o.kind === 'agua' || o.tipo === 'herbaceos' || o.tipo === 'ganaderia') && inPoly(x, z, o.ring))
    || beds.some(b => Math.abs(x - b.x) < b.L/2 + 1.5 && Math.abs(z - b.z) < b.L/2 + 1.5)
    || paths.some(q => segD2(x, z, q.pts) < (q.w || 1.2)/2 + 1.2) || walls.some(w => segD2(x, z, w.pts) < 1.2)
    || marks.some(m => m.shape === 'rect' ? inPoly(x, z, m.pts) || segD2(x, z, [...m.pts, m.pts[0]]) < 1.5 : m.pts.length > 1 ? segD2(x, z, m.pts) < 1.5 : Math.hypot(x - m.pts[0][0], z - m.pts[0][1]) < 2.5);
  function buildGameTrees() {
    const cv = document.createElement('canvas'), R = 768; cv.width = cv.height = R; const g2 = cv.getContext('2d'); g2.drawImage(img, 0, 0, R, R);
    const px = g2.getImageData(0, 0, R, R).data, pts = [];
    const lim = Math.min(HALF - 4, 260), st = 2.6;
    for (let z = -lim; z < lim; z += st) for (let x = -lim; x < lim; x += st) {
      const jx = x + (Math.random() - .5)*st, jz = z + (Math.random() - .5)*st;
      const c = Math.floor((jx + HALF)/(2*HALF)*R), r = Math.floor((HALF - jz)/(2*HALF)*R); if (c < 0 || r < 0 || c >= R || r >= R) continue;
      const k = (r*R + c)*4, R0 = px[k]/255, G0 = px[k+1]/255, B0 = px[k+2]/255, L = .299*R0 + .587*G0 + .114*B0;
      if (L < .27 && G0 >= R0*.98 && G0 > B0 && Math.random() < .75 && !treeBlocked(jx, jz)) pts.push([jx, jz, L]);
      if (pts.length > 4500) break; }
    const grp = new THREE.Group();
    const crownG = new THREE.IcosahedronGeometry(1, 0), trunkG = new THREE.CylinderGeometry(.12, .18, 1, 5);
    const crown = new THREE.InstancedMesh(crownG, new THREE.MeshStandardMaterial({roughness:.9, flatShading:true}), pts.length);
    const trunk = new THREE.InstancedMesh(trunkG, new THREE.MeshStandardMaterial({color:0x7a5a3a, roughness:1}), pts.length);
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), sc = new THREE.Vector3(), ps = new THREE.Vector3(), col = new THREE.Color();
    const pal = [0x5f8f3a, 0x4f7d34, 0x6f9a43, 0x467233, 0x7aa24b];
    pts.forEach(([x, z, L], i) => { const y = heightAt(x, z), s = 1.1 + Math.random()*1.3;
      q.setFromEuler(new THREE.Euler(0, Math.random()*6.28, 0));
      m4.compose(ps.set(x, y + s*1.25, z), q, sc.set(s, s*.85, s)); crown.setMatrixAt(i, m4);
      m4.compose(ps.set(x, y + s*.4, z), q, sc.set(1, s*.9, 1)); trunk.setMatrixAt(i, m4);
      crown.setColorAt(i, col.setHex(pal[i % pal.length]).multiplyScalar(.85 + L)); });
    crown.castShadow = true; grp.add(crown, trunk); scene.add(grp); return grp; }
  const setLook = m => { U.uMode.value = m; setPressed('sFoto', m === 0); setPressed('sMaq', m === 1); setPressed('sJoc', m === 2);
    document.body.classList.toggle('game', m === 2);
    if (m === 2) { if (gameTrees) { scene.remove(gameTrees); disposeObj(gameTrees); } gameTrees = buildGameTrees(); } if (gameTrees) gameTrees.visible = m === 2; };
  $('sFoto').onclick = () => setLook(0);
  $('sMaq').onclick = () => setLook(1);
  $('sJoc').onclick = () => setLook(2);
  $('vCont').onchange = e => { U.uCont.value = e.target.checked ? 1 : 0; };
  $('north').onclick = () => { const t = controls.target, o = camera.position.clone().sub(t); const r = Math.hypot(o.x, o.z);
    flyTo({p:new THREE.Vector3(t.x, camera.position.y, t.z + Math.max(r, .01)), t:t.clone()}, 700); };
  const zoom = f => { const t = controls.target, o = camera.position.clone().sub(t); const d = THREE.MathUtils.clamp(o.length()*f, controls.minDistance, controls.maxDistance);
    flyTo({p:t.clone().add(o.setLength(d)), t:t.clone()}, 350); };
  $('zin').onclick = () => zoom(0.6); $('zout').onclick = () => zoom(1.6);

  // ===================== v12 · más rápido, como un esbozo =====================
  // zonas antiguas con colores que no se veían sobre la foto
  { const OLDC = {'#7a9a3a':'#f2b233', '#4f7a3a':'#e0623a', '#a0703a':'#b07cd8'}; let ch = false;
    zones.forEach(z => { if (OLDC[z.color]) { z.color = OLDC[z.color]; ch = true; buildZone(z); } }); if (ch) saveZones(); }

  // ---- vista Satélite / Juego, siempre a mano
  const KEY_LOOK = 'finca3d.v12.look';
  document.body.insertAdjacentHTML('beforeend', `<div id="lookT" class="card" role="group" aria-label="Aspecto"><button class="btn sm" data-lk="0">Satélite</button><button class="btn sm" data-lk="2">Juego</button></div>
    <div id="coachB" class="card"></div><div id="xLayer"></div><div id="delTip" class="card"></div>
    <div id="welcome" hidden><div class="wl card"><div id="wLoad"><div class="spin"></div><b>Dibujando tu finca…</b></div>
      <div id="wCard" hidden><h2>Así se verá tu finca</h2><p>Es un dibujo hecho con el relieve real de tu terreno. Para dibujar, la guía usa la <b>foto satélite</b> como ayuda; lo que se queda es el dibujo. No hace falta que sea exacto.</p>
      <p class="note">Puedes cambiar cuando quieras con el botón <b>Satélite / Juego</b> de arriba.</p>
      <div class="row"><button class="btn ghost" id="wLater">Explorar primero</button><button class="btn pri" id="wGo">Empezar la guía</button></div></div></div></div>`);
  const lookBtns = () => document.querySelectorAll('#lookT [data-lk]').forEach(b => b.setAttribute('aria-pressed', String(+b.dataset.lk === U.uMode.value || (b.dataset.lk === '0' && U.uMode.value === 1))));
  const look = m => { setLook(m); store(KEY_LOOK, m); lookBtns(); };
  document.querySelectorAll('#lookT [data-lk]').forEach(b => b.onclick = () => look(+b.dataset.lk));
  ['sFoto', 'sMaq', 'sJoc'].forEach((id, i) => $(id).addEventListener('click', () => { store(KEY_LOOK, i); lookBtns(); }));
  { const st = load(KEY_LOOK, null); look(st != null ? st : (G.off || G.fin) ? 2 : 0); }

  // ---- bienvenida tras confirmar la finca: enseña el modo juego y deja la guía en satélite
  function welcome() {
    $('welcome').hidden = false; $('wLoad').hidden = false; $('wCard').hidden = true; document.body.classList.add('welc');
    setTimeout(() => { look(2); flyTo(dronePose(), 1600); setTimeout(() => { $('wLoad').hidden = true; $('wCard').hidden = false; }, 900); }, 700);
  }
  const closeWelcome = () => { $('welcome').hidden = true; document.body.classList.remove('welc'); };
  $('wGo').onclick = () => { closeWelcome(); look(0); G.off = false; G.min = false; saveG(); renderGuide(); };
  $('wLater').onclick = () => { closeWelcome(); showHint('Cuando quieras, abre la guía «Construye tu primera finca». Arrastra para mover la vista.', 8000); };
  // al terminar la guía (o al omitirla), pasa sola al modo juego
  let wasFin = G.fin;
  let wasOff = G.off;
  const checkFin = () => { if (G.off && !wasOff) { look(2); showToast('Ahora ves tu finca en modo juego. Puedes seguir editando cuando quieras.'); } wasOff = G.off; };

  // ---- «Enséñame»: resalta el botón que hay que tocar, paso a paso
  let coach = null; const bub = $('coachB');
  function startCoach(s) { coach = s; closePops(); if (matchMedia('(max-width:760px)').matches) { G.min = true; renderGuide(); } if (dMode && dMode !== s.m) setDock(dMode); renderCoach(); }
  function renderCoach() {
    document.querySelectorAll('.coach').forEach(e => e.classList.remove('coach'));
    if (!coach || sess) { bub.classList.remove('on'); return; }
    let el, txt;
    if (dMode !== coach.m) { el = document.querySelector(`.db[data-m="${coach.m}"]`); txt = `Toca «${coach.m === 't' ? 'Terreno' : 'Zonas'}»`; }
    else { el = $('tl').querySelector(`.tile[data-st="${coach.st}"]`); txt = el ? `Ahora «${el.querySelector('span').textContent}»` : ''; }
    if (!el) { bub.classList.remove('on'); return; }
    el.classList.add('coach'); bub.textContent = txt; const r = el.getBoundingClientRect();
    bub.style.left = Math.max(70, Math.min(innerWidth - 70, r.left + r.width/2)) + 'px'; bub.style.top = (r.top - 12) + 'px'; bub.classList.add('on');
  }
  addEventListener('resize', () => renderCoach());
  V12 = true;
  addEventListener('keydown', e => { if (e.key === 'Escape' && coach && !sess) { coach = null; renderCoach(); } });

  // ---- herramienta abierta: cada camino / zona / punto con su × para quitarlo
  const xL = $('xLayer'); let xSig = null, xList = [];
  const midOf = P => P.length > 1 ? (P.length % 2 ? P[(P.length - 1)/2] : [(P[P.length/2 - 1][0] + P[P.length/2][0])/2, (P[P.length/2 - 1][1] + P[P.length/2][1])/2]) : P[0];
  const xItems = () => {
    if (!sess) return [];
    if (mode === 'pdraw') return paths.map(q => ['p', q, midOf(q.pts)]);
    if (mode === 'cpick' || mode === 'pickface') return zones.filter(z => z.kind !== 'agua').map(z => ['z', z, z._c || interiorPt(z.ring)]);
    if (mode === 'mark' || mode === 'mline') return marks.filter(m => m.cat === kCat).map(m => ['m', m, midOf(m.pts)]);
    if (mode === 'apick') return [...marks.filter(m => m.cat === 'agua').map(m => ['m', m, midOf(m.pts)]), ...zones.filter(z => z.kind === 'agua').map(z => ['z', z, z._c || interiorPt(z.ring)])];
    return []; };
  const v3x = new THREE.Vector3();
  (function xLoop() {
    const L = xItems(), sig = L.map(a => a[0] + a[1].id + a[1].name).join('|');
    if (sig !== xSig) { xSig = sig; xList = L;
      xL.innerHTML = L.map((a, i) => `<button class="xb" data-i="${i}" aria-label="Quitar ${esc(a[1].name)}">${esc(a[1].name)}<i>×</i></button>`).join('');
      xL.querySelectorAll('.xb').forEach(b => b.onclick = () => { const a = xList[+b.dataset.i]; if (a) { delItem(a[0], a[1]); xSig = null; } }); }
    xL.querySelectorAll('.xb').forEach((b, i) => { const c = xList[i][2]; v3x.set(c[0], heightAt(c[0], c[1]) + 1.5, c[1]); const d = camera.position.distanceTo(v3x); v3x.project(camera);
      if (v3x.z > 1 || d > 400) { b.style.display = 'none'; return; } b.style.display = ''; b.style.left = ((v3x.x + 1)/2*innerWidth) + 'px'; b.style.top = ((1 - v3x.y)/2*innerHeight) + 'px'; });
    requestAnimationFrame(xLoop); })();

  // ---- Borrar: resalta en rojo lo que vas a borrar (en móvil: primer toque resalta, segundo borra)
  const tip = $('delTip'); let hovT = 0, armed = null;
  function delHover(hit, e) {
    if (!hit) { clearHi(); tip.classList.remove('on'); armed = null; return; }
    const [k, it] = hit;
    if (k === 'z') highlight(it.ring, true, 0xff3b30);
    else if (k === 'p' || k === 'w' || (k === 'm' && it.pts.length > 1)) highlight(it.pts, false, 0xff3b30);
    else if (k === 'm') { const [x, z] = it.pts[0]; highlight([...Array(16)].map((_, i) => [x + 1.8*Math.cos(i/16*6.283), z + 1.8*Math.sin(i/16*6.283)]), true, 0xff3b30); }
    else if (k === 'b') highlight([[it.x - it.L/2, it.z - it.W/2], [it.x + it.L/2, it.z - it.W/2], [it.x + it.L/2, it.z + it.W/2], [it.x - it.L/2, it.z + it.W/2]], true, 0xff3b30);
    tip.textContent = (e && e.pointerType === 'touch' ? 'Toca otra vez para borrar ' : 'Borrar ') + '«' + (it.name || (k === 'w' ? 'Muro ' + (walls.indexOf(it) + 1) : '')) + '»';
    if (e) { tip.style.left = Math.min(innerWidth - 220, e.clientX + 16) + 'px'; tip.style.top = (e.clientY + 18) + 'px'; } tip.classList.add('on'); }
  canvas.addEventListener('pointermove', e => { if (!delMode || sess || e.pointerType === 'touch' || e.buttons) return; const t = performance.now(); if (t - hovT < 70) return; hovT = t;
    delHover(hitForDelete(e, groundHit(e)), e); });


  // ===================== v13 · arreglos del creador =====================
  // edificios: rectángulo (luego se pondrá una figura 3D prediseñada)
  function isBuild(t) { return ['Casa', 'Caseta de herramientas', 'Almacén', 'Garaje', 'Gallinero', 'Corral', 'Leñera'].includes(t); }
  function rectCorners(A, B) { const u = [Math.cos(AXIS), Math.sin(AXIS)], v = [-u[1], u[0]], dx = B[0] - A[0], dz = B[1] - A[1], du = dx*u[0] + dz*u[1], dv = dx*v[0] + dz*v[1];
    const P = (a, b) => [A[0] + u[0]*a + v[0]*b, A[1] + u[1]*a + v[1]*b]; return [P(0, 0), P(du, 0), P(du, dv), P(0, dv)]; }
  var _mt = null;
  function mats() { return _mt || (_mt = {wall:new THREE.MeshStandardMaterial({color:0xf3e6d0, roughness:.9, flatShading:true}), roof:new THREE.MeshStandardMaterial({color:0xc4673e, roughness:.8, flatShading:true}),
    river:new THREE.MeshStandardMaterial({color:0x4aa3d8, roughness:.25, metalness:.05, transparent:true, opacity:.88, side:THREE.DoubleSide, polygonOffset:true, polygonOffsetFactor:-3}),
    pool:new THREE.MeshBasicMaterial({color:0x48d0e2, transparent:true, opacity:.9, side:THREE.DoubleSide, polygonOffset:true, polygonOffsetFactor:-3}),
    balsa:new THREE.MeshBasicMaterial({color:0x3d86c6, transparent:true, opacity:.85, side:THREE.DoubleSide, polygonOffset:true, polygonOffsetFactor:-3}),
    post:new THREE.MeshStandardMaterial({color:0x8a5e3a, roughness:.85}), stone:wallMat}); }
  const BSIZE = {'Casa':[9, 7], 'Caseta de herramientas':[3, 2.5], 'Almacén':[6, 4], 'Garaje':[6, 4], 'Corral':[7, 5], 'Gallinero':[3, 2], 'Leñera':[3, 1.8]};
  function rectAt(c, [a, b]) { const u = [Math.cos(AXIS), Math.sin(AXIS)], v = [-u[1], u[0]], P = (s, t) => [c[0] + u[0]*s*a/2 + v[0]*t*b/2, c[1] + u[1]*s*a/2 + v[1]*t*b/2]; return [P(-1, -1), P(1, -1), P(1, 1), P(-1, 1)]; }
  const STY = {'Casa':{w:0xf3e6d0, r:0xc4673e, h:3, roof:'gable'}, 'Caseta de herramientas':{w:0x9a6a3e, r:0x5b4636, h:2.1, roof:'shed'}, 'Almacén':{w:0xb9b4aa, r:0x7d8a94, h:3.2, roof:'shed'},
    'Garaje':{w:0xd9d2c4, r:0x6d6d6d, h:2.6, roof:'flat', door:true}, 'Gallinero':{w:0xc9a46a, r:0xb5452f, h:1.6, roof:'gable'}, 'Leñera':{w:0x7a5a3a, r:0x6b4a2e, h:2, roof:'open'}, 'Corral':{w:0x8a5e3a, r:0x8a5e3a, h:1, roof:'fence'}};
  const mat3 = c => new THREE.MeshStandardMaterial({color:c, roughness:.85, flatShading:true});
  function buildHouse(m) {
    const P = m.pts, a = Math.hypot(P[1][0] - P[0][0], P[1][1] - P[0][1]), b = Math.hypot(P[3][0] - P[0][0], P[3][1] - P[0][1]), c = centroid(P), st = STY[m.type] || STY['Caseta de herramientas'];
    const y = Math.min(...P.map(q => heightAt(q[0], q[1]))), hh = st.h, ang = Math.atan2(P[1][1] - P[0][1], P[1][0] - P[0][0]);
    const g = new THREE.Group(); g.position.set(c[0], y, c[1]); g.rotation.y = -ang;
    const A = Math.max(a, .5), B = Math.max(b, .5);
    if (st.roof === 'fence') { const posts = []; for (let s = 0; s <= 1.0001; s += 1/Math.max(2, Math.round(A/1.5))) posts.push([(s - .5)*A, -B/2], [(s - .5)*A, B/2]); for (let s = 0; s <= 1.0001; s += 1/Math.max(2, Math.round(B/1.5))) posts.push([-A/2, (s - .5)*B], [A/2, (s - .5)*B]);
      posts.forEach(([x, z]) => { const pm = new THREE.Mesh(new THREE.BoxGeometry(.12, 1.1, .12), mat3(st.w)); pm.position.set(x, .5, z); pm.castShadow = true; g.add(pm); });
      [.45, .85].forEach(yy => { [[A, .06, 0, -B/2], [A, .06, 0, B/2]].forEach(([l, t, x, z]) => { const r = new THREE.Mesh(new THREE.BoxGeometry(l, .08, t), mat3(st.w)); r.position.set(x, yy, z); g.add(r); });
        [[-A/2], [A/2]].forEach(([x]) => { const r = new THREE.Mesh(new THREE.BoxGeometry(.06, .08, B), mat3(st.w)); r.position.set(x, yy, 0); g.add(r); }); });
      const fl = new THREE.Mesh(new THREE.PlaneGeometry(A, B), mat3(0xb89a6a)); fl.rotation.x = -Math.PI/2; fl.position.y = .05; g.add(fl); return g; }
    if (st.roof === 'open') { [[-A/2 + .1, -B/2 + .1], [A/2 - .1, -B/2 + .1], [-A/2 + .1, B/2 - .1], [A/2 - .1, B/2 - .1]].forEach(([x, z]) => { const pm = new THREE.Mesh(new THREE.BoxGeometry(.15, hh, .15), mat3(st.w)); pm.position.set(x, hh/2, z); g.add(pm); });
      const logs = new THREE.Mesh(new THREE.BoxGeometry(A*.85, hh*.55, B*.7), mat3(0x9b7048)); logs.position.y = hh*.28; logs.castShadow = true; g.add(logs);
      const rf = new THREE.Mesh(new THREE.BoxGeometry(A + .3, .12, B + .3), mat3(st.r)); rf.position.y = hh; rf.rotation.x = .12; rf.castShadow = true; g.add(rf); return g; }
    const body = new THREE.Mesh(new THREE.BoxGeometry(A, hh + 1, B), mat3(st.w)); body.position.y = (hh + 1)/2 - 1; body.castShadow = body.receiveShadow = true; g.add(body);
    if (st.door) { const d = new THREE.Mesh(new THREE.BoxGeometry(A*.6, hh*.75, .05), mat3(0x6b6b6b)); d.position.set(0, hh*.37, B/2 + .03); g.add(d); }
    if (m.type === 'Casa') { [[-A/4], [A/4]].forEach(([x]) => { const wnd = new THREE.Mesh(new THREE.BoxGeometry(.9, .9, .05), mat3(0x6aa7c9)); wnd.position.set(x, hh*.6, B/2 + .03); g.add(wnd); }); const dr = new THREE.Mesh(new THREE.BoxGeometry(.9, 1.9, .05), mat3(0x7a4a2a)); dr.position.set(0, .95, B/2 + .03); g.add(dr); }
    if (st.roof === 'flat') { const rf = new THREE.Mesh(new THREE.BoxGeometry(A + .2, .2, B + .2), mat3(st.r)); rf.position.y = hh + .1; g.add(rf); return g; }
    if (st.roof === 'shed') { const rf = new THREE.Mesh(new THREE.BoxGeometry(A + .4, .15, B + .5), mat3(st.r)); rf.position.y = hh + .25; rf.rotation.x = .18; rf.castShadow = true; g.add(rf); return g; }
    const long = A >= B, L = long ? A : B, W = long ? B : A, rh = Math.min(2, W*.45);
    const sh = new THREE.Shape([new THREE.Vector2(-W/2 - .3, 0), new THREE.Vector2(W/2 + .3, 0), new THREE.Vector2(0, rh)]);
    const roof = new THREE.Mesh(new THREE.ExtrudeGeometry(sh, {depth:L + .4, bevelEnabled:false}), mat3(st.r)); roof.castShadow = true;
    if (long) { roof.rotation.y = Math.PI/2; roof.position.set(-(L + .4)/2, hh, 0); } else roof.position.set(0, hh, -(L + .4)/2);
    g.add(roof); return g; }
  // ---- tocar un edificio, árbol o lugar: moverlo, girarlo o cambiar su tamaño (como en un juego)
  function editMark(m) {
    const backup = JSON.stringify(m.pts), isR = m.shape === 'rect', isL = m.pts.length > 1 && !isR;
    $('mkTitle').textContent = m.name; $('mkRot').style.display = isR ? '' : 'none'; $('mkWr').hidden = m.type !== 'Río';
    if (m.type === 'Río') { $('mkW').value = m.w || 3.2; $('mkWv').textContent = m.w || 3.2; $('mkW').oninput = () => { m.w = +$('mkW').value; $('mkWv').textContent = m.w; buildMark(m); }; }
    $('mkSub').textContent = isR ? 'Arrastra ✥ para moverlo y la esquina para cambiar su tamaño.' : isL ? 'Arrastra los puntos para cambiar el recorrido, o ✥ para moverlo entero.' : 'Arrastra ✥ para moverlo.';
    const cen = () => isR ? centroid(m.pts) : isL ? m.pts[Math.floor(m.pts.length/2)] : m.pts[0];
    const s = {hint:isR ? 'Arrastra ✥ para mover · Esquina para el tamaño' : 'Arrastra ✥ para mover', ring:() => m.pts, minPts:1,
      snap:() => JSON.stringify(m.pts), restore:x => { m.pts = JSON.parse(x); }, changed:() => buildMark(m),
      handles:() => { addHandle('mv', cen, (x, z) => { const c = cen(), dx = x - c[0], dz = z - c[1]; m.pts = m.pts.map(q => [q[0] + dx, q[1] + dz]); });
        if (isL) m.pts.forEach((_, i) => { if (i !== Math.floor(m.pts.length/2)) addHandle('v', () => m.pts[i], (x, z) => { m.pts[i] = [x, z]; }); });
        if (isR) addHandle('v', () => m.pts[2], (x, z) => { const c = centroid(m.pts), ang = Math.atan2(m.pts[1][1] - m.pts[0][1], m.pts[1][0] - m.pts[0][0]), u = [Math.cos(ang), Math.sin(ang)], v = [-u[1], u[0]];
          const dx = x - c[0], dz = z - c[1], ha = Math.max(.6, Math.abs(dx*u[0] + dz*u[1])), hb = Math.max(.6, Math.abs(dx*v[0] + dz*v[1]));
          const P = (p, q) => [c[0] + u[0]*p*ha + v[0]*q*hb, c[1] + u[1]*p*ha + v[1]*q*hb]; m.pts = [P(-1, -1), P(1, -1), P(1, 1), P(-1, 1)]; }); },
      cancel:() => { m.pts = JSON.parse(backup); buildMark(m); endSession(); },
      light:true, save:() => { saveMarks(); buildMark(m); renderLegend(); endSession(); } };
    startSession('kedit', 'mkpanel', null, s);
  }
  function rotMark(m, d) { const c = centroid(m.pts), co = Math.cos(d), si = Math.sin(d); m.pts = m.pts.map(([x, z]) => [c[0] + (x - c[0])*co - (z - c[1])*si, c[1] + (x - c[0])*si + (z - c[1])*co]); buildMark(m); clearHandles(); sess.handles(); commit(); }
  function ribbon(pts, w, mat) {
    const P = drape(pts, .8, false); if (P.length < 2) return new THREE.Group(); const pos = [], idx = [];
    P.forEach((q, i) => { const a = P[Math.max(0, i - 1)], b = P[Math.min(P.length - 1, i + 1)], dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz) || 1, nx = -dz/l*w/2, nz = dx/l*w/2;
      [[q[0] + nx, q[1] + nz], [q[0] - nx, q[1] - nz]].forEach(([x, z]) => pos.push(x, heightAt(x, z) + .12, z));
      if (i) { const k = (i - 1)*2; idx.push(k, k + 2, k + 1, k + 1, k + 2, k + 3); } });
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
    const m = new THREE.Mesh(g, mat || mats().river); m.receiveShadow = true; m.renderOrder = 3; return m; }
  // marcas ya existentes que ahora se dibujan distinto
  marks.forEach(m => { if (m.shape === 'rect' || m.type === 'Río' || m.cat === 'arbol') buildMark(m); });

  // ---- extras que dependen de todo lo demás: muros sueltos, vallas de los cultivos, agua de balsas y piscinas
  const xGroup = new THREE.Group(); scene.add(xGroup);
  function zFence(ring) { const g = new THREE.Group(), R = [...ring, ring[0]], per = drape(R, .5, false);
    for (const [y0, y1] of [[.22, .29], [.48, .55]]) { const wp = [], wi = [];
      per.forEach(([x, z], i) => { const y = heightAt(x, z); wp.push(x, y + y0, z, x, y + y1, z); if (i) { const a = (i - 1)*2; wi.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); } });
      const wg = new THREE.BufferGeometry(); wg.setAttribute('position', new THREE.Float32BufferAttribute(wp, 3)); wg.setIndex(wi); wg.computeVertexNormals();
      g.add(new THREE.Mesh(wg, woodMat)); }
    const posts = per.filter((_, i) => i % 4 === 0), im = new THREE.InstancedMesh(new THREE.BoxGeometry(.09, .7, .09), mats().post, posts.length), m4 = new THREE.Matrix4();
    posts.forEach(([x, z], i) => { m4.makeTranslation(x, heightAt(x, z) + .3, z); im.setMatrixAt(i, m4); }); im.castShadow = true; g.add(im); return g; }
  function openWall(w) {   // desnivel suave que se difumina en los extremos (no es un muro)
    const P = drape(w.pts, .8, false); if (P.length < 2) return new THREE.Group(); let L = 0; const acc = P.map((q, i) => i ? (L += Math.hypot(q[0] - P[i-1][0], q[1] - P[i-1][1])) : 0);
    const pos = [], col = [], idx = [], c1 = new THREE.Color(0x6b5534), c2 = new THREE.Color(0x5a7d36);
    P.forEach((q, i) => { const a = P[Math.max(0, i - 1)], b = P[Math.min(P.length - 1, i + 1)], dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz) || 1, t = Math.min(acc[i], L - acc[i])/Math.max(1, Math.min(8, L/3)), w2 = 2.2*Math.min(1, t);
      [[q[0] - dz/l*w2, q[1] + dx/l*w2, c2], [q[0], q[1], c1], [q[0] + dz/l*w2, q[1] - dx/l*w2, c2]].forEach(([x, z, c]) => { pos.push(x, heightAt(x, z) + .1, z); col.push(c.r, c.g, c.b); });
      if (i) { const k = (i - 1)*3; idx.push(k, k + 3, k + 1, k + 1, k + 3, k + 4, k + 1, k + 4, k + 2, k + 2, k + 4, k + 5); } });
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx); g.computeVertexNormals();
    const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({vertexColors:true, transparent:true, opacity:.9, side:THREE.DoubleSide, depthWrite:false})); m.renderOrder = 4; return m; }
  // los objetos se recolocan sobre el terreno si un bancal o el pincel lo cambian (antes quedaban enterrados)
  var reseatMarks = () => marks.forEach(m => { const c = m.shape === 'rect' ? centroid(m.pts) : m.pts[0], y = heightAt(c[0], c[1]); if (m._y == null || Math.abs(m._y - y) > .05) { buildMark(m); m._y = y; } });
  function v13Refresh() {
    reseatMarks();
    xGroup.children.slice().forEach(o => { xGroup.remove(o); disposeObj(o); });
    walls.filter(w => w.open).forEach(w => xGroup.add(openWall(w)));
    if (!HID.z) zones.forEach(z => { if (z.ring.length < 3) return;
      if (z.kind === 'cultivo' && z.cub) xGroup.add(greenhouse(z.ring)); else if (z.kind === 'cultivo' && !z.allFinca) xGroup.add(zFence(z.ring));
      if (z.kind === 'agua') { const f = faceFill(z.ring, 0xffffff, heightAt); f.material.dispose(); f.material = z.sub === 'piscina' ? mats().pool : mats().balsa; f.position.y = .1; xGroup.add(f); } });
  }

  // ---- invernadero: la zona cubierta queda tapada en el dibujo
  function greenhouse(ring) { const g = new THREE.Group(), H = 2.3, R = drape([...ring, ring[0]], 1, false), pos = [], idx = [];
    R.forEach(([x, z], i) => { const y = heightAt(x, z); pos.push(x, y - .1, z, x, y + H, z); if (i) { const k = (i - 1)*2; idx.push(k, k + 2, k + 1, k + 1, k + 2, k + 3); } });
    const wg = new THREE.BufferGeometry(); wg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); wg.setIndex(idx); wg.computeVertexNormals();
    const mt = new THREE.MeshStandardMaterial({color:0xf4f8f6, transparent:true, opacity:.6, roughness:.3, side:THREE.DoubleSide, depthWrite:false});
    const walls = new THREE.Mesh(wg, mt); walls.renderOrder = 6; g.add(walls);
    const tri = THREE.ShapeUtils.triangulateShape(ring.map(([x, z]) => new THREE.Vector2(x, z)), []), rp = [];
    ring.forEach(([x, z]) => rp.push(x, heightAt(x, z) + H + .5, z));
    const c = centroid(ring); rp.push(c[0], heightAt(c[0], c[1]) + H + 1.1, c[1]);   // techo un poco abombado
    const ri = []; for (let k = 0; k < ring.length; k++) ri.push(k, (k + 1) % ring.length, ring.length);
    const rg = new THREE.BufferGeometry(); rg.setAttribute('position', new THREE.Float32BufferAttribute(rp, 3)); rg.setIndex(ri); rg.computeVertexNormals();
    const roof = new THREE.Mesh(rg, new THREE.MeshStandardMaterial({color:0xffffff, transparent:true, opacity:.78, roughness:.25, side:THREE.DoubleSide, depthWrite:false})); roof.renderOrder = 7; g.add(roof);
    const top = R.map(([x, z]) => new THREE.Vector3(x, heightAt(x, z) + H, z)); g.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(top), new THREE.LineBasicMaterial({color:0x8e9b96})));
    ring.forEach(([x, z]) => { const y = heightAt(x, z); g.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(x, y, z), new THREE.Vector3(x, y + H, z), new THREE.Vector3(x, y + H + .5, z), new THREE.Vector3(c[0], heightAt(c[0], c[1]) + H + 1.1, c[1])]), new THREE.LineBasicMaterial({color:0x8e9b96}))); });
    void tri; return g; }
  // ---- dibujar zonas como en el Paint: eliges la herramienta y vas haciendo, sin «Hecho»
  var KEEPTRAY = false;
  var QD = {make:null, color:() => '#f2b233', pts:[], line:null, cur:null}, cMode = 'draw';
  function qdPrev() { if (QD.line) { scene.remove(QD.line); disposeObj(QD.line); QD.line = null; } const P = QD.cur && QD.pts.length ? [...QD.pts, QD.cur] : QD.pts; if (P.length < 2) return;
    QD.line = new THREE.Line(new THREE.BufferGeometry().setFromPoints(drape(P, .5, P.length > 2).map(([x, q]) => new THREE.Vector3(x, heightAt(x, q) + .35, q))), new THREE.LineBasicMaterial({color:QD.color(), depthTest:false})); QD.line.renderOrder = 12; scene.add(QD.line); }
  function qdHandles() { clearHandles(); QD.pts.forEach((_, i) => addHandle(i ? 'v' : 'first', () => QD.pts[i], (x, z) => { QD.pts[i] = [x, z]; qdPrev(); }, {click:i ? null : qdClose})); if (!QD.pts.length) moveHandles(); tools.setPhase(QD.pts.length ? 'drawing' : 'editing'); }
  function qdReset() { QD.pts = []; QD.cur = null; qdPrev(); clearHandles(); moveHandles(); tools.setPhase('editing'); }
  function qdClose() { if (!QD.make) return; if (QD.pts.length < 3) { showHint('Hacen falta al menos 3 puntos para cerrar la zona.', 3000); return; } const z = QD.make(QD.pts.map(q => [...q])); QD.pts = []; finishZone(z); qdReset(); }
  function qdCancel() { if (QD.pts.length) { qdReset(); showHint('Zona descartada.', 2000); return; } closeLight(); }
  function qdActive() { return sess && QD.make && ((mode === 'cpick' && cMode === 'draw') || mode === 'apick'); }
  function setCMode(m) { cMode = m; setPressed('cDraw', m === 'draw'); setPressed('cBancal', m === 'bancal'); qdReset();
    if (m === 'bancal') { mode = 'pickface'; showFaceOutlines(true); } else { if (mode === 'pickface') mode = 'cpick'; showFaceOutlines(false); showHint('Clic para poner puntos · Clic en el primer punto o doble clic para cerrar', 6000); } }
  function aZone(sub) { ['aPis', 'aBal'].forEach(i => setPressed(i, (i === 'aPis') === (sub === 'piscina'))); qdReset();
    QD.color = () => sub === 'piscina' ? '#3cc8dc' : '#3d86c6'; QD.make = r => ({id:'z' + Date.now().toString(36), kind:'agua', sub:sub === 'piscina' ? 'piscina' : undefined, color:QD.color(), name:zName(sub === 'piscina' ? 'Piscina' : 'Balsa'), ring:r});
    $('aNote').textContent = `Dibuja la ${sub}: clic para poner puntos y clic en el primero (o doble clic) para cerrarla. Puedes hacer varias.`; }
  function closeLight() { if (!sess) return; if (mode === 'pdraw') { pFinish(); if (sess.ext) pFinish(); } qdReset(); showFaceOutlines(false); if (mode === 'pickface') mode = 'cpick';
    if (mode === 'mline' && kLine && kLine.length > 1) addMark(kLine, kType === 'Río' ? {w:+$('kW').value} : null);
    if (mode === 'kedit') return sess.save(); previewLine(null); endSession(); }
  // cerrar con la × de cada panel
  ['cpanel', 'apanel', 'kpanel', 'mkpanel'].forEach(id => { const x = document.createElement('button'); x.className = 'pX'; x.setAttribute('aria-label', 'Cerrar'); x.textContent = '×'; x.onclick = () => tools.exit('x'); $(id).prepend(x); });
  // l'única porta de sortida de qualsevol eina (×, canvi d'eina, Guardar…): src/core/tools.ts
  tools.setCloser(() => { if (!sess) return; if (sess.light) closeLight(); else if (sess.cancel) sess.cancel(); });
  document.head.insertAdjacentHTML('beforeend', '<style>.pX{position:absolute;top:8px;right:10px;width:32px;height:32px;border-radius:50%;border:0;background:rgba(0,0,0,.06);font-size:20px;line-height:1;cursor:pointer;color:inherit}.pX:hover{background:rgba(0,0,0,.12)}#cpanel h2,#apanel h2,#kpanel h2,#mkpanel h2{padding-right:34px}#cpanel,#apanel,#kpanel,#mkpanel{position:relative}</style>');
  canvas.addEventListener('pointerup', e => {
    if (e._v11 || !sess || !sess.light || hDrag) return;
    if (!down || Math.hypot(e.clientX - down.x, e.clientY - down.y) > 5 || e.button !== 0 || anim) return;
    const g = groundHit(e), out = !g || !inPoly(g.x, g.z, fincaRing);
    if (qdActive()) { e._v11 = true;
      if (out && !QD.pts.length) { closeLight(); return; }
      if (!g) return; if (QD.pts.length >= 3) { const [sx, sy] = screenOf(QD.pts[0][0], heightAt(...QD.pts[0]), QD.pts[0][1]); if (Math.hypot(sx - e.clientX, sy - e.clientY) < 16) { qdClose(); return; } }
      const sn = wSnap(g.x, g.z); QD.pts.push([sn[0], sn[1]]); qdHandles(); qdPrev(); return; }
    // clic fuera de la finca (sin nada a medias) = cerrar la herramienta
    if (out && !(mode === 'mline' && kLine && kLine.length)) { e._v11 = true; closeLight(); }
  }, true);
  canvas.addEventListener('dblclick', () => { if (qdActive() && QD.pts.length) { if (QD.pts.length > 3) { QD.pts.pop(); } qdClose(); } });
  canvas.addEventListener('pointermove', e => { if (!qdActive() || !QD.pts.length || e.buttons) return; const g = groundHit(e); if (g) { QD.cur = [g.x, g.z]; qdPrev(); } });
  addEventListener('keydown', e => { if (!qdActive() || /INPUT|TEXTAREA/.test(document.activeElement.tagName)) return;
    if (e.key === 'Enter') qdClose(); else if ((e.key === 'Backspace' || e.key === 'Delete') && QD.pts.length) { e.stopImmediatePropagation(); e.preventDefault(); QD.pts.pop(); qdHandles(); qdPrev(); } }, true);
  // vista previa del río con su ancho real mientras se dibuja
  $('kW').oninput = () => { $('kWv').textContent = $('kW').value; if (kLine) previewLine(kLine); };

  // ---- v13.4: Guardar / Editar. «Guardar» = la finca en modo juego (sin satélite ni herramientas de edición)
  // (abans aquests botons tenien l'id «mSave», el mateix que el «Guardar» del panell Modelar: es trepitjaven)
  const KEY_PLAY = 'finca3d.v13.modo';
  document.body.insertAdjacentHTML('beforeend', '<div id="modeT" role="group" aria-label="Modo"><button class="btn" id="modeEdit">Editar</button><button class="btn" id="modeSave">Guardar</button></div>');
  function setPlay(on) { if (on && sess) { if (sess.light) closeLight(); else if (sess.save) sess.save(); else if (sess.cancel) sess.cancel(); }
    if (on && dMode) setDock(dMode); closePops(); hideInfo();
    document.body.classList.toggle('playmode', on); store(KEY_PLAY, on ? 'play' : 'edit'); setPressed('modeEdit', !on); setPressed('modeSave', on);
    if (on) { look(2); if (!G.off) { G.off = true; saveG(); renderGuide(); } } }
  $('modeEdit').onclick = () => { if (!document.body.classList.contains('playmode')) return; setPlay(false); showHint('Modo edición: usa Terreno y Zonas para cambiar la finca. «Guardar» para volver.', 5000); };
  $('modeSave').onclick = () => { if (document.body.classList.contains('playmode')) return; setPlay(true); showToast('Finca guardada.'); };
  setPlay(load(KEY_PLAY, '') === 'play' && G.fin);
  // en modo juego los clics no editan nada (aquí empezará la gestión del huerto)
  addEventListener('pointerup', e => { if (document.body.classList.contains('playmode') && e.target === canvas) e._v11 = true; }, true);
  document.head.insertAdjacentHTML('beforeend', `<style>
#modeT{position:fixed;left:50%;top:14px;transform:translateX(-50%);display:flex;gap:0;padding:4px;border-radius:14px;background:#fff;box-shadow:0 4px 18px rgba(0,0,0,.18);z-index:6}
#modeT .btn{min-height:38px;padding:0 18px;border-radius:10px;background:#fff;color:#1d1d1b;border:0;font-weight:700}#modeT .btn[aria-pressed=true]{background:#1d1d1b!important;color:#fff!important}#modeT .btn[aria-pressed=false]{background:#fff!important;color:#1d1d1b!important}
body.playmode #lookT,body.playmode #dock .db[data-m],body.playmode #tray,body.playmode #guide .ghd,body.playmode #xLayer{display:none!important}
body.editing #modeT,body.welc #modeT{display:none}
#guide .gX,.pX{position:absolute;top:10px;right:10px;width:32px;height:32px;border-radius:50%;border:1px solid rgba(0,0,0,.08);background:#fff;color:#1d1d1b;font-size:20px;line-height:1;cursor:pointer;box-shadow:0 2px 8px rgba(0,0,0,.12);display:grid;place-items:center;padding:0}
#guide .gX:hover,.pX:hover{background:#f2f2f2}#guide{position:fixed}#guide .ghd{padding-right:52px}#guide .gmin{background:#fff;box-shadow:0 2px 8px rgba(0,0,0,.12);border-radius:50%}
#wTip{position:fixed;z-index:9;pointer-events:none;background:#1d1d1b;color:#fff;font-size:12.5px;font-weight:600;padding:6px 10px;border-radius:9px;transform:translate(14px,14px);white-space:nowrap}#wTip[hidden]{display:none}
</style>`);
  // ---- etiquetas: siempre solo lo importante (huertos, edificios, árboles); el resto al pasar el ratón
  let hoverKey = null;
  var lblOk = id => { if (id === hoverKey) return true; const c = id[0], rest = id.slice(1);
    if (c === 'z') { const z = zones.find(o => o.id === rest); return !!z && z.kind === 'cultivo'; }
    if (c === 'A') return true;
    if (c === 'L' || c === 'W') { const m = marks.find(o => o.id === rest); return !!m && m.shape === 'rect'; }
    return false; };
  // ---- bordes de bancal: se ven clicables al pasar por encima
  document.body.insertAdjacentHTML('beforeend', '<div id="wTip" hidden></div>');
  let wHi = null, hvT = 0;
  const wHiClear = () => { if (wHi) { scene.remove(wHi); disposeObj(wHi); wHi = null; } };
  canvas.addEventListener('pointermove', e => { if (e.buttons) return; const t = performance.now(); if (t - hvT < 60) return; hvT = t;
    const tip = $('wTip'); let key = null, wall = null;
    if (!sess && !anim) { setRay(e);
      const mh = ray.intersectObjects(Object.entries(mG).filter(([l]) => !HID[l]).map(a => a[1]), true)[0], mk = mh && marks.find(o => o.id === mh.object.userData.mark);
      if (mk) key = CATL[mk.cat] + mk.id;
      else if (!document.body.classList.contains('playmode')) { const wh = ray.intersectObjects(tLayer.children, true)[0]; if (wh && wh.object.userData.wall) { const tt = terraces.find(x => x.id === wh.object.userData.wall); if (tt) wall = {t:tt, w:wallInfo(tt, wh.point)}; } }
      if (!key) { const g = groundHit(e); if (g) { const z = zones.filter(o => o.ring.length > 2 && inPoly(g.x, g.z, o.ring)).sort((a, b) => areaOf(a.ring) - areaOf(b.ring))[0];
        const pq = paths.find(q => q.pts.some((_, i) => i && (nearestOn(g.x, g.z, [q.pts[i-1], q.pts[i]]) || [0, 0, 99])[2] < 2));
        const f = faces.find(o => inPoly(g.x, g.z, o.ring)); key = pq ? 'p' + pq.id : z ? 'z' + z.id : f ? 't' + f.id : null; } } }
    hoverKey = key;
    wHiClear(); if (wall) { const [a, b] = wall.w.e, P = [a, b].map(([x, z]) => new THREE.Vector3(x, tH(wall.t, x, z) + .15, z));
      wHi = new THREE.Mesh(new THREE.TubeGeometry(new THREE.LineCurve3(P[0], P[1]), 2, .22, 6), new THREE.MeshBasicMaterial({color:0xffb347, depthTest:false})); wHi.renderOrder = 15; scene.add(wHi);
      canvas.style.cursor = 'pointer'; tip.textContent = `Borde de ${wall.t.name} · clic para la altura, piedra o talud`; tip.style.left = e.clientX + 'px'; tip.style.top = e.clientY + 'px'; tip.hidden = false; }
    else { if (!sess && canvas.style.cursor === 'pointer') canvas.style.cursor = ''; tip.hidden = true; } });
  canvas.addEventListener('pointerleave', () => { wHiClear(); $('wTip').hidden = true; hoverKey = null; });

  $('cArb').onclick = () => { KEEPTRAY = true; closeLight(); KEEPTRAY = false; openMark('arbol'); const t = $('tl').querySelector('.tile[data-st="5"]'); if (t) t.classList.add('on'); };
  // ---- deshacer / rehacer de toda la finca (hasta 15 pasos)
  const UKEYS = [KEY_L, KEY_W, KEY_T, KEY_P, KEY_Z, KEY_M, KEY];
  // instantànies del model (src/core/history.ts); desfer també desfà la història de l'element
  const UH = new History(FS.snapshot(), 15); let uT = null, uBusy = false;
  const updU = () => { $('gUndo').disabled = !UH.canUndo; $('gRedo').disabled = !UH.canRedo; };
  FS.onChange(k => { if (uBusy || !UKEYS.includes(k)) return; clearTimeout(uT); uT = setTimeout(() => { if (UH.push(FS.snapshot())) updU(); }, 350); });
  function applySnap(s) { uBusy = true; const oldRing = JSON.stringify(load(KEY_L, null));
    FS.restore(s);
    const L = (k, d) => load(k, d);
    if (JSON.stringify(load(KEY_L, null)) !== oldRing) { const r = L(KEY_L, null) || catRing; fincaRing.length = 0; r.forEach(q => fincaRing.push([...q])); buildFine(); }
    walls = L(KEY_W, []); props = L(KEY_T, []);
    paths.forEach(q => { const o = pObjs.get(q.id); if (o) { pLayer.remove(o); disposeObj(o); } pObjs.delete(q.id); delLabel('p' + q.id); }); paths = L(KEY_P, []);
    zones.forEach(dropZone); zones = L(KEY_Z, []).filter(z => z && Array.isArray(z.ring) && z.ring.length >= 3);
    marks.forEach(dropMark); marks = L(KEY_M, []); marks.forEach(m => { m._y = null; });
    beds.slice().forEach(b => removeBed(b.id)); FS.restore(s); beds = L(KEY, []);
    reAll(); marks.forEach(buildMark); renderLegend(); uBusy = false; }
  const undoG = () => { if (sess) return; clearTimeout(uT); const s = UH.undo(); if (s == null) return; applySnap(s); updU(); showHint('Deshecho.', 1500); };
  const redoG = () => { if (sess) return; const s = UH.redo(); if (s == null) return; applySnap(s); updU(); showHint('Rehecho.', 1500); };
  $('gUndo').onclick = undoG; $('gRedo').onclick = redoG;
  addEventListener('keydown', e => { if (sess || /INPUT|TEXTAREA/.test(document.activeElement.tagName)) return; if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') { e.preventDefault(); e.shiftKey ? redoG() : undoG(); } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'y') { e.preventDefault(); redoG(); } });
  document.head.insertAdjacentHTML('beforeend', '<style>.db.hU{font-size:22px;font-weight:700}.db.hU:disabled{opacity:.4;cursor:default}body.playmode .db.hU{display:none}</style>');
  // ---- clic derecho sin arrastrar = salir de la herramienta (como en los juegos)
  let rDown = null;
  addEventListener('pointerdown', e => { if (e.button === 2 && e.target === canvas) rDown = [e.clientX, e.clientY]; }, true);
  addEventListener('pointerup', e => { if (e.button !== 2 || !rDown) return; const mv = Math.hypot(e.clientX - rDown[0], e.clientY - rDown[1]); rDown = null; if (mv > 5 || !sess) return;
    if (sess.light) { if (mode === 'pdraw') { if (sess.pts.length || sess.ext) { pFinish(); if (sess.ext) pFinish(); return; } } else if (QD.pts.length) { qdReset(); return; } else if (mode === 'mline' && kLine && kLine.length > 1) { const m = addMark(kLine, kType === 'Río' ? {w:+$('kW').value} : null); kLine = []; previewLine(null); return; } closeLight(); }
    else if (sess.cancel) sess.cancel(); }, true);
  canvas.addEventListener('contextmenu', e => e.preventDefault());
  // ---- en las herramientas de Zonas, todo lo que se puede mover lleva su ✥ (menos lo que es «todo un bancal» o «toda la finca»)
  function moveHandles() { if (!sess || !sess.light || !['cpick', 'mark', 'apick', 'mline'].includes(mode) || QD.pts.length || (kLine && kLine.length)) return;
    marks.forEach(m => { if (HID[CATL[m.cat]]) return; const cen = () => m.shape === 'rect' ? centroid(m.pts) : m.pts.length > 1 ? m.pts[Math.floor(m.pts.length/2)] : m.pts[0];
      addHandle('mv', cen, (x, z) => { const c = cen(), dx = x - c[0], dz = z - c[1]; m.pts = m.pts.map(q => [q[0] + dx, q[1] + dz]); buildMark(m); }); });
    if (!HID.z) zones.forEach(z => { if (z.of || z.allFinca || z.ring.length < 3) return; const cen = () => interiorPt(z.ring);
      addHandle('mv', cen, (x, zz) => { const c = cen(), dx = x - c[0], dz = zz - c[1]; z.ring = z.ring.map(q => [q[0] + dx, q[1] + dz]); buildZone(z); }); }); }

  // ---- bancal nuevo sobre cosas ya colocadas: avisar y decidir
  document.body.insertAdjacentHTML('beforeend', `<div id="bwDlg" hidden><div class="wl card"><h2 id="bwT"></h2><p id="bwP"></p>
    <div class="row" style="margin-top:10px"><button class="btn ghost" id="bwKeep">Mantenerlos</button><button class="btn pri" id="bwDel">Eliminarlos</button></div></div></div>`);
  document.head.insertAdjacentHTML('beforeend', '<style>#bwDlg{position:fixed;inset:0;display:grid;place-items:center;background:rgba(0,0,0,.35);z-index:30}#bwDlg[hidden]{display:none}#bwDlg .wl{max-width:380px;padding:20px}</style>');
  var bancalHits = P => { const hit = [];
    marks.forEach(m => { const d = m.shape === 'rect' ? Math.min(...m.pts.map(q => segDist(q[0], q[1], P)), segDist(...centroid(m.pts), P)) : Math.min(...m.pts.map(q => segDist(q[0], q[1], P))); if (d < (m.shape === 'rect' ? 2 : 1.5)) hit.push(['m', m]); });
    zones.forEach(z => { if (z.allFinca || z.of) return; const cut = P.some((q, i) => i && z.ring.some((a, j) => { const b = z.ring[(j + 1) % z.ring.length]; const d = (p1, p2, p3) => (p2[0]-p1[0])*(p3[1]-p1[1]) - (p2[1]-p1[1])*(p3[0]-p1[0]); const A = P[i-1]; return d(A, q, a)*d(A, q, b) < 0 && d(a, b, A)*d(a, b, q) < 0; })); if (cut) hit.push(['z', z]); });
    paths.forEach(q => { if (q.pts.some(r => segDist(r[0], r[1], P) < 1)) hit.push(['p', q]); });
    if (!hit.length) return;
    $('bwT').textContent = `Este bancal afecta a ${hit.length} ${hit.length === 1 ? 'objeto' : 'objetos'}`;
    $('bwP').textContent = hit.map(a => a[1].name).slice(0, 6).join(', ') + (hit.length > 6 ? '…' : '') + '. Si los eliminas, los vuelves a poner donde toque. Si los mantienes, se recolocan sobre el terreno nuevo.';
    $('bwDlg').hidden = false;
    $('bwKeep').onclick = () => { $('bwDlg').hidden = true; };
    $('bwDel').onclick = () => { $('bwDlg').hidden = true;
      hit.forEach(([k, it]) => { if (k === 'm') { marks = marks.filter(o => o !== it); dropMark(it); } else if (k === 'z') { zones = zones.filter(o => o !== it); dropZone(it); } else { const o = pObjs.get(it.id); if (o) { pLayer.remove(o); disposeObj(o); } pObjs.delete(it.id); delLabel('p' + it.id); paths = paths.filter(o => o !== it); } });
      saveMarks(); saveZones(); savePaths(); refreshAll(); showToast(`${hit.length} ${hit.length === 1 ? 'objeto eliminado' : 'objetos eliminados'}.`); }; };

  // ---- «Todo un bancal»: se resaltan todos para elegir
  let fOut = null;
  function showFaceOutlines(on) {
    if (fOut) { scene.remove(fOut); disposeObj(fOut); fOut = null; } if (!on) { clearHi(); return; }
    fOut = new THREE.Group();
    faces.forEach(f => { const L = new THREE.Line(new THREE.BufferGeometry().setFromPoints(drape(f.ring, .5, true).map(([x, z]) => new THREE.Vector3(x, heightAt(x, z) + .45, z))), new THREE.LineDashedMaterial({color:0xffb347, dashSize:1, gapSize:.5, depthTest:false}));
      L.computeLineDistances(); L.renderOrder = 14; fOut.add(L); });
    scene.add(fOut); showHint('Toca el bancal que ocupa la zona', 8000); }
  let pfT = 0, pfLast = null;
  canvas.addEventListener('pointermove', e => { if (mode !== 'pickface' || e.buttons) return; const t = performance.now(); if (t - pfT < 80) return; pfT = t;
    const g = groundHit(e), f = g && faces.find(o => inPoly(g.x, g.z, o.ring)); if (f === pfLast) return; pfLast = f; if (f) highlightFace(f.ring, heightAt); else clearHi(); });

  // ---- vista previa del rectángulo del edificio


  // ---- final de la guía: nombre de la finca
  document.body.insertAdjacentHTML('beforeend', `<div id="nameDlg" hidden><div class="wl card"><h2>¡Tu finca está lista!</h2><p>Ponle un nombre. Podrás retocarla cuando quieras.</p>
    <input id="nmIn" maxlength="40" placeholder="Por ejemplo, El Mas de Berenguer" aria-label="Nombre de la finca">
    <div class="row" style="margin-top:10px"><button class="btn ghost" id="nmBack">Aún no</button><button class="btn pri" id="nmOk">Guardar</button></div></div></div>`);
  function openNameDlg() { $('nameDlg').hidden = false; $('nmIn').value = load('finca3d.v13.nombre', '') || ''; setTimeout(() => $('nmIn').focus(), 50); }
  $('nmBack').onclick = () => { $('nameDlg').hidden = true; };
  const finish = () => { const v = $('nmIn').value.trim(); if (!v) { $('nmIn').focus(); return; } store('finca3d.v13.nombre', v); $('nameDlg').hidden = true;
    G.fin = true; G.off = true; wasOff = true; saveG(); renderGuide(); look(2); celebrate(v); setPlay(true); };
  // ---- animación final: todo brota desde el suelo, salen flores y la cámara da una vuelta a la finca
  function celebrate(name) {
    const done = () => showToast(`«${name}» guardada. Así queda tu finca. Puedes seguir editándola cuando quieras.`);
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) { flyTo(dronePose(), 1); done(); return; }
    const fc = centroid(fincaRing), R0 = Math.max(20, ...fincaRing.map(([x, z]) => Math.hypot(x - fc[0], z - fc[1]))), yC = heightAt(fc[0], fc[1]);
    // qué brota: marcas (casas, árboles, agua…) y extras (vallas, invernaderos, muros sueltos)
    const items = [...mObjs.values(), ...xGroup.children].map(o => { const b = new THREE.Box3().setFromObject(o), c = b.getCenter(new THREE.Vector3());
      return {o, y0:o.position.y, d:Math.hypot(c.x - fc[0], c.z - fc[1]), drop:Math.min(12, (b.max.y - b.min.y) + 1.5)}; });
    // flores dentro de las zonas de cultivo (o por toda la finca si no hay)
    const zs = zones.filter(z => z.kind === 'cultivo' && z.ring.length >= 3), fl = [];
    const sprinkle = (ring, n) => { const bb = bbox(ring); let t = 0; while (fl.length < 900 && n > 0 && t++ < n*20) { const x = bb[0] + Math.random()*(bb[1] - bb[0]), z = bb[2] + Math.random()*(bb[3] - bb[2]); if (inPoly(x, z, ring)) { fl.push([x, z]); n--; } } };
    if (zs.length) zs.forEach(z => sprinkle(z.ring, Math.min(260, Math.ceil(areaOf(z.ring)/5)))); sprinkle(fincaRing, 140);
    const fG = new THREE.IcosahedronGeometry(.32, 0), fM = new THREE.MeshStandardMaterial({roughness:.6, flatShading:true}), flowers = new THREE.InstancedMesh(fG, fM, fl.length), pal = [0xf6d23c, 0xf28cb1, 0xffffff, 0xb07cd8, 0xf2793c, 0xe84a5f], col = new THREE.Color(), m4 = new THREE.Matrix4();
    const fd = fl.map(([x, z], i) => { flowers.setColorAt(i, col.setHex(pal[i % pal.length])); return {x, z, y:heightAt(x, z) + .3, d:Math.hypot(x - fc[0], z - fc[1])}; });
    const setF = (i, s) => { const f = fd[i]; m4.makeScale(s, s, s).setPosition(f.x, f.y, f.z); flowers.setMatrixAt(i, m4); };
    fd.forEach((_, i) => setF(i, .0001)); flowers.instanceMatrix.needsUpdate = true; scene.add(flowers);
    items.forEach(it => { it.o.position.y = it.y0 - it.drop; });
    // título
    const tt = document.createElement('div'); tt.id = 'celeb'; tt.innerHTML = `<small>Tu finca</small><b>${esc(name)}</b>`; document.body.append(tt); requestAnimationFrame(() => tt.classList.add('on'));
    const T = 9000, GROW = 4200, t1 = performance.now(), a0 = Math.atan2(camera.position.z - fc[1], camera.position.x - fc[0]);
    const easeB = k => { const c = 1.6; k = Math.min(1, Math.max(0, k)); return 1 + (c + 1)*(k - 1)**3 + c*(k - 1)**2; };
    let ended = false;
    const end = () => { if (ended) return; ended = true; items.forEach(it => { it.o.position.y = it.y0; }); fd.forEach((_, i) => setF(i, 1)); flowers.instanceMatrix.needsUpdate = true;
      tt.classList.remove('on'); setTimeout(() => tt.remove(), 800); removeEventListener('pointerdown', skip, true); removeEventListener('keydown', skip, true); anim = null; flyTo(dronePose(), 1600, done); };
    const skip = () => end(); addEventListener('pointerdown', skip, true); addEventListener('keydown', skip, true);
    controls.enabled = false;
    anim = now => { const t = now - t1, k = Math.min(1, t/T);
      items.forEach(it => { const kk = easeB((t - 600 - it.d/R0*GROW*.7)/700); it.o.position.y = it.y0 - it.drop*(1 - kk); });
      fd.forEach((f, i) => setF(i, Math.max(.0001, easeB((t - 1400 - f.d/R0*GROW*.8)/500)))); flowers.instanceMatrix.needsUpdate = true;
      // vuelta de cámara: baja y gira ~200° alrededor de la finca
      const e = k < .5 ? 2*k*k : 1 - (-2*k + 2)**2/2, ang = a0 + e*Math.PI*1.1, dist = R0*(3.2 - 1.2*Math.sin(k*Math.PI)), hgt = R0*(2.2 - 1.1*Math.sin(k*Math.PI));
      camera.position.set(fc[0] + Math.cos(ang)*dist, yC + hgt, fc[1] + Math.sin(ang)*dist); controls.target.set(fc[0], yC, fc[1]);
      if (k >= 1) end(); };
  }
  $('nmOk').onclick = finish; $('nmIn').onkeydown = e => { if (e.key === 'Enter') finish(); };


  // ---- quitar un bancal = quitar el muro que más comparte con él (se une al vecino), con deshacer
  function removeBancal(t) {
    const R = [...t.ring, t.ring[0]], shared = w => { let s = 0; for (let i = 0; i < w.pts.length - 1; i++) { const a = w.pts[i], b = w.pts[i+1], L = Math.hypot(b[0]-a[0], b[1]-a[1]), n = Math.max(1, Math.ceil(L)); for (let k = 0; k < n; k++) { const x = a[0] + (b[0]-a[0])*(k+.5)/n, z = a[1] + (b[1]-a[1])*(k+.5)/n; if (segD2(x, z, R) < .6) s += L/n; } } return s; };
    const w = walls.filter(o => !o.open).map(o => [o, shared(o)]).filter(a => a[1] > .5).sort((a, b) => b[1] - a[1])[0];
    if (!w) { showHint('Este bancal no tiene ningún muro que se pueda quitar.', 4000); return; }
    hideInfo(); const it = w[0]; walls = walls.filter(o => o !== it); reAll(); saveTerraces();
    showToast(`«${t.name}» quitado: se ha unido al bancal de al lado.`, () => { walls.push(it); reAll(); saveTerraces(); }); }

  // ---- al acabar la guía, la leyenda (capas) se queda a la izquierda
  document.body.insertAdjacentHTML('beforeend', '<aside id="legL" class="card"><div class="ttl">Leyenda</div></aside>');
  function placeLegend() { const off = G.off; document.body.classList.toggle('legleft', off); (off ? $('legL') : $('capPop')).appendChild($('legend')); if (!$('capNote')) $('capPop').insertAdjacentHTML('afterbegin', '<p class="note" id="capNote">La leyenda está a la izquierda: ahí puedes ocultar o borrar cada cosa.</p>'); $('capNote').style.display = off ? '' : 'none'; }
  window.__f3d = {ring:() => fincaRing.map(q => [...q]), nameDlg:() => openNameDlg(), st:() => ({mode, sess:!!sess, light:!!(sess && sess.light), ctl:controls.enabled, anim:!!anim, dock:[...document.querySelectorAll("#dock .db")].map(b => b.disabled ? 1 : 0).join("")})};
  V13 = true; placeLegend(); renderLegend();

  // ---- bucle
  const resize = () => { const w = innerWidth, h = innerHeight; renderer.setSize(w, h, false); camera.aspect = w/h; camera.updateProjectionMatrix(); };
  addEventListener('resize', resize); resize();
  const v3 = new THREE.Vector3(), needle = $('needle');
  renderer.setAnimationLoop(now => {
    if (anim) anim(now); else controls.update();
    clampView(); camera.lookAt(controls.target);
    const az = Math.atan2(camera.position.x - controls.target.x, camera.position.z - controls.target.z);
    needle.style.transform = `rotate(${az*180/Math.PI}deg)`;
    updateHandles();
    renderer.render(scene, camera);
    labels.forEach((l, id) => { if (sess || HID[id[0]] || (typeof lblOk === 'function' && !lblOk(id))) { l.el.style.display = 'none'; return; } const [x, y, z] = l.pos(); v3.set(x, y, z); const d = camera.position.distanceTo(v3); v3.project(camera);
      if (v3.z > 1 || d > 320) { l.el.style.display = 'none'; return; }
      l.el.style.display = 'block'; l.el.style.left = ((v3.x + 1)/2*innerWidth) + 'px'; l.el.style.top = ((1 - v3.y)/2*innerHeight) + 'px'; });
  });
  updUndo();
  const api = {hint:(t, ms) => showHint(t, ms), limit:() => $('limit').click(), welcome};
  if (fresh && onboarding.hasConfirm) onboarding.confirm(api); else showHint(HINT_VIEW, 9000);
  $('load').style.opacity = 0; setTimeout(() => $('load').remove(), 700);
  flyTo(dronePose(), 2200);
}
}
