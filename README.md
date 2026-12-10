# App del camp

Bessó digital de la finca: el que hi ha (mapa 3D), el que s'hi ha fet (registre) i el que s'hi farà (pla).
Estat, decisions i propera tasca: [`docs/ESTAT.md`](docs/ESTAT.md). Decisions difícils de desfer: [`docs/adr/`](docs/adr/).

## Com provar-la

**Sense instal·lar res:** la versió publicada (privada) és a https://claude.ai/artifact/TXhPvMnEEaYKz6MkyFpu9p. GitHub guarda el codi però no l'executa.

Per programar-hi:

```bash
npm install
npm run dev        # obre http://localhost:5173
npm test           # proves del model de dades i de l'exportació
npm run build      # web estàtica a dist/ (es pot obrir des de qualsevol allotjament)
npm run smoke      # prova en navegador dels fluxos de l'editor (cal Playwright instal·lat)
```

**Dades de la finca:** el relleu, la foto i les parcel·les contenen la ubicació real i **no** són al repo.
Copia'ls a `public/data/` abans de començar: `scene.json`, `ortho.jpg`, `ctx.jpg` i `partidas.json`
(són a la carpeta del projecte: `prova-3d/web13/` i `prova-3d/dades/partidas.json`).

## Com treballem

Pensat perquè qualsevol (també qui no programa) pugui seguir què passa.

1. **`main` és la versió bona.** Només hi entra codi a través d'un PR que la Juli aprova. Ningú hi escriu directament.
2. **Una tasca = una branca = un PR petit.** Branques amb nom que digui què fan: `claude/<tasca>` (fetes per Claude) o `juli/<tasca>`. Un PR fa una sola cosa i es pot revisar en 10 minuts.
3. **Cada PR passa la revisió automàtica** (GitHub Actions, pestanya *Checks*): comprova els tipus, les proves i que la web es construeix. Si surt en vermell, no es fusiona.
4. **Cada PR explica, en català i sense argot:** què canvia, com s'ha provat i què queda pendent (la plantilla ja ho demana).
5. **Per provar-ho no cal instal·lar res:** cada PR que canvia l'app porta l'enllaç a la versió publicada (artifact privat de Claude). Al final de cada tasca s'actualitza `docs/ESTAT.md`.
6. **Decisions difícils de desfer** (stack, model de dades, sincronització, llicències): un ADR curt a `docs/adr/`.
7. **Dades de la finca fora del repo:** la ubicació no es puja mai (`public/data/` és a `.gitignore`).

## Estructura

```
src/
  main.ts            arrencada
  editor/            editor 3D: editor.js arrenca; comu.js peces comunes
    eines/           una eina per fitxer: limit, bancals, camins, zones, marques (llocs, arbres, aigua),
                     parades, modelar, borrar, desfer, sistema (obrir/tancar eines)
    escena/          base 3D, terreny, càmera, vista, edificis, extres, bucle de dibuix
    terreny/         bancals calculats i terreny fi
    ui/              dock, guia, llegenda, targetes, panells, avisos, etiquetes, punter, mode Editar/Guardar…
  core/tools.ts      sistema únic d'eines (una eina activa, una sola sortida)
  core/history.ts    desfer / refer
  model/             model de dades espacial i temporal, exportació JSON
  storage/store.ts   desat local (un sol document versionat)
  geo/geom.ts        geometria plana
tests/               proves (Vitest)
e2e/smoke.mjs        prova de fum en navegador (Playwright)
```

Textos de la interfície: en castellà, preparats per al català (vegeu `docs/ESTAT.md`).
