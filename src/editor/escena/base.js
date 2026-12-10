// @ts-nocheck — part de l'editor portat del prototip v13.5. E és l'estat compartit de l'editor;
// les peces comunes són a comu.js. L'ordre d'execució el marca el número de cada pas (línia original).
import {THREE, OrbitControls, TessellateModifier, polygonClipping, History, exportJSON, exportFileName, parseImport,
  $, PKIND, fmt, CLEAR, KEY, KEY_T, KEY_W, KEY_L, inPoly, areaOf, centroid, msg, tools, FS, onboarding, load, store,
  S, HALF, STEP, N, H, heightN} from '../comu.js';

export default function (E) {
  return [
    [54, () => {
  E.canvas = $('c');
  E.renderer = new THREE.WebGLRenderer({canvas: E.canvas, antialias:true, alpha:true});
  E.renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  E.renderer.shadowMap.enabled = true;
  E.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  E.renderer.toneMapping = THREE.ACESFilmicToneMapping;
  E.renderer.toneMappingExposure = 1.05;
  E.scene = new THREE.Scene();
  E.camera = new THREE.PerspectiveCamera(45, 1, 0.5, 5000);
    }],
  ];
}
