// @ts-nocheck — part de l'editor portat del prototip v13.5. E és l'estat compartit de l'editor;
// les peces comunes són a comu.js. L'ordre d'execució el marca el número de cada pas (línia original).
import {THREE, OrbitControls, TessellateModifier, polygonClipping, History, exportJSON, exportFileName, parseImport,
  $, PKIND, fmt, CLEAR, KEY, KEY_T, KEY_W, KEY_L, inPoly, areaOf, centroid, msg, tools, FS, onboarding, load, store,
  S, HALF, STEP, N, H, heightN} from '../comu.js';

export default function (E) {
  return [
    [81, () => {
  // ---- llums
  E.scene.add(new THREE.HemisphereLight(0xe3eef7, 0x6e5c47, 1.25));
  E.sun = new THREE.DirectionalLight(0xfff1dc, 2.4);
  E.sun.position.set(-260, 260, 180);
  E.sun.castShadow = true;
  Object.assign(E.sun.shadow.camera, {left:-360, right:360, top:360, bottom:-360, near:10, far:1200});
  E.sun.shadow.mapSize.set(4096, 4096);
  E.sun.shadow.bias = -0.0012;
  E.sun.shadow.normalBias = 1.5;
  E.scene.add(E.sun);
  // ---- terreny
  E.tex = new THREE.Texture(E.img);
  E.tex.colorSpace = THREE.SRGBColorSpace;
  E.tex.flipY = false;
  E.tex.anisotropy = E.renderer.capabilities.getMaxAnisotropy();
  E.tex.needsUpdate = true;
  E.pos = new Float32Array(N*N*3); E.uv = new Float32Array(N*N*2);
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const k = j*N + i;
    E.pos[k*3] = -HALF + i*STEP; E.pos[k*3+1] = H[k]; E.pos[k*3+2] = -HALF + j*STEP;
    E.uv[k*2] = i/(N-1); E.uv[k*2+1] = 1 - j/(N-1);
  }
  E.idx = new Uint32Array((N-1)*(N-1)*6);
  E.p = 0;
  for (let j = 0; j < N-1; j++) for (let i = 0; i < N-1; i++) {
    const a = j*N+i, b = a+1, c = a+N, d = c+1;
    E.idx[E.p++]=a; E.idx[E.p++]=c; E.idx[E.p++]=b; E.idx[E.p++]=b; E.idx[E.p++]=c; E.idx[E.p++]=d;
  }
  E.tg = new THREE.BufferGeometry();
  E.tg.setAttribute('position', new THREE.BufferAttribute(E.pos, 3));
  E.tg.setAttribute('uv', new THREE.BufferAttribute(E.uv, 2));
  E.tg.setIndex(new THREE.BufferAttribute(E.idx, 1));
  E.tg.computeVertexNormals();
  E.U = {uMode:{value:0}, uCont:{value:0}};
  E.groundShader = sh => {
    Object.assign(sh.uniforms, E.U);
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
            g = mix(g, g*vec3(1.12,1.0,.72), smoothstep(.10,.24,sl));   // talussos i vessants: verd més groguenc, perquè es llegeixin els bancals
            g = mix(g, vec3(.62,.47,.32), smoothstep(.30,.55,sl));
            g *= .95 + .05*step(.5, fract(vWY/3.0));
            diffuseColor.rgb = pow(g, vec3(1.55)); }
          float hh = vWY/2.0; float f = abs(fract(hh-.5)-.5)/max(fwidth(hh),1e-4);
          float hm = vWY/10.0; float fm = abs(fract(hm-.5)-.5)/max(fwidth(hm),1e-4);
          float ln = max((1.0-min(f,1.0))*.55, 1.0-min(fm*.7,1.0));
          diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb*.55, ln*uCont); }`);
  };
  // màscara: el terreny natural s'amaga on hi ha un bancal
  E.MW = 2048; E.maskCv = document.createElement('canvas');
  E.maskCv.width = E.maskCv.height = E.MW;
  E.mctx = E.maskCv.getContext('2d'); E.maskTex = new THREE.CanvasTexture(E.maskCv);
  E.pmCv = document.createElement('canvas');
  E.pmCv.width = E.pmCv.height = E.MW;
  E.pctx = E.pmCv.getContext('2d'); E.pMaskTex = new THREE.CanvasTexture(E.pmCv);
  E.maskPaths = () => [];
  E.corridor = q => { const k = PKIND[q.kind] || PKIND.corriol; return {w:q.w || k.w, m:k.m}; };
  E.drawMask = () => { E.mctx.fillStyle = '#fff'; E.mctx.fillRect(0, 0, E.MW, E.MW); E.mctx.fillStyle = '#000';
    if (E.FG) { const f = v => (v + HALF)/(2*HALF)*E.MW, c = E.FG.cs; E.mctx.fillRect(f(E.FG.x0 + c), f(E.FG.z0 + c), f(E.FG.x0 + (E.FG.nx - 2)*c) - f(E.FG.x0 + c), f(E.FG.z0 + (E.FG.nz - 2)*c) - f(E.FG.z0 + c)); E.maskTex.needsUpdate = true; E.pctx.fillStyle = '#fff'; E.pctx.fillRect(0, 0, E.MW, E.MW); E.pMaskTex.needsUpdate = true; return; }
    E.terraces.forEach(t => { E.mctx.beginPath(); t.ring.forEach(([x, z], i) => { const X = (x + HALF)/(2*HALF)*E.MW, Y = (z + HALF)/(2*HALF)*E.MW; i ? E.mctx.lineTo(X, Y) : E.mctx.moveTo(X, Y); }); E.mctx.closePath(); E.mctx.fill(); });
    E.pctx.fillStyle = '#fff'; E.pctx.fillRect(0, 0, E.MW, E.MW);
    E.maskPaths().forEach(q => { if (q.kind === 'escales' || q.pts.length < 2) return; const {w, m} = E.corridor(q);
      for (const c of [E.mctx, E.pctx]) { c.strokeStyle = '#000'; c.lineCap = 'butt'; c.lineJoin = 'round'; c.lineWidth = Math.max(1, (w + 2*m - .6)/(2*HALF)*E.MW); c.beginPath();
        q.pts.forEach(([x, z], i) => { const X = (x + HALF)/(2*HALF)*E.MW, Y = (z + HALF)/(2*HALF)*E.MW; i ? c.lineTo(X, Y) : c.moveTo(X, Y); }); c.stroke(); } });
    E.maskTex.needsUpdate = true; E.pMaskTex.needsUpdate = true; };
  E.drawMask();
  E.tm = new THREE.MeshStandardMaterial({map:E.tex, roughness:.95, metalness:0, alphaMap:E.maskTex, alphaTest:.5});
  E.tm.onBeforeCompile = E.groundShader;
  E.terrain = new THREE.Mesh(E.tg, E.tm);
  E.terrain.receiveShadow = true;
  E.terrain.castShadow = true;
  E.terrain.customDepthMaterial = new THREE.MeshDepthMaterial({depthPacking:THREE.RGBADepthPacking, alphaMap:E.maskTex, alphaTest:.5});
  E.scene.add(E.terrain);
  E.capMat = new THREE.MeshStandardMaterial({map:E.tex, roughness:.95, metalness:0, side:THREE.DoubleSide, alphaMap:E.pMaskTex, alphaTest:.5});
  E.capDepth = new THREE.MeshDepthMaterial({depthPacking:THREE.RGBADepthPacking, alphaMap:E.pMaskTex, alphaTest:.5});
  E.bankMat = new THREE.MeshStandardMaterial({map:E.tex, roughness:.95, metalness:0, side:THREE.DoubleSide});
  E.bankMat.onBeforeCompile = E.groundShader;
  E.capMat.onBeforeCompile = E.groundShader;
  // ---- costats de la maqueta (diorama)
  E.BASE = -14; E.sp = []; E.sc = []; E.si = [];
  E.top = new THREE.Color(0x4a3524); E.bot = new THREE.Color(0x9b8466);
  E.edge = (pts) => {
    const o = E.sp.length/3;
    pts.forEach(([x, z]) => { const y = heightN(x, z); E.sp.push(x, y, z, x, E.BASE, z); E.sc.push(E.top.r, E.top.g, E.top.b, E.bot.r, E.bot.g, E.bot.b); });
    for (let i = 0; i < pts.length-1; i++) { const a = o+i*2; E.si.push(a, a+1, a+2, a+2, a+1, a+3); }
  };
  E.L = [...Array(N).keys()].map(i => -HALF + i*STEP);
  E.edge(E.L.map(x => [x, HALF]));
  E.edge(E.L.map(z => [HALF, -z]));
  E.edge(E.L.map(x => [-x, -HALF]));
  E.edge(E.L.map(z => [-HALF, z]));
  E.sg = new THREE.BufferGeometry();
  E.sg.setAttribute('position', new THREE.Float32BufferAttribute(E.sp, 3));
  E.sg.setAttribute('color', new THREE.Float32BufferAttribute(E.sc, 3));
  E.sg.setIndex(E.si);
  E.sg.computeVertexNormals();
  E.scene.add(new THREE.Mesh(E.sg, new THREE.MeshStandardMaterial({vertexColors:true, roughness:1, side:THREE.DoubleSide})));
  E.floor = new THREE.Mesh(new THREE.PlaneGeometry(2*HALF, 2*HALF), new THREE.MeshStandardMaterial({color:0x8a7558}));
  E.floor.rotation.x = Math.PI/2;
  E.floor.position.y = E.BASE;
  E.scene.add(E.floor);
  E.shadowDisk = new THREE.Mesh(new THREE.CircleGeometry(HALF*1.25, 64), new THREE.MeshBasicMaterial({color:0x000000, transparent:true, opacity:.10}));
  E.shadowDisk.rotation.x = -Math.PI/2;
  E.shadowDisk.position.y = E.BASE - 0.5;
  E.scene.add(E.shadowDisk);
    }],
  ];
}
