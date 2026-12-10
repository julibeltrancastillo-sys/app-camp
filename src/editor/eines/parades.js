// @ts-nocheck — part de l'editor portat del prototip v13.5. E és l'estat compartit de l'editor;
// les peces comunes són a comu.js. L'ordre d'execució el marca el número de cada pas (línia original).
import {THREE, OrbitControls, TessellateModifier, polygonClipping, History, exportJSON, exportFileName, parseImport,
  $, PKIND, fmt, CLEAR, KEY, KEY_T, KEY_W, KEY_L, inPoly, areaOf, centroid, msg, tools, FS, onboarding, load, store,
  S, HALF, STEP, N, H, heightN} from '../comu.js';

export default function (E) {
  E.bedStats = bedStats; E.bedGroup = bedGroup; E.bedHandles = bedHandles; E.enterBed = enterBed;
  return [
    [363, () => {
  // ---- parades d'hort (abans «bancals» de cultiu)
  E.soilTex = (() => { const cv = document.createElement('canvas'); cv.width = 128; cv.height = 128; const c = cv.getContext('2d');
    c.fillStyle = '#6b4a30'; c.fillRect(0, 0, 128, 128);
    for (let i = 0; i < 1400; i++) { c.fillStyle = `rgba(${Math.random() < .5 ? '40,25,15' : '150,115,80'},${Math.random()*.35})`; c.fillRect(Math.random()*128, Math.random()*128, 2, 2); }
    for (let y = 0; y < 128; y += 32) { c.fillStyle = 'rgba(30,18,10,.45)'; c.fillRect(0, y, 128, 6); c.fillStyle = 'rgba(170,130,90,.25)'; c.fillRect(0, y+8, 128, 4); }
    const t = new THREE.CanvasTexture(cv); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; return t; })();
  E.CROPS = {'':null, 'Tomaquera':0xc94a3a, 'Pebrot':0xd9862b, 'Albergínia':0x6b3d7a, 'Carabassó':0x7da34a, 'Ceba':0xc9b37a, 'Enciam':0x9ccc5a, 'Mongeta':0x5f8f3e, 'Guaret':0x9a8a72};
  E.woodMat = new THREE.MeshStandardMaterial({color:0x8a5e3a, roughness:.85, side:THREE.DoubleSide});
  E.prevMat = new THREE.MeshStandardMaterial({color:0xff8a3d, transparent:true, opacity:.55, roughness:.7, depthWrite:false});
  E.prevSide = new THREE.MeshStandardMaterial({color:0xd8602a, transparent:true, opacity:.75, roughness:.7, side:THREE.DoubleSide});
  E.bedFrame = b => { const a = [Math.cos(b.t), Math.sin(b.t)], n = [-Math.sin(b.t), Math.cos(b.t)];
    return (u, v) => [b.x + u*a[0] + v*n[0], b.z + u*a[1] + v*n[1]]; };
  E.beds = load(KEY, []);
  if (!Array.isArray(E.beds)) E.beds = [];
  E.beds = E.beds.filter(b => b && isFinite(b.x) && isFinite(b.z) && b.L > 0 && b.W > 0);
  E.beds.forEach(b => { if (/^Bancal /.test(b.name)) b.name = b.name.replace(/^Bancal /, 'Parada '); });
  E.saveBeds = () => store(KEY, E.beds);
  E.bedObjs = new Map(); E.bedLayer = new THREE.Group();
  E.scene.add(E.bedLayer);
  E.renderBed = b => {
    if (E.bedObjs.has(b.id)) { const o = E.bedObjs.get(b.id); E.bedLayer.remove(o); E.disposeObj(o); }
    const g = E.bedGroup(b); E.bedObjs.set(b.id, g); E.bedLayer.add(g);
    E.setLabel(b.id, b.name, () => [b.x, E.heightAt(b.x, b.z) + b.h + .3, b.z]);
  };
  E.removeBed = id => { const o = E.bedObjs.get(id); if (o) { E.bedLayer.remove(o); E.disposeObj(o); } E.bedObjs.delete(id); E.delLabel(id); E.beds = E.beds.filter(b => b.id !== id); E.saveBeds(); };
    }],
    [993, () => {
  // ---- 4. zones d'hort
  E.draft = null;
  E.updatePreview = () => {
    if (E.prevObj) { E.scene.remove(E.prevObj); E.disposeObj(E.prevObj); E.prevObj = null; }
    if (!E.draft || E.draft.L < .3 || E.draft.W < .3) { $('sA').textContent = '–'; $('sD').textContent = '–'; $('pWarn').style.display = 'none'; return; }
    E.prevObj = E.bedGroup(E.draft, true); E.scene.add(E.prevObj);
    const st = E.bedStats(E.draft); $('sA').textContent = fmt(st.area) + ' m²'; $('sD').textContent = fmt(st.dz, 2) + ' m';
    const out = [[-1,-1],[1,-1],[1,1],[-1,1]].some(([a, c]) => { const [x, z] = E.bedFrame(E.draft)(a*E.draft.L/2, c*E.draft.W/2); return !inPoly(x, z, E.fincaRing); });
    const warn = out ? 'Una parte queda fuera del límite de la finca.' : (st.sl > 8 || st.sw > 8) ? 'Pendiente fuerte: quizá haga falta un bancal antes.' : '';
    $('pWarn').textContent = warn; $('pWarn').style.display = warn ? 'block' : 'none';
  };
  E.syncForm = () => { if (!E.draft) return; $('fName').value = E.draft.name; $('fL').value = E.draft.L ? +E.draft.L.toFixed(1) : ''; $('fW').value = E.draft.W ? +E.draft.W.toFixed(1) : '';
    $('fT').value = Math.round(((-E.draft.t*180/Math.PI) % 360 + 360) % 360); $('fH').value = Math.round(E.draft.h*100); };
  E.newDraft = () => ({id:'b' + Date.now().toString(36), x:E.tc[0], z:E.tc[1], L:0, W:0, t:E.AXIS, h:.2, crop:'', name:$('fName').value || 'Huerto ' + (E.beds.length + 1)});
  E.readForm = () => {
    if (!E.draft) E.draft = E.newDraft();
    const Lv = parseFloat($('fL').value), W = parseFloat($('fW').value), T = parseFloat($('fT').value), Hc = parseFloat($('fH').value);
    if (Lv > 0) E.draft.L = Math.min(200, Lv); if (W > 0) E.draft.W = Math.min(100, W);
    if (isFinite(T)) E.draft.t = -T*Math.PI/180; if (isFinite(Hc)) E.draft.h = Math.min(1.2, Math.max(0, Hc/100)); E.draft.name = $('fName').value;
    if (E.sess && E.sess.kind === 'bed' && !E.handles.length && E.draft.L > 0) E.rebuildHandles();
    E.updatePreview();
  };
  ['fL','fW','fT','fH'].forEach(i => $(i).addEventListener('input', E.readForm));
  $('fName').addEventListener('input', () => { if (E.draft) E.draft.name = $('fName').value; });
  E.bedCorner = null;
  E.obliqueOver = b => { const d = Math.max(28, Math.max(b.L, b.W)*3.2), az = b.t + Math.PI/2 + 0.6, y = E.heightAt(b.x, b.z);
    return {p:new THREE.Vector3(b.x + d*.75*Math.cos(az), y + d*.62, b.z + d*.75*Math.sin(az)), t:new THREE.Vector3(b.x, y, b.z)}; };
  $('save').onclick = () => {
    E.readForm(); if (!E.draft || E.draft.L < .3 || E.draft.W < .3) { $('pWarn').textContent = 'Haz clic en dos esquinas o escribe la longitud y la anchura.'; $('pWarn').style.display = 'block'; return; }
    E.draft.name = ($('fName').value || '').trim() || 'Huerto ' + (E.beds.length + 1);
    const b = {...E.draft}; const i = E.beds.findIndex(x => x.id === b.id);
    if (i >= 0) E.beds[i] = b; else E.beds.push(b);
    E.saveBeds(); E.renderBed(b); E.draft = null; E.endSession(E.obliqueOver(b), () => E.showBed(b));
  };
  $('add').onclick = () => E.enterBed(null);
  $('cancel').onclick = () => E.sess && E.sess.cancel();
    }],
  ];

  function bedStats(b) {
    const w = E.bedFrame(b), pts = [];
    for (let i = 0; i <= 8; i++) for (let j = 0; j <= 4; j++) { const u = (i/8 - .5)*b.L, v = (j/4 - .5)*b.W; const [x, z] = w(u, v); pts.push([u, v, E.heightAt(x, z)]); }
    let su = 0, sv = 0, suu = 0, svv = 0, suh = 0, svh = 0, sh = 0; const n = pts.length;
    pts.forEach(([u, v, h]) => { su += u; sv += v; sh += h; suu += u*u; svv += v*v; suh += u*h; svh += v*h; });
    const gu = (suh - su*sh/n)/((suu - su*su/n) || 1), gv = (svh - sv*sh/n)/((svv - sv*sv/n) || 1);
    const hs = pts.map(p => p[2]);
    return {area:b.L*b.W, dz:Math.max(...hs) - Math.min(...hs), sl:Math.abs(gu)*100, sw:Math.abs(gv)*100};
  }

  function bedGroup(b, preview=false) {
    const w = E.bedFrame(b), h = b.h, nx = Math.max(2, Math.ceil(b.L/0.5)), nz = Math.max(2, Math.ceil(b.W/0.5));
    const tp = [], tu = [], ti = [];
    for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) {
      const u = (i/nx - .5)*b.L, v = (j/nz - .5)*b.W, [x, z] = w(u, v);
      tp.push(x, E.heightAt(x, z) + .06, z); tu.push(u/2, v/0.6);
    }
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const a = j*(nx+1)+i, c = a+nx+1; ti.push(a, c, a+1, a+1, c, c+1); }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(tp, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(tu, 2)); g.setIndex(ti); g.computeVertexNormals();
    const col = null; // cultius: fase de planificació, ara no
    const topM = preview ? E.prevMat : new THREE.MeshStandardMaterial({map:E.soilTex, roughness:1, color:0xffe2b8, transparent:true, opacity:.55, depthWrite:false, polygonOffset:true, polygonOffsetFactor:-3});
    const grp = new THREE.Group(), topMesh = new THREE.Mesh(g, topM); topMesh.receiveShadow = true; topMesh.userData.bed = b.id;
    grp.add(topMesh);
    const per = []; const ss = (u0, v0, u1, v1, len) => { const n = Math.max(1, Math.ceil(len/0.5)); for (let s = 0; s < n; s++) per.push([u0 + (u1-u0)*s/n, v0 + (v1-v0)*s/n]); };
    const L2 = b.L/2, W2 = b.W/2; ss(-L2, -W2, L2, -W2, b.L); ss(L2, -W2, L2, W2, b.W); ss(L2, W2, -L2, W2, b.L); ss(-L2, W2, -L2, -W2, b.W); per.push(per[0]);
    // tanca baixa de fusta, com una parcel·la de joc: pals cada ~2 m i dues travesses
    for (const [y0, y1] of [[.22, .29], [.48, .55]]) { const wp = [], wi = [];
      per.forEach(([u, v], i) => { const [x, z] = w(u, v), y = E.heightAt(x, z); wp.push(x, y + y0, z, x, y + y1, z); if (i) { const a = (i-1)*2; wi.push(a, a+2, a+1, a+1, a+2, a+3); } });
      const wg = new THREE.BufferGeometry(); wg.setAttribute('position', new THREE.Float32BufferAttribute(wp, 3)); wg.setIndex(wi); wg.computeVertexNormals();
      const rail = new THREE.Mesh(wg, preview ? E.prevSide : E.woodMat); rail.castShadow = !preview; rail.userData.bed = b.id; grp.add(rail); }
    const postG = new THREE.BoxGeometry(.09, .7, .09), every = Math.max(1, Math.round(2/0.5));
    per.forEach(([u, v], i) => { if (i % every && i !== per.length - 1) return; const [x, z] = w(u, v), y = E.heightAt(x, z);
      const m = new THREE.Mesh(postG, preview ? E.prevSide : E.woodMat); m.position.set(x, y + .3, z); m.castShadow = !preview; m.userData.bed = b.id; grp.add(m); });
    const lp = per.map(([u, v]) => { const [x, z] = w(u, v); return new THREE.Vector3(x, E.heightAt(x, z) + .08, z); });
    const outline = new THREE.Line(new THREE.BufferGeometry().setFromPoints(lp), new THREE.LineBasicMaterial({color: preview ? 0xffffff : 0xf4e6cf, transparent:true, opacity:.9}));
    grp.add(outline); grp.userData.outline = outline;
    return grp;
  }

  function bedHandles() { if (!E.draft || !(E.draft.L > 0)) return;
    E.addHandle('mv', () => [E.draft.x, E.draft.z], (x, z) => { E.draft.x = x; E.draft.z = z; });
    E.addHandle('v', () => E.bedFrame(E.draft)(E.draft.L/2, E.draft.W/2), (x, z) => { const a = [Math.cos(E.draft.t), Math.sin(E.draft.t)], n = [-Math.sin(E.draft.t), Math.cos(E.draft.t)], dx = x - E.draft.x, dz = z - E.draft.z;
      E.draft.L = Math.max(.5, 2*Math.abs(dx*a[0] + dz*a[1])); E.draft.W = Math.max(.3, 2*Math.abs(dx*n[0] + dz*n[1])); }); }

  function enterBed(bed) {
    E.draft = bed ? {...bed} : null; E.bedCorner = null;
    $('bTitle').textContent = bed ? 'Editar huerto' : 'Nuevo huerto';
    $('bSub').textContent = bed ? 'Arrastra ✥ para moverlo y el punto de la esquina para cambiar su tamaño.' : 'Haz clic en una esquina y después en la contraria. O escribe las medidas.';
    $('fName').value = bed ? bed.name : 'Huerto ' + (E.beds.length + 1); $('fH').value = Math.round((bed ? bed.h : .2)*100);
    if (bed) E.syncForm(); else { $('fL').value = ''; $('fW').value = ''; $('fT').value = Math.round(((-E.AXIS*180/Math.PI) % 360 + 360) % 360); }
    const pose = bed ? E.ringPose([[bed.x - bed.L, bed.z - bed.L], [bed.x + bed.L, bed.z + bed.L]], 1.2) : E.ringPose(E.fincaRing, 1.1);
    E.startSession('bed', 'panel', pose, {kind:'bed', hint:bed ? 'Arrastra ✥ para mover · Esquina para cambiar el tamaño' : 'Clic en una esquina y en la contraria · Arrastra para moverte',
      snap:() => JSON.stringify(E.draft), restore:x => { E.draft = JSON.parse(x); }, changed:E.updatePreview, sync:E.syncForm, handles:E.bedHandles,
      cancel:() => { E.draft = null; E.endSession(); } });
    E.updatePreview();
  }
}
