import './styles/app.css';
import { FincaStore } from './storage/store';
import { createOnboarding } from './editor/onboarding.js';
import { boot } from './editor/editor.js';

const dataUrl = (f: string): string => `${import.meta.env.BASE_URL}data/${f}`;
const FS = new FincaStore(window.localStorage);
const onboarding = createOnboarding({ FS, dataUrl });

const rst = document.getElementById('rst');
document.getElementById('rstOpen')?.addEventListener('click', () => { if (rst) rst.hidden = false; });
document.getElementById('rstNo')?.addEventListener('click', () => { if (rst) rst.hidden = true; });
document.getElementById('rstYes')?.addEventListener('click', () => onboarding.reset());

// «Borrar todo»: borra lo dibujado pero se queda la finca elegida; al recargar enseña otra vez la bienvenida
const clr = document.getElementById('clr');
document.getElementById('clrNo')?.addEventListener('click', () => { if (clr) clr.hidden = true; });
document.getElementById('clrYes')?.addEventListener('click', () => {
  const entrada = FS.load('finca3d.onb.v1', null);
  FS.reset();
  if (entrada) FS.store('finca3d.onb.v1', entrada);
  window.localStorage.setItem('finca3d.tras-borrar', '1');
  location.reload();
});

void boot({ FS, onboarding, dataUrl });
