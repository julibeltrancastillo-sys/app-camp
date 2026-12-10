// @ts-nocheck — peces comunes de l'editor: constants, utilitats, desat i dades del relleu.
// Les dades del relleu (S, HALF, STEP, N, H) les omple boot() abans d'arrencar l'escena.
export * as THREE from 'three';
export {OrbitControls} from 'three/addons/controls/OrbitControls.js';
export {TessellateModifier} from 'three/addons/modifiers/TessellateModifier.js';
export {default as polygonClipping} from 'polygon-clipping';
export {History} from '../core/history';
export {exportJSON, exportFileName, parseImport} from '../model/export';
import {ToolManager} from '../core/tools';

export const $ = id => document.getElementById(id);
export const PKIND = {corriol:{w:1.2, m:1.6, G:1.0, win:4, nom:'Sendero a pie'}, cotxe:{w:3, m:3, G:.15, win:14, nom:'Camino de coche'}, escales:{w:1.2, m:0, G:9, win:0, nom:'Escaleras'}};
export const fmt = (v, d=1) => v.toLocaleString('es-ES', {minimumFractionDigits:d, maximumFractionDigits:d});
export const CLEAR = 2.0;               // alçada mínima de la càmera sobre el terra (m)
export const KEY = 'finca3d.v5.horts', KEY_T = 'finca3d.v5.bancals', KEY_W = 'finca3d.v5.murs', KEY_L = 'finca3d.limit.v1';
export const inPoly = (x, z, r) => { let c = false; for (let i = 0, j = r.length-1; i < r.length; j = i++) { const [xi, zi] = r[i], [xj, zj] = r[j]; if ((zi > z) !== (zj > z) && x < (xj-xi)*(z-zi)/(zj-zi)+xi) c = !c; } return c; };
export const areaOf = r => Math.abs(r.reduce((a, [x, z], i) => { const [x2, z2] = r[(i+1) % r.length]; return a + x*z2 - x2*z; }, 0)) / 2;
export const centroid = r => r.reduce((a, [x, z]) => [a[0]+x/r.length, a[1]+z/r.length], [0, 0]);
export const msg = t => { $('loadmsg').textContent = t; };

// sistema únic d'eines (src/core/tools.ts)
export const tools = new ToolManager();

// desat: tot passa pel model de dades (src/model) dins d'un sol document local
export let FS = null, onboarding = null;
export function setServices(fs, onb) { FS = fs; onboarding = onb; }
export const load = (k, d) => FS.load(k, d) ?? d;
export const store = (k, v) => FS.store(k, v);

// relleu natural (IGN): malla de N × N alçades cada STEP m, centrada a l'origen
export let S, HALF, STEP, N, H;
export function setScene(sj, heights) { S = sj; HALF = S.half; STEP = S.step; N = S.n; H = heights; }
export function heightN(x, z) {
  let fi = (x + HALF) / STEP, fj = (z + HALF) / STEP;
  fi = Math.min(Math.max(fi, 0), N - 1.001); fj = Math.min(Math.max(fj, 0), N - 1.001);
  const i = fi | 0, j = fj | 0, a = fi - i, b = fj - j, k = j * N + i;
  return H[k]*(1-a)*(1-b) + H[k+1]*a*(1-b) + H[k+N]*(1-a)*b + H[k+N+1]*a*b;
}
