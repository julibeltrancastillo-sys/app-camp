# Recorregut complet: d'avui (11/12/2026) a l'app completa (31/12/2027)
_Proposta pendent d'aprovació. Les dates de l'etapa 1 són fermes; la resta és orientativa i es revisa a cada replantejament. Detall de l'etapa 1: [fita-1-tasques.md](fita-1-tasques.md). Etapes: [full-de-ruta.md](full-de-ruta.md)._

## El cicle que es repeteix a cada etapa
Cada etapa segueix els mateixos 7 passos. És el mètode habitual de producte, adaptat a una persona amb 5-10 h a la setmana:

1. **Descobrir:** parlar amb el pare i mirar com ho fa avui.
2. **Dissenyar:** fer una maqueta i provar-la amb ell abans de programar.
3. **Decidir:** si hi ha alguna decisió difícil de desfer, escriure'n l'ADR.
4. **Construir en talls:** cada funció, de punta a punta, i provada en mòbils reals.
5. **Llançar:** el pare la fa servir amb dades reals.
6. **Mesurar i arreglar:** cada setmana.
7. **Replantejar:** retrospectiva (què ha anat bé i què no), pre-mortem de l'etapa següent i revisió del full de ruta.

## El calendari, alineat amb les estacions
**[Agrònom]** Les dates segueixen el calendari del camp: cada funció es prova quan la feina passa de veritat.

```mermaid
gantt
  dateFormat YYYY-MM-DD
  title Recorregut fins a l'app completa
  section Etapa 1 · Oliveres
  Descobrir i dissenyar (maqueta mòbil)   :a1, 2026-12-14, 7d
  Arquitectura i fonaments (Nadal)        :a2, 2026-12-15, 20d
  Construir talls A-E                     :a3, 2027-01-04, 14d
  Pare amb dades reals + tall F           :a4, 2027-01-18, 35d
  Fita 1                                  :milestone, 2027-02-28, 0d
  Replantejament 1                        :r1, 2027-03-01, 7d
  section Etapa 2 · Hort
  Descobrir (el seu Excel, com planifica) :b1, 2027-03-08, 7d
  Diari de l'hort (reaprofita etapa 1)    :b2, 2027-03-15, 21d
  Plantacions de primavera, prova real    :b3, 2027-04-05, 56d
  Planificador (el tria el pare)          :b4, 2027-04-12, 49d
  Fita 2                                  :milestone, 2027-05-31, 0d
  Replantejament 2                        :r2, 2027-06-01, 7d
  section Etapa 3 · Tota la finca
  Vinya, ametllers, fruiters              :c1, 2027-06-08, 21d
  Arbres sols, empelts, reg i aigua       :c2, 2027-06-29, 35d
  Agost: ritme baix i marge               :c3, 2027-08-02, 28d
  Lupa 3D, millores editor, sogre         :c4, 2027-08-30, 31d
  Fita 3                                  :milestone, 2027-09-30, 0d
  Replantejament 3                        :r3, 2027-10-01, 7d
  section Etapa 4 · Analitzar
  Comparador i resum de temporada         :d1, 2027-10-08, 35d
  Collita d'oliva i molí, primer cicle real :d2, 2027-11-08, 45d
  Revisió final: completa?                :milestone, 2027-12-31, 0d
```

## Etapa per etapa
**Etapa 1 · Oliveres (avui → 28/02/2027).** Detall a [fita-1-tasques.md](fita-1-tasques.md). Prova real: la poda i els tractaments d'hivern (gener i febrer).

**Replantejament 1 (1-7/3).** Retrospectiva amb la Juli i el pare. Pre-mortem de l'hort. Revisar el full de ruta i decidir si l'ordre es manté.

**Etapa 2 · Hort (8/3 → 31/05/2027)**
- **Descobrir:** el seu Excel de colors, com planifica la rotació mes a mes i quins cultius i marcs fa servir.
- **Diari de l'hort aviat (inici d'abril):** reaprofita el de les oliveres. Ha d'estar llest **abans de les plantacions de primavera**, que és quan es prova de veritat.
- **Planificador:** 2-3 opcions en maqueta (barres per mes, calendari, llista), i tria el pare. **Avís sincer:** la primavera del 2027 es planifica entre febrer i març, quan encara no tindrem el planificador. Aquell any ho planificarà a l'Excel i ho registrarà a l'app. Amb el planificador farà la tardor i la temporada 2028.
- Bancals amb cultiu i família, avís de rotació, avís de gelada (Open-Meteo).

**Replantejament 2 (1-7/6).**

**Etapa 3 · Tota la finca (8/6 → 30/09/2027)**
- Vinya, ametllers i fruiters: reaprofiten la plantilla de llenyosos de l'etapa 1 (amb una fenologia pròpia).
- Arbres i plantes individuals, empelts i proves («tapar la fruita»).
- **Reg i aigua a l'estiu**, que és quan es rega de veritat: regs per zona, litres, i la bomba i la bassa.
- Lupa 3D amb cavallons. Errors de l'editor que el pare va dir (els menús al mig de la pantalla). Les oliveres del sogre.
- **L'agost, ritme baix:** és el marge per als endarreriments.

**Replantejament 3 (1-7/10).**

**Etapa 4 · Analitzar i tancar l'any (8/10 → 31/12/2027)**
- Comparador (any contra any, zona contra zona), resum de la temporada i «fa un any avui».
- **Primer cicle complet d'oliveres amb dades reals:** collita, molí (kg, % de rendiment, litres) i balanç econòmic. És la prova de foc de tota l'app.
- **Revisió final (31/12):** està completa per a la família? Què queda per al 2028?

## Proves i controls que es repeteixen
| Quan | Què |
|---|---|
| A cada canvi (PR) | Proves automàtiques (model, sincronització, exportació) i compilació |
| A cada tall | Prova en mòbils reals (iPhone i Android) i al Mac del pare |
| Cada setmana | Quants registres ha fet el pare i què li ha costat; arreglar-ho |
| Cada mes | 30 minuts de revisió amb la Juli: què funciona, què canviem i si el calendari és realista |
| Cada 3 mesos | **Simulacre de còpia:** restaurar les dades en un lloc net |
| A cada fita | Prova d'acceptació del pare, retrospectiva, pre-mortem i ESTAT actualitzat |

## Senyals per replantejar (i no esperar la fita)
- El pare passa 2 setmanes sense apuntar res: parlar-hi i simplificar.
- Una etapa porta 3 setmanes de retard: retallar l'abast, no allargar la data.
- Apareix una necessitat nova que el pare considera imprescindible: s'avalua al replantejament següent, llevat que bloquegi.
