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

void boot({ FS, onboarding, dataUrl });
