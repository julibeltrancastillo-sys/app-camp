// @ts-nocheck — part de l'editor portat del prototip v13.5. E és l'estat compartit de l'editor;
// les peces comunes són a comu.js. L'ordre d'execució el marca el número de cada pas (línia original).
import {THREE, OrbitControls, TessellateModifier, polygonClipping, History, exportJSON, exportFileName, parseImport,
  $, PKIND, fmt, CLEAR, KEY, KEY_T, KEY_W, KEY_L, inPoly, areaOf, centroid, msg, tools, FS, onboarding, load, store,
  S, HALF, STEP, N, H, heightN} from '../comu.js';

export default function (E) {
  E.isBuild = isBuild; E.rectCorners = rectCorners; E.mats = mats; E.rectAt = rectAt; E.buildHouse = buildHouse;
  return [
    [1895, () => {
  E._mt = null;
  E.BSIZE = {'Casa':[9, 7], 'Caseta de herramientas':[3, 2.5], 'Almacén':[6, 4], 'Garaje':[6, 4], 'Corral':[7, 5], 'Gallinero':[3, 2], 'Leñera':[3, 1.8]};
  E.STY = {'Casa':{w:0xf3e6d0, r:0xc4673e, h:3, roof:'gable'}, 'Caseta de herramientas':{w:0x9a6a3e, r:0x5b4636, h:2.1, roof:'shed'}, 'Almacén':{w:0xb9b4aa, r:0x7d8a94, h:3.2, roof:'shed'},
    'Garaje':{w:0xd9d2c4, r:0x6d6d6d, h:2.6, roof:'flat', door:true}, 'Gallinero':{w:0xc9a46a, r:0xb5452f, h:1.6, roof:'gable'}, 'Leñera':{w:0x7a5a3a, r:0x6b4a2e, h:2, roof:'open'}, 'Corral':{w:0x8a5e3a, r:0x8a5e3a, h:1, roof:'fence'}};
  E.mat3 = c => new THREE.MeshStandardMaterial({color:c, roughness:.85, flatShading:true});
    }],
  ];

  // ===================== v13 · arreglos del creador =====================
  // edificios: rectángulo (luego se pondrá una figura 3D prediseñada)
  function isBuild(t) { return ['Casa', 'Caseta de herramientas', 'Almacén', 'Garaje', 'Gallinero', 'Corral', 'Leñera'].includes(t); }

  function rectCorners(A, B) { const u = [Math.cos(E.AXIS), Math.sin(E.AXIS)], v = [-u[1], u[0]], dx = B[0] - A[0], dz = B[1] - A[1], du = dx*u[0] + dz*u[1], dv = dx*v[0] + dz*v[1];
    const P = (a, b) => [A[0] + u[0]*a + v[0]*b, A[1] + u[1]*a + v[1]*b]; return [P(0, 0), P(du, 0), P(du, dv), P(0, dv)]; }

  function mats() { return E._mt || (E._mt = {wall:new THREE.MeshStandardMaterial({color:0xf3e6d0, roughness:.9, flatShading:true}), roof:new THREE.MeshStandardMaterial({color:0xc4673e, roughness:.8, flatShading:true}),
    river:new THREE.MeshStandardMaterial({color:0x4aa3d8, roughness:.25, metalness:.05, transparent:true, opacity:.88, side:THREE.DoubleSide, polygonOffset:true, polygonOffsetFactor:-3}),
    pool:new THREE.MeshBasicMaterial({color:0x48d0e2, transparent:true, opacity:.9, side:THREE.DoubleSide, polygonOffset:true, polygonOffsetFactor:-3}),
    balsa:new THREE.MeshBasicMaterial({color:0x3d86c6, transparent:true, opacity:.85, side:THREE.DoubleSide, polygonOffset:true, polygonOffsetFactor:-3}),
    post:new THREE.MeshStandardMaterial({color:0x8a5e3a, roughness:.85}), stone:E.wallMat}); }

  function rectAt(c, [a, b]) { const u = [Math.cos(E.AXIS), Math.sin(E.AXIS)], v = [-u[1], u[0]], P = (s, t) => [c[0] + u[0]*s*a/2 + v[0]*t*b/2, c[1] + u[1]*s*a/2 + v[1]*t*b/2]; return [P(-1, -1), P(1, -1), P(1, 1), P(-1, 1)]; }

  function buildHouse(m) {
    const P = m.pts, a = Math.hypot(P[1][0] - P[0][0], P[1][1] - P[0][1]), b = Math.hypot(P[3][0] - P[0][0], P[3][1] - P[0][1]), c = centroid(P), st = E.STY[m.type] || E.STY['Caseta de herramientas'];
    const y = Math.min(...P.map(q => E.heightAt(q[0], q[1]))), hh = st.h, ang = Math.atan2(P[1][1] - P[0][1], P[1][0] - P[0][0]);
    const g = new THREE.Group(); g.position.set(c[0], y, c[1]); g.rotation.y = -ang;
    const A = Math.max(a, .5), B = Math.max(b, .5);
    if (st.roof === 'fence') { const posts = []; for (let s = 0; s <= 1.0001; s += 1/Math.max(2, Math.round(A/1.5))) posts.push([(s - .5)*A, -B/2], [(s - .5)*A, B/2]); for (let s = 0; s <= 1.0001; s += 1/Math.max(2, Math.round(B/1.5))) posts.push([-A/2, (s - .5)*B], [A/2, (s - .5)*B]);
      posts.forEach(([x, z]) => { const pm = new THREE.Mesh(new THREE.BoxGeometry(.12, 1.1, .12), E.mat3(st.w)); pm.position.set(x, .5, z); pm.castShadow = true; g.add(pm); });
      [.45, .85].forEach(yy => { [[A, .06, 0, -B/2], [A, .06, 0, B/2]].forEach(([l, t, x, z]) => { const r = new THREE.Mesh(new THREE.BoxGeometry(l, .08, t), E.mat3(st.w)); r.position.set(x, yy, z); g.add(r); });
        [[-A/2], [A/2]].forEach(([x]) => { const r = new THREE.Mesh(new THREE.BoxGeometry(.06, .08, B), E.mat3(st.w)); r.position.set(x, yy, 0); g.add(r); }); });
      const fl = new THREE.Mesh(new THREE.PlaneGeometry(A, B), E.mat3(0xb89a6a)); fl.rotation.x = -Math.PI/2; fl.position.y = .05; g.add(fl); return g; }
    if (st.roof === 'open') { [[-A/2 + .1, -B/2 + .1], [A/2 - .1, -B/2 + .1], [-A/2 + .1, B/2 - .1], [A/2 - .1, B/2 - .1]].forEach(([x, z]) => { const pm = new THREE.Mesh(new THREE.BoxGeometry(.15, hh, .15), E.mat3(st.w)); pm.position.set(x, hh/2, z); g.add(pm); });
      const logs = new THREE.Mesh(new THREE.BoxGeometry(A*.85, hh*.55, B*.7), E.mat3(0x9b7048)); logs.position.y = hh*.28; logs.castShadow = true; g.add(logs);
      const rf = new THREE.Mesh(new THREE.BoxGeometry(A + .3, .12, B + .3), E.mat3(st.r)); rf.position.y = hh; rf.rotation.x = .12; rf.castShadow = true; g.add(rf); return g; }
    const body = new THREE.Mesh(new THREE.BoxGeometry(A, hh + 1, B), E.mat3(st.w)); body.position.y = (hh + 1)/2 - 1; body.castShadow = body.receiveShadow = true; g.add(body);
    if (st.door) { const d = new THREE.Mesh(new THREE.BoxGeometry(A*.6, hh*.75, .05), E.mat3(0x6b6b6b)); d.position.set(0, hh*.37, B/2 + .03); g.add(d); }
    if (m.type === 'Casa') { [[-A/4], [A/4]].forEach(([x]) => { const wnd = new THREE.Mesh(new THREE.BoxGeometry(.9, .9, .05), E.mat3(0x6aa7c9)); wnd.position.set(x, hh*.6, B/2 + .03); g.add(wnd); }); const dr = new THREE.Mesh(new THREE.BoxGeometry(.9, 1.9, .05), E.mat3(0x7a4a2a)); dr.position.set(0, .95, B/2 + .03); g.add(dr); }
    if (st.roof === 'flat') { const rf = new THREE.Mesh(new THREE.BoxGeometry(A + .2, .2, B + .2), E.mat3(st.r)); rf.position.y = hh + .1; g.add(rf); return g; }
    if (st.roof === 'shed') { const rf = new THREE.Mesh(new THREE.BoxGeometry(A + .4, .15, B + .5), E.mat3(st.r)); rf.position.y = hh + .25; rf.rotation.x = .18; rf.castShadow = true; g.add(rf); return g; }
    const long = A >= B, L = long ? A : B, W = long ? B : A, rh = Math.min(2, W*.45);
    const sh = new THREE.Shape([new THREE.Vector2(-W/2 - .3, 0), new THREE.Vector2(W/2 + .3, 0), new THREE.Vector2(0, rh)]);
    const roof = new THREE.Mesh(new THREE.ExtrudeGeometry(sh, {depth:L + .4, bevelEnabled:false}), E.mat3(st.r)); roof.castShadow = true;
    if (long) { roof.rotation.y = Math.PI/2; roof.position.set(-(L + .4)/2, hh, 0); } else roof.position.set(0, hh, -(L + .4)/2);
    g.add(roof); return g; }
}
