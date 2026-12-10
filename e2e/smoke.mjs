// Prova de fum en un navegador (Playwright + Chromium per programari).
// Ús: node e2e/smoke.mjs [carpeta=dist] [prefix captures]
// Serveix la carpeta, entra amb una finca ja triada i comprova els fluxos que s'havien trencat.
import { createRequire } from 'node:module';
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path';

// Playwright ve preinstal·lat a l'entorn (no és dependència del projecte)
const { chromium } = createRequire(import.meta.url)('playwright');
const root = path.resolve(process.argv[2] || 'dist'), shots = process.argv[3] || '/tmp/smoke';
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml' };
const srv = http.createServer((q, r) => {
  const u = decodeURIComponent(q.url.split('?')[0]); const f = path.join(root, u === '/' ? 'index.html' : u);
  fs.readFile(f, (e, d) => { if (e) { r.writeHead(404); r.end(); console.log('404', u); return; } r.writeHead(200, { 'content-type': types[path.extname(f)] || 'application/octet-stream' }); r.end(d); });
}).listen(0);
const port = srv.address().port;
const S = JSON.parse(fs.readFileSync(path.join(root, fs.existsSync(path.join(root, 'data/scene.json')) ? 'data/scene.json' : 'scene.json')));

const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const p = await b.newPage({ viewport: { width: 1400, height: 860 } });
p.setDefaultTimeout(20000); const SHOT = { timeout: 30000 };
const errors = [];
p.on('pageerror', (e) => errors.push(e.message));
p.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
await p.addInitScript((ref) => { if (!localStorage.getItem('__seeded')) { localStorage.setItem('finca3d.onb.v1', JSON.stringify({ refs: [ref], done: true })); localStorage.setItem('finca3d.v11.guia', JSON.stringify({ skip: [], ok: [], off: false, min: false })); localStorage.setItem('__seeded', '1'); } }, S.target);
await p.goto(`http://localhost:${port}/`);
await p.waitForFunction(() => window.__f3d, null, { timeout: 60000 });
await p.waitForTimeout(3500);
await p.screenshot({ path: `${shots}-1-inici.png`, ...SHOT });

const results = [];
// quants elements vigents d'un tipus hi ha desats (model nou o claus del prototip)
const countKind = (k) => p.evaluate((k) => { const d = localStorage.getItem('appcamp.finca.v1'); if (d) return JSON.parse(d).entities.filter((e) => e.kind === k && !e.time.validTo).length;
  const old = { zona: 'finca3d.v5.zonesl', marca: 'finca3d.v11.marcas', muro: 'finca3d.v5.murs' }[k]; return JSON.parse(localStorage.getItem(old) || '[]').length; }, k);
const check = async (name, fn) => { try { const ok = await fn(); results.push([ok ? 'OK ' : 'FALLA', name]); } catch (e) { results.push(['FALLA', name + ' · ' + e.message.split('\n')[0]]); } };
const visible = (sel) => p.locator(sel).isVisible();
const tile = (st) => p.locator(`#tl .tile[data-st="${st}"]`);

// 1-2. Zona de cultivo → Árbol individual → Lugar (abans el panell desapareixia) → Agua
await p.click('.db[data-m="z"]');
await tile(5).click(); await p.waitForTimeout(300);
await p.click('#cArb'); await p.waitForTimeout(300);
await check('Árbol individual obre el panell', () => visible('#kpanel'));
// posa un olivera abans de canviar d'eina (com a la prova llarga on es va veure l'error)
await check('Posar un árbol', async () => { await p.fill('#kQ', 'Olivo'); await p.press('#kQ', 'Enter'); await p.mouse.click(700, 430); await p.waitForTimeout(500); return (await countKind('marca')) >= 1; });
await check('De Árbol individual a Lugar: panell visible', async () => { await tile(7).click(); await p.waitForTimeout(300); await p.screenshot({ path: `${shots}-2-lugar.png`, ...SHOT }); return (await visible('#kpanel')) && (await visible('#tray')); });
await check('Després, Agua: panell visible', async () => { await tile(8).click(); await p.waitForTimeout(300); return visible('#apanel'); });
// cada bloc comença amb la pàgina recarregada (el que s'ha desat es conserva)
const fresh = async () => { await p.reload(); await p.waitForFunction(() => window.__f3d, null, { timeout: 60000 }); await p.waitForTimeout(2500); await p.click('.db[data-m="z"]'); };
await fresh(); await tile(8).click(); await p.waitForTimeout(200);
// 3. sortir de l'eina: Esc, tornar a tocar, ×
await p.keyboard.press('Escape'); await p.waitForTimeout(200);
await check('Esc tanca l\'eina (Agua)', async () => !(await p.evaluate(() => window.__f3d.st().sess)));
await fresh(); await tile(7).click(); await p.waitForTimeout(200); await tile(7).click(); await p.waitForTimeout(200);
await check('Tornar a tocar l\'eina la tanca', async () => !(await p.evaluate(() => window.__f3d.st().sess)));
await fresh(); await tile(5).click(); await p.waitForTimeout(200); await p.click('#cpanel .pX'); await p.waitForTimeout(200);
await check('La × tanca l\'eina', async () => !(await p.evaluate(() => window.__f3d.st().sess)));
// 4. dibuixar una zona de cultiu i desfer
await fresh(); await tile(5).click(); await p.waitForTimeout(200);
for (const [x, y] of [[640, 380], [760, 380], [760, 480], [640, 480]]) { await p.mouse.click(x, y); await p.waitForTimeout(120); }
await p.mouse.click(640, 380); await p.waitForTimeout(600);
await p.keyboard.press('Escape'); await p.waitForTimeout(300);
const nz = await countKind('zona');
await p.screenshot({ path: `${shots}-3-zona.png`, ...SHOT });
await check('Zona dibuixada i desada al model (' + nz + ')', () => nz >= 1);
await p.keyboard.press('Escape'); await p.waitForTimeout(500);
await check('Eina tancada', async () => !(await p.evaluate(() => window.__f3d.st().sess)));
await p.click('#gUndo', { force: true }); await p.waitForTimeout(800);
const nz2 = await countKind('zona');
await check('Desfer treu la zona (' + nz2 + ')', () => nz2 === nz - 1);
await p.click('#gRedo', { force: true }); await p.waitForTimeout(800);
await check('Refer la torna a posar', async () => (await countKind('zona')) === nz);
// 5. Guardar (mode joc) i tornar a Editar
await check('Guardar posa el mode joc', async () => { await p.click('#modeSave'); await p.waitForTimeout(1500); await p.screenshot({ path: `${shots}-4-guardar.png`, ...SHOT }); return p.evaluate(() => document.body.classList.contains('playmode')); });
await check('Editar torna a l\'editor', async () => { await p.click('#modeEdit'); await p.waitForTimeout(500); return p.evaluate(() => !document.body.classList.contains('playmode')); });
await p.reload(); await p.waitForFunction(() => window.__f3d, null, { timeout: 60000 }); await p.waitForTimeout(1500);
await check('Després de recarregar, la zona hi és', () => p.evaluate(() => [...document.querySelectorAll('.lab')].some((l) => /Huerto/.test(l.textContent))));
// 6. eines de Terreno: s'obren i es tanquen; una línia de bancal es desa
const openT = async (st) => { if (!(await tile(st).isVisible())) await p.click('.db[data-m="t"]'); await tile(st).click(); await p.waitForTimeout(500); return p.evaluate(() => window.__f3d.st()); };
for (const [st, nom] of [[1, 'Límite'], [3, 'Camino'], [4, 'Modelar']]) {
  await check(`Terreno › ${nom} s'obre i es tanca`, async () => { const a = await openT(st); await p.keyboard.press('Escape'); await p.waitForTimeout(400); const b = await p.evaluate(() => window.__f3d.st()); if (b.sess) { await p.keyboard.press('Escape'); await p.waitForTimeout(300); } return a.sess && !(await p.evaluate(() => window.__f3d.st().sess)); });
}
await check('Terreno › Bancales: una línia que no tanca cap bancal no es desa', async () => {
  const n0 = await countKind('muro'); await openT(2);
  for (const [x, y] of [[560, 300], [700, 420], [860, 520]]) { await p.mouse.click(x, y); await p.waitForTimeout(150); }
  await p.keyboard.press('Enter'); await p.waitForTimeout(800);
  await p.click('#wSave'); await p.waitForTimeout(1500);   // Bancales és una eina amb Guardar/Cancelar
  await p.screenshot({ path: `${shots}-5-bancal.png`, ...SHOT });
  return (await countKind('muro')) === n0;   // des de la tanda 2, un mur ha d'anar d'una vora a una altra
});
await check('Reinici amb dades desades (amb una casa): la finca es torna a construir', async () => {
  await p.click('.db[data-m="z"]'); await tile(7).click(); await p.waitForTimeout(300); await p.fill('#kQ', 'Casa'); await p.press('#kQ', 'Enter'); await p.mouse.click(760, 470); await p.waitForTimeout(600);
  await p.keyboard.press('Escape'); await p.waitForTimeout(400); if ((await p.evaluate(() => window.__f3d.marksInScene().marks)) < 1) return false;
  await p.reload(); await p.waitForTimeout(20000); const t = await p.evaluate(() => document.getElementById('loadmsg')?.textContent || ''); if (t) console.log('loadmsg:', t); return !t; });
await check('Sense errors a la consola', () => errors.length === 0);

console.log(results.map((r) => r.join('  ')).join('\n'));
if (errors.length) console.log('Errors:', errors.slice(0, 5));
await b.close(); srv.close();
process.exit(results.some((r) => r[0] === 'FALLA') ? 1 : 0);
