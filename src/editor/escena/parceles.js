// @ts-nocheck — part de l'editor portat del prototip v13.5. E és l'estat compartit de l'editor;
// les peces comunes són a comu.js. L'ordre d'execució el marca el número de cada pas (línia original).
import {THREE, OrbitControls, TessellateModifier, polygonClipping, History, exportJSON, exportFileName, parseImport,
  $, PKIND, fmt, CLEAR, KEY, KEY_T, KEY_W, KEY_L, inPoly, areaOf, centroid, msg, tools, FS, onboarding, load, store,
  S, HALF, STEP, N, H, heightN} from '../comu.js';

export default function (E) {
  return [
    [176, () => {
  // ---- parcel·les veïnes
  E.parcels = S.parcels.map(p => ({...p, rings: p.rings.map(r => r.map(([x, y]) => [x, -y]))}));
  E.target = E.parcels.find(p => p.ref === S.target);
  E.drape = (ring, step=1, closed=true) => {
    const out = [], n0 = closed ? ring.length : ring.length - 1;
    for (let i = 0; i < n0; i++) {
      const [x0, z0] = ring[i], [x1, z1] = ring[(i+1) % ring.length];
      const n = Math.max(1, Math.ceil(Math.hypot(x1-x0, z1-z0)/step));
      for (let s = 0; s < n; s++) out.push([x0+(x1-x0)*s/n, z0+(z1-z0)*s/n]);
    }
    out.push(closed ? out[0] : ring[ring.length-1]); return out;
  };
  E.nbMat = new THREE.LineBasicMaterial({color:0xffffff, transparent:true, opacity:.6});
  E.parcels.forEach(p => { if (p === E.target || (S.sel || []).includes(p.ref)) return; p.rings.forEach(r => {
    const pts = E.drape(r, 2).filter(([x, z]) => Math.abs(x) <= HALF && Math.abs(z) <= HALF).map(([x, z]) => new THREE.Vector3(x, heightN(x, z)+.25, z));
    if (pts.length > 1) E.scene.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), E.nbMat));
  }); });
  E.tr = E.target.rings[0];
  E.tc = centroid(E.tr);
  E.sxx = 0; E.szz = 0; E.sxz = 0;
  E.tr.forEach(([x, z]) => { const dx = x-E.tc[0], dz = z-E.tc[1]; E.sxx += dx*dx; E.szz += dz*dz; E.sxz += dx*dz; });
  E.AXIS = 0.5*Math.atan2(2*E.sxz, E.sxx - E.szz);
  E.ext = Math.max(...E.tr.map(([x, z]) => Math.hypot(x-E.tc[0], z-E.tc[1])));
    }],
  ];
}
