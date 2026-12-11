# Fita 1 · Oliveres: subobjectius i tasques
_11/12/2026 · Proposta pendent d'aprovació · Fita: **28/02/2027** · Context: [camí v2](cami-fita-1.md), [full de ruta](full-de-ruta.md), [idees del pare](https://claude.ai/artifact/SpKtuvbWqr1QeRtqzcaKei)._

## La teoria, en 6 idees (per entendre el perquè de l'ordre)
1. **MVP (producte mínim viable):** el mínim que ja és útil de veritat. Aquí: apuntar la feina de les oliveres i veure'n el balanç. Tota la resta s'espera.
2. **Descobrir abans de construir:** és molt més barat equivocar-se en una maqueta que en el codi. Primer es parla amb l'usuari i es prova en paper.
3. **Històries d'usuari:** cada funció s'escriu com «Com a pare, vull apuntar els litres del pluviòmetre en un toc, per saber la pluja de l'any». Així no fem res que ningú necessiti.
4. **Talls verticals:** en lloc de fer primer tot el servidor i després tota la pantalla, es fa **una funció sencera de punta a punta** (pantalla + servidor + dades) i es prova. Cada tall ja serveix.
5. **Definició de «fet»:** una tasca només està feta si funciona al mòbil real, es desa al servidor, té proves on importa i la Juli l'ha provada.
6. **Mesurar i iterar:** quan el pare la fa servir, es mira què passa (quants registres, on s'encalla) i s'arregla cada setmana.

## Subobjectius
| # | Subobjectiu | Dates | Llest quan… |
|---|---|---|---|
| 1.1 | **Descobriment:** entendre exactament com treballa | 14-18/12 | Llista d'operacions, adobs i tractaments reals validada pel pare |
| 1.2 | **Disseny (UX):** maqueta clicable mòbil + PC | 14-20/12 | El pare fa 3 tasques a la maqueta sense ajuda |
| 1.3 | **Arquitectura:** servidor i model de dades decidits | 15-22/12 | Prova del Hostinger superada; ADR 0002 i 0003 |
| 1.4 | **Fonaments:** servidor, comptes, model, còpies | 21/12-3/1 | Proves verdes; còpia diària automàtica |
| 1.5 | **Construcció en talls** | 4-17/1 | Talls A-E fets |
| 1.6 | **Llançament al pare** | 18/1 | El pare té l'app a l'iPhone amb el seu espai d'oliveres |
| 1.7 | **Mesurar i iterar** + estadístiques | 18/1-21/2 | Registres cada setmana; tall F fet |
| 1.8 | **Tancament de la fita** | 22-28/2 | Criteris d'èxit complerts |

## Tasques
**1.1 Descobriment**
- Trucada amb el pare: els 5 dubtes del document, mòbil o PC, com apunta avui, què fa servir (pluviòmetre, termòmetre).
- Llista real: operacions, 3 adobs i 3 tractaments que fa servir, varietat d'oliva, espais (quants, noms, nombre d'arbres).
- Escriure 8-10 històries d'usuari i ordenar-les per valor.

**1.2 Disseny**
- Flux del mòbil: Avui → Registrar → Desat (menys de 30 s).
- Maqueta clicable: mòbil (Avui, Registrar, Pluviòmetre, Diari) i PC (fitxa de l'espai, diari, estadístiques).
- Prova amb el pare: 3 tasques cronometrades (apuntar un tractament amb foto, apuntar 25 l de pluja, trobar quan va podar).

**1.3 Arquitectura**
- Prova d'1 dia al Hostinger: API mínima, MySQL, pujar una foto, restaurar una còpia → ADR 0002.
- Model de dades (espai, cicle, operació, producte, varietat, clima) → ADR 0003.
- Seguretat i privacitat: inici de sessió, HTTPS, fotos sense GPS, la ubicació mai pública.

**1.4 Fonaments**
- Servidor en marxa, comptes (pare, parella, Juli).
- Desat local i reenviament quan torna la connexió (amb proves).
- Model i proves; biblioteca amb 3 adobs i 3 tractaments de mostra.
- Còpia diària automàtica i exportació JSON.

**1.5 Construcció (talls verticals)**
- **A** (4-10/1): registrar una operació al mòbil (tipus, data, cost, nota) i veure-la al PC.
- **B** (8-12/1): pluviòmetre en un toc + temperatura d'Open-Meteo.
- **C** (11-17/1): fotos sense GPS + nota sobre l'operació anterior.
- **D** (11-17/1): **crear un espai sense mapa** (formulari: nom, cultiu, nombre d'arbres, marc, plantació, reg, varietat), **també des del mòbil**; fitxa de l'espai, biblioteca i estat fenològic (llista de l'olivera). El mapa 3D és opcional: l'espai s'hi pot situar després.
- **Llistes generals:** operacions, productes i estats amb valors per defecte, botó «+ Otra» per crear-ne de propis, i les bàsiques es poden amagar (no esborrar).
- **E** (15-17/1): instal·lar-la a l'iPhone; proves a l'iPhone i a l'Android reals.

**1.6 Llançament**
- Omplir amb ell l'espai d'oliveres i la fitxa.
- Guia d'una pàgina i 30 minuts d'acompanyament.

**1.7 Mesurar i iterar**
- Cada setmana: quants registres, què ha fallat, què li ha costat → arreglar.
- **F** (25/1-7/2): estadístiques del cicle (balanç econòmic, dates fenològiques, adobs, tractaments, reg, pluja) i exportació CSV.
- Restaurar una còpia de prova.

**1.8 Tancament**
- Comprovar els criteris d'èxit, actualitzar ESTAT i fer el pre-mortem de la fita 2 (l'hort).

## Criteris d'èxit de la fita 1
- [ ] 4 setmanes seguides amb registres reals del pare.
- [ ] Registrar una operació costa menys de 30 segons al mòbil.
- [ ] Al PC es veu el balanç del cicle.
- [ ] S'ha restaurat una còpia de seguretat amb èxit.
- [ ] Les dades s'exporten a CSV.
