# Estat del projecte

_Actualitzat: 11/12/2026 · fita 1: 28/02/2027 (el pare crea la seva finca i hi registra la feina cada setmana)._

## Fet
- **Migració del prototip v13.5 al repo** (TypeScript + Vite + Three.js r170). Mateix aspecte i mateixos fluxos.
- **Model de dades espacial i temporal** (`src/model/`): cada element té ubicació i línia de temps; res no s'esborra, es retira. Desat en un sol document local versionat (`appcamp.finca.v1`). Vegeu l'[ADR 0001](adr/0001-stack-i-model-de-dades.md).
- **Un sol sistema d'eines** (`src/core/tools.ts`): s'han eliminat les 3–5 capes embolcallades de `startSession`, `endSession`, `setDock`, `renderGuide`, `delItem`, `qdHandles`, `qdReset` i `previewLine`. Cada una té ara una sola definició i totes les sortides de l'eina passen per `tools.exit()`.
- **Desfer/refer** sobre instantànies del model (15 passos). Arreglat de pas: després de desfer, les parades d'hort quedaven sense desar.
- **Exportació i importació JSON** (Ajustes): copiar, descarregar i importar. S'importa també el «Copiar mis datos» del prototip, i les dades del prototip del mateix navegador es migren soles.
- **Proves:** 14 proves del model, del desat i de l'exportació (`npm test`); prova de fum en navegador (`npm run smoke`) amb 15 comprovacions de fluxos de l'editor, passada també contra el prototip per comparar.
- **Editor partit en mòduls** (PR 2): `src/editor/editor.js` (2.200 línies) → 32 mòduls per eina i per peça (`eines/`, `escena/`, `terreny/`, `ui/`), sense cap canvi visible. Comparteixen l'estat `E`; cada mòdul declara els seus passos d'arrencada amb el número d'ordre original, i així s'executen exactament com al prototip.
- **Git ordenat:** convenció de branques i PRs petits, plantilla de PR, revisió automàtica (tipus + proves + build) a cada PR. Vegeu «Com treballem» al README.
- Privacitat: les dades reals de la finca (relleu, foto, parcel·les i partides) són fora del repo (`public/data/` a `.gitignore`).

- **Usabilitat de l'editor (PR 3, tandes 1–D, 10/12):** × i clic-fora als desplegables, Capas amb filtres i seccions plegables, Ayuda per apartats i missatge central de controls, fitxes de bancal/lloc, panell flotant «Editar suelo y muros», murs només tancats, modes clar/fosc corregits, guia que deixa acabar saltant passos (+ pas opcional «Retocar el terreno»), casa editable amb un clic, riu/síquia visibles mentre s'estiren. Detall a `guia-prova/notes-juli-10-12.md` (fora del repo).

- **Tandes E i F (PR 4, 11/12):** síquia/riu amb botó «Terminar», planta individual (herbacis), talud per defecte als bancals nous, pop-up de murs la 1a vegada (i a Ayuda), controls a pantalla gran, ✥ per secció (cultiu / lloc / aigua) i per moure una zona sencera, noms que segueixen l'element en moure'l, Ayuda plegada.

## Errors coneguts del prototip
| # | Error | Estat |
|---|---|---|
| — | **Botó «Guardar» de dalt no feia res**: tenia el mateix id que el «Guardar» del panell Modelar i es trepitjaven (el de Modelar passava a canviar de mode). | **Arreglat** (trobat a la migració) |
| 1–2 | Panell «Lugar»/«Agua» desapareix després d'«Árbol individual» | **No reproduït** ni al prototip ni al repo amb la prova automàtica (Árbol individual → posar olivera → Lugar → Agua). Afegida una protecció: a la safata només hi pot haver un panell. A VERIFICAR en navegador real. |
| 3 | Eina enganxada | No reproduït. Ara totes les sortides passen per un sol camí. A VERIFICAR. |
| 4 | 404 en carregar | Era la icona de la pestanya; ara n'hi ha una. A VERIFICAR. |
| 5 | Animació final a batzegades | Només es pot jutjar en un ordinador real. A VERIFICAR. |
| — | **Es trencava en recarregar amb un edifici desat** («reading 'Casa'»): s'intentava dibuixar abans de tenir els estils. | **Arreglat** (la prova de fum ara posa una casa i recarrega). |
| — | Murs de pedra amb imperfeccions als cantons/transicions | Base del mur més profunda (menys buits). **A VERIFICAR** amb captura de prop; pot caldre refer la malla. |
| — | Botó «Esborra-ho tot» en català enmig de la UI en castellà | Arreglat («Borrarlo todo»). |

## Decisions
- Stack i model de dades: [ADR 0001](adr/0001-stack-i-model-de-dades.md).
- Migració per passos («figuera estranguladora»): primer el codi tal qual al repo (PR 1), després partit en mòduls sense canviar res (PR 2), després tipat mòdul a mòdul. Fer-ho tot de cop hauria posat en risc la paritat que la Juli ja ha aprovat.
- Partició feta amb una transformació automàtica del codi (anàlisi d'àmbits): cap línia de lògica reescrita a mà, per no introduir errors.
- Per provar: la versió publicada com a artifact privat de Claude (gratis, amb el pla actual). GitHub Pages descartat: amb repo privat cal pla de pagament i la web seria pública (ubicació de la finca).
- Three.js es queda a r170 (el del prototip). camera-controls, three-mesh-bvh, N8AO i els models CC0 encara **no** s'han fet servir: primer paritat.

## Pendent
1. **Tipar els mòduls de l'editor** i reduir l'estat compartit `E` (cada eina amb el seu propi estat i una interfície clara). Ordre proposat: marques (Lugar/Árbol/Agua) → zones → camins → bancals → límit → modelar, cada pas amb la prova de fum.
2. **Textos:** ara són dins del codi, en castellà. En partir cada mòdul, passen a `src/i18n/es.ts` (i `ca.ts` quan toqui).
3. Errors 1–5: provar-los en un navegador real (Mac del pare, Android de la Juli, iPhone).
4. Millores ja demanades (de `prova-3d/pendents-migracio.md`): escales, Kily i animació final (part 2), dibuixos dels llocs, vores de bancal clicables en tàctil, mòbil, accessibilitat.
5. Gestió de l'hort al mode «Guardar» (el bloc següent cap a la fita 1).

## Pendent (11/12, per ordre de valor)
1. **Murs/talús amb desnivells grans** (talls i «variacions rares»): causa probable a `terreny/fi.js` (talús només 7 m i bancals que es retallen entre ells). Patch sense verificar a `recerca/talud-proposta.diff` (fora del repo). Cal un cas de prova controlat.
2. Benvinguda nova, nom de finca gran i editable, missatge «ara comença la gestió».
3. Mode Juego net (sense flors ni arbrets dins el límit).
4. Camí, escales, animació final, pins i colors de la guia. Backlog: vídeo/Kily, finca sense Catastro, enllaç Google Maps, «Entrar al huerto».
5. No provat en mòbil.

## Propera tasca
Prova de la Juli i del seu pare al Mac amb la versió publicada; recollir què falla. Després, començar a partir l'editor (pendent 1) o la gestió de l'hort, segons el que digui la prova.

## Riscos
- **Pèrdua de dades:** tot viu en un navegador. Fins que hi hagi sincronització, cal **descarregar el JSON sovint** (Ajustes › Descargar mis datos).
- Els mòduls de l'editor encara no tenen tipus i comparteixen molt estat (`E`): un canvi en una eina pot afectar-ne una altra. Mitigació: prova de fum a cada PR i tipar-los un a un.
- La prova automàtica usa un navegador sense targeta gràfica: no veu rendiment ni tacte. Cal prova en aparells reals.
- Les dades de prova (relleu, foto) són de la zona de prova de 600 × 600 m; l'app real necessitarà un servidor per consultar Catastro i IGN.


## 11/12 (tarda) · Tanda d'aspecte, part 1 (PR #4, sense publicar a l'artefacte)
- Benvinguda amb imatge aèria 3D real (`public/data/hero.jpg`, fora del repo; si falta, torna al dibuix SVG).
- Nom de finca gran i editable (a dalt a l'esquerra) + missatge final «ahora empieza la gestión».
- Arbres de decorat: dins del límit només desapareixen quan s'edita el límit (decisió de Juli).
- Animació final sense flors: els espais (zones) apareixen un a un i després la resta.
- Camí amb ombra, vora i firme; escales de pedra (graó clar, contrapetjada fosca); guia amb colors per estat i secció.
- Pendent: mode Juego net (parcel·la sense petits arbres), murs/talús (veure editor-murs-terreny), validació visual de Juli de camí/escales.

## 11/12 · Murs i talús: arreglat el problema de fons (PR #4)
- Causa: cada bancal aplicava el seu talús per separat, en ordre, retallant el veí; la línia compartida acabava amb l'alçada del de baix i el de dalt a 0,5 m → un penya-segat que el terreny pinta de pedra. A més, el talús s'aturava a 7 m i la malla fina només tenia 8 m de marge fora de la finca.
- Solució: un sol càlcul d'**envolupant** per a tota la finca (`talEnvelope` a `src/editor/terreny/fi.js`). La línia dibuixada és la vora de dalt; el talús (1:1,5) ocupa el bancal de baix; el terreny natural es retalla i s'omple. No depèn de l'ordre. Marge de la malla fina: 30 m, amb transició suau al terreny real.
- Conseqüència a explicar: amb desnivells grans el talús «es menja» part del bancal de baix (7 m → 10,5 m de talús). Per a desnivells grans, el mur de pedra no ocupa espai.
- Talussos i vessants es pinten d'un verd més groguenc en mode Juego perquè es llegeixin els bancals.
- Verificat amb un cas controlat (7 i 13 m) i captures; no verificat amb la finca real de Juli ni en mòbil.

## 11/12 (vespre) · Modes, murs automàtics i ajustos (PR #4)
- **Modo rápido / Modo flexible** a la benvinguda: només canvia la guia (rápido = límit, bancals i zones de cultiu; flexible = tot). Es pot canviar a Ayuda. Guardat a `E.G.mode`.
- **Mur o talús automàtic** (`E.autoTal`): talús si el desnivell de la vora és ≤ 1,5 m, mur de pedra si és més gran; cada bancal pot passar a manual (Todo muro / Todo talud) i es pot tocar una vora concreta.
- Ajustes: «Borrar todo lo dibujado» (manté la finca triada i torna a la benvinguda) i «Reiniciar demo» (abans «Volver a empezar»). Agua: botó «Regadío (próximamente)». Lugares: placeholder amb exemples.
- Checklist per a testers: `/mnt/project-files/proves/checklist-tester.md` (no és al repo).
- Pendent de verificar: mode rápido amb una finca real de principi a fi, mòbil real.
- 11/12 (nit): «Juego» s'anomena ara **«Mi finca»** (decisió de Juli). Botó **«Gestión»** a la barra de dalt: obre una vista prèvia inventada i desenfocada d'un dashboard (tasques, cultius per mes, aigua, calendari) amb «Próximamente»; la finca es veu en un recuadre amb captura del 3D. Barra Editar/Guardar/Gestión/He terminado arreglada al mòbil (a baix, sobre el dock).
- 11/12 (tarda): els arbres de decorat ja no surten dins del límit des del principi; el camí té una cinta de terra a sobre (visible també en costes); en acabar la guia surt el botó «Empieza a gestionar ya» (obre la vista prèvia de Gestión). Demo empaquetada a `/mnt/project-files/publicar/finca-demo.zip` (porta dades reals; fora del repo) per penjar-la a Netlify Drop (sense registre a Claude). Pendent de Juli: validar que el camí es veu al seu cas.
- 11/12 (final): **Gestión** ara és al costat del nom de la finca (només apareix quan ja té nom); la barra de dalt queda Editar · Guardar, i «He terminado» desapareix un cop nomenada. Editar un mur sol només canvia el tros recte (no tot el bancal). Després d'«Ajustar el límit» i Guardar, surt la benvinguda amb els dos modes. Prova automàtica 20/20; mòbil revisat amb captura.
- 11/12 (final 2): les ratlles «fora del Catastro» només es veuen mentre edites el límit; en guardar o cancel·lar desapareixen.


## 11/12 (nit) · Full de ruta fins a l'app completa validat (pendent d'aprovació)
- Revisió crítica del recorregut 4 etapes fins al 31/12/2027: [FULL-DE-RUTA.md](FULL-DE-RUTA.md). Veredicte: ordre i ritme correctes, 4 forats amb ajust proposat (**pendents d'aprovació de la Juli**): (1) «any contra any» i «fa un any avui» necessiten l'històric 2025-26; (2) balanç de collita a revisar el 31/01/2028; (3) descobrir l'hort ja al gener; (4) fer opcional/mínima la lupa 3D (les oliveres del sogre queden fora, decidit per la Juli).
- A verificar: Hostinger Node.js/MySQL, persistència a l'iPhone, renovació Hostinger 17/11/2027, crèdits de Claude, i que el pare vulgui apuntar al mòbil.
