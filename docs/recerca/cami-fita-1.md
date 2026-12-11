# Camí fins a la fita 1 (28/02/2027)
_Proposta de l'11/12/2026 · Fil «Replantejar el camí de l'app» · Estat: **pendent d'aprovació de la Juli**._
Base: la visió de la Juli d'aquest dia i els reculls [hort i finca](inspiracio-apps-hort-finca.md) i [altres sectors](inspiracio-apps-altres-sectors.md).

## 1. La visió en dues escenes
**El dilluns del pare (al Mac)**
1. **Repassa** la setmana: què va fer, la pluja i les gelades, què va anar bé o malament.
2. **Actualitza**: marca com a fet, afegeix notes i fotos (les fotos, sovint des de l'iPhone).
3. **Mira què toca** i **el temps que farà** (p. ex. «dijous gelada: protegeix els bancals 2 i 5»).
4. **Adapta el pla** si les condicions han canviat.
5. Busca idees (al principi, suggeriments de l'app; més endavant, altres finques).

**El final de temporada**
- Un recull ordenat de tot el que ha fet, per compartir-lo i per **plantejar la temporada següent** amb canvis.
- Saber **què ha funcionat**: rotacions, configuració dels bancals, arbres (tapar la fruita, empelts, si aguanta), també per a arbres i plantes individuals.

## 2. Què entra a la fita 1 i què no
| Entra (imprescindible) | Després de la fita |
|---|---|
| Plantacions: cultiu, varietat, bancal, dates, marc | Tafanejar altres finques (compartir) |
| Registre únic: *pla* (pendent) i *fet*, amb notes i fotos | Resum de l'any bonic i compartible |
| Línia de temps per bancal (el seu Excel, però amb dades) | Gràfics de comparació d'anys |
| Tasques de la setmana generades del pla + tasques que es repeteixen («cada 4 dies des de l'últim reg») | Comparar proves automàticament («la ziga-zaga va donar +20 %») |
| Temps: previsió i històric de la finca | Sankey de l'aigua, plaques solars |
| Avís de rotació per família i «què es pot sembrar aquest mes» | Avisos al mòbil (push) |
| Fitxa i registres d'arbres i plantes individuals | Models 3D nous i millores de l'editor |
| Marca «prova» + valoració 1-5 o kg (recollir dades per comparar després) | |
| **Servidor**: comptes (pare i parella), sincronització Mac ↔ iPhone, còpies comprovades | |
| Importar l'Excel del pare (història del 2026) | |

## 3. La decisió tècnica gran: on es guarden les dades
Avui tot viu en un navegador (ADR 0001). Dos usuaris i dos aparells **necessiten un servidor**. Preus consultats l'11/12/2026:

| Opció | Cost | Pros | Contres |
|---|---|---|---|
| **A. PocketBase** (codi obert, MIT) en un servidor petit (p. ex. Hostinger VPS) | VM 1: 4,99 $/mes amb 24 mesos pagats per avançat (119,76 $), renovació 9,99 $/mes. Còpia setmanal automàtica inclosa. [font](https://www.hostinger.com/vps/docker/pocketbase) | Dades i fotos al mateix lloc; còpia = copiar una carpeta; no es pausa; sense dependència d'una empresa; servidor a Europa. | Cal mantenir el servidor (actualitzacions). Pagament per avançat. |
| **B. Firebase** (Google), pla Spark | 0 € sense targeta; si passes la quota, s'atura fins al mes següent (no cobra). 20.000 escriptures i 50.000 lectures al dia. [font](https://firebase.google.com/docs/projects/billing/firebase-pricing-plans) | Gratis; sincronització i mode sense cobertura ja fets (menys codi). | Propietari (Google). **A VERIFICAR:** si les fotos (Cloud Storage) es poden fer servir sense el pla de pagament Blaze. Les còpies automàtiques demanen Blaze: les farem nosaltres. |
| **C. Supabase** | Gratis: es **pausa després d'1 setmana sense ús** i sense còpies. Pro: 25 $/mes (còpies diàries). [font](https://supabase.com/pricing) | Base de dades SQL estàndard. | Una setmana de vacances del pare = app pausada. Pro és car per a un sol usuari. |

| **D. El pla Business de Hostinger que la Juli ja paga** (afegit l'11/12, vespre): una petita API en Node.js + base de dades MySQL de Hostinger | **0 € més** (el pla ja està pagat fins al 17/11/2027) | Els plans web de Hostinger, Business inclòs, admeten apps Node.js, es despleguen des de GitHub a cada canvi i es connecten a MySQL de Hostinger. [font](https://www.hostinger.com/support/how-to-deploy-a-nodejs-website-in-hostinger/) Mateix lloc per a l'app, les dades i les fotos. | **A VERIFICAR:** límits de Node.js del pla (processos, memòria), espai per a fotos i si les còpies són diàries. Allotjament compartit: pot reiniciar l'app; el nostre disseny (desar en local i reenviar) ho aguanta. |

**Recomanació (actualitzada): D**, perquè ja està pagat i fa el mateix que A. Primer, una prova d'1 dia: desplegar una API mínima des del repo, desar i llegir un registre i una foto, i comprovar una còpia. Si falla, **A (PocketBase)**. Es decideix amb un ADR (0002) i una prova d'1-2 dies abans de programar. **El pagament l'aprova la Juli.**

Temps: Open-Meteo, gratis per a ús no comercial (10.000 crides al dia, cal citar-lo, CC BY 4.0). [font](https://open-meteo.com/en/pricing) Si algun dia l'app es fa comercial, caldrà un pla de pagament.

## 4. Calendari proposat
| Setmanes | Què | Qui prova |
|---|---|---|
| **14-20/12** | ADR 0002 (servidor) i prova curta. **Maqueta clicable** del dilluns i de la línia de temps per bancal, per validar-la amb el pare **abans de programar**. Demanar-li l'Excel. Revisió de l'abast el 16/12. | Juli + pare (maqueta) |
| **21/12-3/1** (Nadal, ritme baix) | Model de registres i plantacions (amb proves) i catàleg de cultius amb famílies. Servidor muntat amb comptes i còpia comprovada. | — |
| **4-17/1** | Pantalla de l'hort: línia de temps per bancal i planificar la temporada 2027. Registrar al PC (fet, notes, fotos). Importar l'Excel. | Juli |
| **18-24/1** | El dilluns: repàs, què toca (tasques generades i recurrents), temps, avís de rotació. | Juli |
| **25-31/1** | Arbres i plantes individuals; fotos des de l'iPhone. **El pare comença amb dades reals.** | Pare |
| **1-21/2** | Ús real cada setmana; arreglar el que digui el pare; exportació CSV; comprovar una restauració de còpia. | Pare + parella |
| **22-28/2** | **Fita 1:** 3-4 setmanes seguides de registres reals. Pre-mortem de la fita 2. | Pare |

Marge: unes 11 setmanes, Nadal pel mig. Si es retarda, es retalla per aquest ordre: proves/valoració → plantes individuals → importar l'Excel (es pot fer a mà). **No** es retalla: registrar, línia de temps, servidor i còpies.

## 5. Pre-mortem: «és 28/02 i el pare no registra cada setmana». Per què?
1. **Hem seguit polint l'editor 3D.** → Editor congelat fins a la fita, excepte errors que bloquegin el pare.
2. **Registrar és més lent que l'Excel.** → Maqueta validada pel pare abans de programar; objectiu: una feina en menys de 30 segons.
3. **Es perden dades** (servidor o sincronització). → Còpies automàtiques + exportació; una restauració provada abans que el pare hi posi dades reals.
4. **L'iPhone dona problemes** (fotos, web app). → Provar-ho a l'iPhone real a la setmana del 25/01, no al final.
5. **Massa funcions** abans de l'essencial. → Aquesta taula d'«entra / després» és el límit.
6. **El pare no s'hi reconeix** (no és com treballa). → Ell prova cada pas; les seves proves manen.

## 6. Què cal de la Juli
1. Aprovar (o corregir) aquest camí.
2. Triar el servidor (A, B o C), amb el cost a la vista.
3. Aconseguir l'Excel del pare (o una foto de com és) i la seva llista de feines habituals.
