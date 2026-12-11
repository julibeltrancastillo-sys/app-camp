# Camí fins a la fita 1 (28/02/2027) · v2
_11/12/2026 (nit) · Fil «Replantejar el camí de l'app» · Estat: **pendent d'aprovació de la Juli**. Substitueix la v1 del mateix dia._
Fonts: visió i esbossos de la Juli (11/12), [idees del pare](https://claude.ai/artifact/SpKtuvbWqr1QeRtqzcaKei) (àudios + 3 fulls, 11/12), [inspiració hort i finca](inspiracio-apps-hort-finca.md), [altres sectors](inspiracio-apps-altres-sectors.md).

## 1. Què hem après avui
- **El pare:** l'editor 3D li encanta, però **el que importa és la gestió**. Proposa començar pels **llenyosos en grup** (oliveres, vinya, ametllers): fitxes, **diari al mòbil** amb operacions prefixades i cost, clima del pluviòmetre i estadístiques del cicle. «No necessites ni el dibuix.» L'hort, després.
- **La Juli:** pantalla de PC per zones (esbós 2 → maqueta V5), amb una **lupa 3D** que fa zoom al que has triat, un comparador i una barra lateral a l'estil Hostinger. Com s'ha de planificar ho decideix el pare.
- **Conclusió:** la fita 1 es redefineix al voltant de les **oliveres** (vegeu el punt 5).

## 2. Una app, dues cares
La mateixa app web, el mateix compte i les mateixes dades. **Pantalles diferents** segons l'aparell.

| | **Mòbil: al camp** | **PC: a casa** |
|---|---|---|
| Per a què | Apuntar en 30 segons el que has fet | Repassar, entendre i preparar |
| Qui | Pare i parella (iPhone) | Pare (Mac) i Juli |
| Pantalles | **Avui** (espai, últim registre, temps) · **Registrar** (operació prefixada, cost, nota, fotos, estat fenològic) · **Pluviòmetre** (litres en un toc) · **Diari** (llista per espai) | **Mi finca** (zones + lupa 3D) · **Fitxa de l'espai** · **Diari** (taula, filtres, editar) · **Estadístiques del cicle** · **Biblioteca** (adobs, tractaments, varietats) · **Editor de la finca** |
| Principi | Botons grans, una mà, res per escriure si no cal | Molta informació, teclat (Cmd+K), comparar |

**Com es fa:** una sola web (PWA) que es pot afegir a la pantalla d'inici de l'iPhone com si fos una app, sense App Store i a cost 0. Si algun dia calen avisos push o una càmera millor, la mateixa web es pot embolicar com a app nativa (Capacitor). Avís: a l'iPhone, una web instal·lada té límits (pot esborrar dades locals si no s'usa i els avisos només funcionen si està instal·lada), i per això les dades viuen al servidor.

## 3. Model de dades (proposta, per a l'ADR 0003)
```mermaid
classDiagram
  class Finca { nom; ubicació privada }
  class Espai { nom; tipus cultiu; nº arbres; marc; data plantació; reg; varietat }
  class Cicle { campanya ex. 2026-27; inici; fi }
  class Operacio { data; tipus prefixat; cost ±€; notes; nota sobre l'anterior; fotos; estat fenològic; quantitat }
  class Producte { tipus adob/tractament; nom; utilitat; dosi; aplicació; termini seguretat }
  class Varietat { nom; aptituds }
  class Clima { data; pluja l; tmax; tmin; font manual/Open-Meteo }
  Finca "1" --> "*" Espai
  Espai "1" --> "*" Cicle
  Cicle "1" --> "*" Operacio
  Operacio "*" --> "0..1" Producte
  Espai "*" --> "0..1" Varietat
  Finca "1" --> "*" Clima
```
- **Espai** = una zona de l'editor (ja existeix). Funciona també **sense mapa**.
- **Operació** = el registre (ADR 0001: línia de temps). Tipus d'operació de les oliveres, del full del pare: reg, poda principal, repàs de poda, tractament, adob, control d'herbes, revisió, recol·lecció, molí, venda, inici de cicle, fi de cicle, alta/baixa.
- **Estat fenològic segons el cultiu** [Agrònom]: l'olivera és perenne i no perd la fulla. Olivera: repòs, brotació, floració, quallat, enverol, collita. Vinya i ametller: amb caiguda de fulla.
- **Molí** [Agrònom]: kg d'oliva, % de rendiment i litres d'oli (respon «quin rendiment vaig tenir»).
- **Tractament** [Agrònom]: a més del que demana ell, el **termini de seguretat** (dies abans de collir).
- **Estadístiques** = sumes per cicle i acumulades: balanç econòmic, dates fenològiques, adobs, tractaments, reg i pluja.

## 4. Arquitectura
Web (TS + Vite, l'actual) → API petita en Node.js + MySQL al **Hostinger Business de la Juli** (0 € més) → fotos al disc del hosting, **sense GPS**. Es desa primer al mòbil i s'envia en tornar la cobertura (la finca té Starlink). Còpia diària + exportació CSV/JSON. **A VERIFICAR** amb una prova d'1 dia (ADR 0002). Si falla: PocketBase en un VPS (4,99 $/mes amb 24 mesos).

## 5. Fita 1, redefinida
**28/02/2027: el pare apunta cada setmana, des del mòbil, la feina de les oliveres (i el pluviòmetre), i al PC veu el balanç del cicle.** Amb dades reals, durant 4 setmanes seguides com a mínim.

| Entra | Després (fita 2 i següents) |
|---|---|
| Espai d'oliveres amb fitxa (funciona sense mapa) | **Hort** (rotació, planificador: el decideix el pare) |
| Diari al mòbil: operació, cost, notes, nota sobre l'anterior, fotos, fenologia | Vinya, ametllers i fruiters (reaprofiten el mateix) |
| Pluviòmetre i Open-Meteo | Arbres i plantes individuals |
| Biblioteca: 3 adobs i 3 tractaments de mostra | Lupa 3D amb cavallons, comparador, comunitat |
| Estadístiques del cicle i exportació CSV | Millores de l'editor (només s'arreglen errors que bloquegin) |
| Servidor, comptes (pare i parella), còpia restaurada | Avisos push |

## 6. Calendari
| Setmanes | Què | Qui prova |
|---|---|---|
| **14-20/12** | **Maqueta clicable del mòbil** (Avui, Registrar, Pluviòmetre) i de la fitxa i les estadístiques al PC. Trucada al pare amb els 5 dubtes. **Prova del servidor** a Hostinger (ADR 0002). ADR 0003 (model). | Pare (maqueta) |
| **21/12-3/1** (Nadal) | Servidor, comptes i còpia. Model i proves. Biblioteca de mostra. | — |
| **4-10/1** | Mòbil: Registrar, Pluviòmetre, fotos sense GPS. | Juli (Android) |
| **11-17/1** | PC: fitxa de l'espai i diari (taula, editar). Instal·lar a l'iPhone. | Juli + parella (iPhone) |
| **18-24/1** | **El pare comença amb les oliveres reals.** | Pare |
| **25/1-7/2** | Estadístiques del cicle, exportació CSV, arreglar el que digui. | Pare |
| **8-21/2** | Ús real. Restaurar una còpia de prova. Si sobra temps, vinya o ametllers. | Pare + parella |
| **22-28/2** | **Fita 1.** Pre-mortem de la fita 2 (l'hort). | Pare |

## 7. Pre-mortem: «és 28/02 i el pare no apunta res». Per què?
1. **Apuntar és més lent que el WhatsApp.** → Maqueta validada per ell; objectiu de menys de 30 s i res per escriure si no cal.
2. **L'iPhone dona problemes** (instal·lació, fotos, sessió). → Provar-ho a l'iPhone real el 11-17/1, no al final.
3. **Es perden dades.** → Servidor + còpia diària + restauració provada abans de les dades reals.
4. **Seguim polint el 3D.** → Editor congelat; la lupa, després de la fita.
5. **No veu el valor** (apunta però no en treu res). → Estadístiques del cicle a final de gener, no al final.
6. **El servidor compartit no aguanta.** → Prova la primera setmana; pla B PocketBase.

## 8. Decisions de la Juli
1. Fita 1 = oliveres (targeta pendent al fil).
2. Prova del servidor al seu Hostinger (cost 0).
3. Trucada amb el pare: els 5 dubtes del document + mòbil o PC per apuntar.
