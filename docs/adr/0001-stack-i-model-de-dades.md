# ADR 0001 · Stack i model de dades

- **Estat:** acceptat (10/12/2026), pendent de confirmació de la Juli a la revisió del PR
- **Context:** el prototip v13.5 (un sol HTML de 2.700 línies) funciona i agrada. Cal una base que aguanti fins a la fita 1 (28/02/2027) i després, sense reescriure-ho tot.

## Decisió 1 · Stack: TypeScript + Vite + Three.js, sense framework d'interfície

| Opció | Pros | Contres |
|---|---|---|
| **TypeScript + Vite + Three.js (triada)** | El prototip ja és Three.js: la migració és directa. Vite construeix una web estàtica que es pot obrir a qualsevol lloc. TypeScript avisa dels errors abans de provar. | La interfície es fa a mà (HTML + CSS), com ara. |
| React + react-three-fiber | Ecosistema gran | Caldria reescriure tot l'editor: perdríem la paritat i setmanes. |
| Seguir amb un sol HTML | Zero canvis | Impossible de mantenir i provar; ja tenia eines embolcallades 3–5 vegades. |

- Three.js **r170** fix (el mateix que el prototip) per no canviar l'aspecte. Pujar de versió serà un canvi a part.
- Llicències: Three.js (MIT), polygon-clipping (MIT). Cap dependència copyleft.
- **Estratègia de migració («figuera estranguladora»):** l'editor entra al repo com a `src/editor/editor.js` (mateix codi, sense tipar) i es va buidant cap a mòduls tipats d'un en un, cada pas amb la prova de navegador `e2e/smoke.mjs`. El que és nou (model, desat, història, eines) ja neix tipat.

## Decisió 2 · Model de dades espacial i temporal

Un sol **document de la finca** (JSON versionat, `schema: 1`) desat al navegador (`localStorage`, clau `appcamp.finca.v1`). Cada element és una **entitat** amb ubicació i línia de temps.

```mermaid
classDiagram
  class FincaDoc {
    schema = 1
    name
    origin: EPSG 25831 (privat)
    entities: Entity[]
    prefs: preferències de la UI
  }
  class Entity {
    id
    kind: limite | muro | bancal | camino | zona | parada | marca | modelado
    geom: Point | LineString | Polygon (metres locals)
    data: atributs propis del tipus
    time: Timeline
    log?: LogEvent[]
  }
  class Timeline {
    createdAt
    updatedAt
    validFrom
    validTo (null = vigent)
  }
  FincaDoc "1" --> "*" Entity
  Entity --> Timeline
```

- **Passat, present, futur:** res no s'esborra; quan un element canvia o es treu, la versió antiga es tanca amb `validTo` (i l'id passa a `id@data`). `validFrom` en el futur = planificat. `query(doc, tipus, data)` respon «què hi havia (o hi haurà) aquell dia».
- **Fusió de canvis seguits:** si un element s'havia tocat fa menys de 10 minuts, el canvi nou se suma a l'anterior (arrossegar punts no omple la història). Esborrar una cosa acabada de crear la treu del tot.
- **Coordenades:** metres locals respecte al centre de l'escena (x = est, z = sud), com el prototip. `origin` guarda el centre en EPSG:25831 per poder exportar a SIG més endavant. És dada privada.
- **Preferències** (capes, vista, guia, aspecte…) van a `prefs`: no són dades de la finca i no tenen història.
- **Pont amb l'editor:** l'editor encara treballa amb llistes (com el prototip). `src/model/legacy.ts` tradueix cada llista a entitats i al revés. Quan un mòdul es reescrigui, parlarà directament amb el model.
- **Desfer/refer:** instantànies del model (15 passos), no de claus soltes.
- **Exportació:** el mateix document en JSON (Ajustes › Descargar). S'importa el format nou i el «Copiar mis datos» del prototip.

```mermaid
flowchart LR
  UI[Editor 3D<br/>src/editor] -- load/store --> ST[FincaStore<br/>src/storage]
  ST -- entitats --> M[Model<br/>src/model]
  ST -- JSON --> LS[(localStorage<br/>del navegador)]
  M -- exportJSON --> F[Fitxer .json]
  UI -- obrir/tancar --> T[ToolManager<br/>src/core/tools]
  UI -- instantànies --> H[History<br/>src/core/history]
```

## Conseqüències

- Les dades viuen en un sol navegador fins que hi hagi sincronització (fita 2). **Risc:** si s'esborren les dades del navegador, es perd la finca → cal exportar sovint (botó a Ajustes) fins aleshores.
- `localStorage` té un límit d'uns 5 MB: suficient per a la finca i anys d'història de canvis, no per a fotos (aniran a IndexedDB o al servidor).
- Les dades reals de la finca (relleu, foto, parcel·les) **no** són al repo (`public/data/` és a `.gitignore`), perquè contenen la ubicació.
