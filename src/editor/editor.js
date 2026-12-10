// @ts-nocheck — arrencada de l'editor 3D (portat del prototip v13.5).
// Cada eina o peça de l'escena és un mòdul (eines/, escena/, terreny/, ui/). Tots comparteixen l'estat E.
// Cada mòdul torna una llista de passos [ordre, funció]; aquí s'executen tots en ordre, com al prototip.
import {$, msg, setServices, setScene} from './comu.js';
import m0 from './escena/base.js';
import m1 from './terreny/bancals.js';
import m2 from './escena/terreny.js';
import m3 from './escena/parceles.js';
import m4 from './eines/limit.js';
import m5 from './ui/etiquetes.js';
import m6 from './escena/camera.js';
import m7 from './eines/parades.js';
import m8 from './eines/camins.js';
import m9 from './eines/zones.js';
import m10 from './terreny/fi.js';
import m11 from './ui/nanses.js';
import m12 from './eines/sistema.js';
import m13 from './eines/bancals.js';
import m14 from './eines/modelar.js';
import m15 from './ui/punter.js';
import m16 from './ui/targetes.js';
import m17 from './ui/llegenda.js';
import m18 from './eines/marques.js';
import m19 from './ui/avisos.js';
import m20 from './eines/borrar.js';
import m21 from './ui/panells.js';
import m22 from './ui/dock.js';
import m23 from './ui/guia.js';
import m24 from './escena/vista.js';
import m25 from './ui/benvinguda.js';
import m26 from './escena/edificis.js';
import m27 from './escena/extres.js';
import m28 from './ui/mode.js';
import m29 from './eines/desfer.js';
import m30 from './ui/final.js';
import m31 from './escena/bucle.js';

const MODULS = [m0, m1, m2, m3, m4, m5, m6, m7, m8, m9, m10, m11, m12, m13, m14, m15, m16, m17, m18, m19, m20, m21, m22, m23, m24, m25, m26, m27, m28, m29, m30, m31];

/** Arrenca l'editor. `FS` és el desat local (FincaStore); `onboarding` és la primera entrada. */
export async function boot({FS, onboarding, dataUrl}) {
  setServices(FS, onboarding);
  try {
    const [S, blob] = await Promise.all([
      fetch(dataUrl('scene.json')).then(r => { if (!r.ok) throw new Error('scene'); return r.json(); }),
      fetch(dataUrl('ortho.jpg')).then(r => r.blob())
    ]);
    const img = await createImageBitmap(blob, {imageOrientation:'flipY'});
    const bin = atob(S.heights_cm_b64), u8 = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i);
    const u16 = new Uint16Array(u8.buffer), H = new Float32Array(u16.length);
    for (let i = 0; i < u16.length; i++) H[i] = u16[i] / 100;
    setScene(S, H);
    $('load').style.opacity = 0;
    FS.setOrigin(S.centre_epsg25831[0], S.centre_epsg25831[1]);
    onboarding.start(S, blob, built => { $('load').style.opacity = 1; msg(built ? 'Construyendo tu finca…' : 'Cargando la finca…'); setTimeout(() => { try { start(img, built); } catch (e) { msg('Algo ha fallado al construir la finca. (' + (e && e.message || e) + ')'); console.error(e); } }, 30); });
  } catch (e) { msg('No se han podido cargar los datos. Vuelve a intentarlo.'); console.error(e); }
}

function start(img, fresh) {
  const E = {img, fresh};
  // 1) cada mòdul registra les seves funcions a E; 2) s'executen els passos en l'ordre original
  const passos = MODULS.flatMap(m => m(E)).sort((a, b) => a[0] - b[0]);
  passos.forEach(([, pas]) => pas());
  return E;
}
