# App del camp

Bessó digital de la finca: el que hi ha (mapa 3D), el que s'hi ha fet (registre) i el que s'hi farà (pla).
Estat, decisions i propera tasca: [`docs/ESTAT.md`](docs/ESTAT.md). Decisions difícils de desfer: [`docs/adr/`](docs/adr/).

## Com provar-la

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

## Estructura

```
src/
  main.ts            arrencada
  editor/            editor 3D portat del prototip v13.5 (es va partint en mòduls)
  core/tools.ts      sistema únic d'eines (una eina activa, una sola sortida)
  core/history.ts    desfer / refer
  model/             model de dades espacial i temporal, exportació JSON
  storage/store.ts   desat local (un sol document versionat)
  geo/geom.ts        geometria plana
tests/               proves (Vitest)
e2e/smoke.mjs        prova de fum en navegador (Playwright)
```

Textos de la interfície: en castellà, preparats per al català (vegeu `docs/ESTAT.md`).
