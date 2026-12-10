// @ts-nocheck — part de l'editor portat del prototip v13.5. E és l'estat compartit de l'editor;
// les peces comunes són a comu.js. L'ordre d'execució el marca el número de cada pas (línia original).
import {THREE, OrbitControls, TessellateModifier, polygonClipping, History, exportJSON, exportFileName, parseImport,
  $, PKIND, fmt, CLEAR, KEY, KEY_T, KEY_W, KEY_L, inPoly, areaOf, centroid, msg, tools, FS, onboarding, load, store,
  S, HALF, STEP, N, H, heightN} from '../comu.js';

export default function (E) {
  E.zFence = zFence; E.openWall = openWall; E.v13Refresh = v13Refresh; E.greenhouse = greenhouse;
  return [
    [1959, () => {
  // ---- extras que dependen de todo lo demás: muros sueltos, vallas de los cultivos, agua de balsas y piscinas
  E.xGroup = new THREE.Group();
  E.scene.add(E.xGroup);
  // los objetos se recolocan sobre el terreno si un bancal o el pincel lo cambian (antes quedaban enterrados)
  E.reseatMarks = () => E.marks.forEach(m => { const c = m.shape === 'rect' ? centroid(m.pts) : m.pts[0], y = E.heightAt(c[0], c[1]); if (m._y == null || Math.abs(m._y - y) > .05) { E.buildMark(m); m._y = y; } });
    }],
  ];

  function zFence(ring) { const g = new THREE.Group(), R = [...ring, ring[0]], per = E.drape(R, .5, false);
    for (const [y0, y1] of [[.22, .29], [.48, .55]]) { const wp = [], wi = [];
      per.forEach(([x, z], i) => { const y = E.heightAt(x, z); wp.push(x, y + y0, z, x, y + y1, z); if (i) { const a = (i - 1)*2; wi.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); } });
      const wg = new THREE.BufferGeometry(); wg.setAttribute('position', new THREE.Float32BufferAttribute(wp, 3)); wg.setIndex(wi); wg.computeVertexNormals();
      g.add(new THREE.Mesh(wg, E.woodMat)); }
    const posts = per.filter((_, i) => i % 4 === 0), im = new THREE.InstancedMesh(new THREE.BoxGeometry(.09, .7, .09), E.mats().post, posts.length), m4 = new THREE.Matrix4();
    posts.forEach(([x, z], i) => { m4.makeTranslation(x, E.heightAt(x, z) + .3, z); im.setMatrixAt(i, m4); }); im.castShadow = true; g.add(im); return g; }

  function openWall(w) {   // desnivel suave que se difumina en los extremos (no es un muro)
    const P = E.drape(w.pts, .8, false); if (P.length < 2) return new THREE.Group(); let L = 0; const acc = P.map((q, i) => i ? (L += Math.hypot(q[0] - P[i-1][0], q[1] - P[i-1][1])) : 0);
    const pos = [], col = [], idx = [], c1 = new THREE.Color(0x6b5534), c2 = new THREE.Color(0x5a7d36);
    P.forEach((q, i) => { const a = P[Math.max(0, i - 1)], b = P[Math.min(P.length - 1, i + 1)], dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz) || 1, t = Math.min(acc[i], L - acc[i])/Math.max(1, Math.min(8, L/3)), w2 = 2.2*Math.min(1, t);
      [[q[0] - dz/l*w2, q[1] + dx/l*w2, c2], [q[0], q[1], c1], [q[0] + dz/l*w2, q[1] - dx/l*w2, c2]].forEach(([x, z, c]) => { pos.push(x, E.heightAt(x, z) + .1, z); col.push(c.r, c.g, c.b); });
      if (i) { const k = (i - 1)*3; idx.push(k, k + 3, k + 1, k + 1, k + 3, k + 4, k + 1, k + 4, k + 2, k + 2, k + 4, k + 5); } });
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx); g.computeVertexNormals();
    const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({vertexColors:true, transparent:true, opacity:.9, side:THREE.DoubleSide, depthWrite:false})); m.renderOrder = 4; return m; }

  function v13Refresh() {
    E.reseatMarks();
    E.xGroup.children.slice().forEach(o => { E.xGroup.remove(o); E.disposeObj(o); });
    E.walls.filter(w => w.open).forEach(w => E.xGroup.add(E.openWall(w)));
    if (!E.HID.z) E.zones.forEach(z => { if (z.ring.length < 3) return;
      if (z.kind === 'cultivo' && z.cub) E.xGroup.add(E.greenhouse(z.ring)); else if (z.kind === 'cultivo' && !z.allFinca) E.xGroup.add(E.zFence(z.ring));
      if (z.kind === 'agua') { const f = E.faceFill(z.ring, 0xffffff, E.heightAt); f.material.dispose(); f.material = z.sub === 'piscina' ? E.mats().pool : E.mats().balsa; f.position.y = .1; E.xGroup.add(f); } });
  }

  // ---- invernadero: la zona cubierta queda tapada en el dibujo
  function greenhouse(ring) { const g = new THREE.Group(), H = 2.3, R = E.drape([...ring, ring[0]], 1, false), pos = [], idx = [];
    R.forEach(([x, z], i) => { const y = E.heightAt(x, z); pos.push(x, y - .1, z, x, y + H, z); if (i) { const k = (i - 1)*2; idx.push(k, k + 2, k + 1, k + 1, k + 2, k + 3); } });
    const wg = new THREE.BufferGeometry(); wg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); wg.setIndex(idx); wg.computeVertexNormals();
    const mt = new THREE.MeshStandardMaterial({color:0xf4f8f6, transparent:true, opacity:.6, roughness:.3, side:THREE.DoubleSide, depthWrite:false});
    const walls = new THREE.Mesh(wg, mt); walls.renderOrder = 6; g.add(walls);
    const tri = THREE.ShapeUtils.triangulateShape(ring.map(([x, z]) => new THREE.Vector2(x, z)), []), rp = [];
    ring.forEach(([x, z]) => rp.push(x, E.heightAt(x, z) + H + .5, z));
    const c = centroid(ring); rp.push(c[0], E.heightAt(c[0], c[1]) + H + 1.1, c[1]);   // techo un poco abombado
    const ri = []; for (let k = 0; k < ring.length; k++) ri.push(k, (k + 1) % ring.length, ring.length);
    const rg = new THREE.BufferGeometry(); rg.setAttribute('position', new THREE.Float32BufferAttribute(rp, 3)); rg.setIndex(ri); rg.computeVertexNormals();
    const roof = new THREE.Mesh(rg, new THREE.MeshStandardMaterial({color:0xffffff, transparent:true, opacity:.78, roughness:.25, side:THREE.DoubleSide, depthWrite:false})); roof.renderOrder = 7; g.add(roof);
    const top = R.map(([x, z]) => new THREE.Vector3(x, E.heightAt(x, z) + H, z)); g.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(top), new THREE.LineBasicMaterial({color:0x8e9b96})));
    ring.forEach(([x, z]) => { const y = E.heightAt(x, z); g.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(x, y, z), new THREE.Vector3(x, y + H, z), new THREE.Vector3(x, y + H + .5, z), new THREE.Vector3(c[0], E.heightAt(c[0], c[1]) + H + 1.1, c[1])]), new THREE.LineBasicMaterial({color:0x8e9b96}))); });
    void tri; return g; }
}
