# Ordre de construcció · Fita 1 Oliveres (11/12/2026, esborrany per aprovar)

**Conclusió:** el centre no és la web ni el mòbil, són **les dades i el servidor**. Mòbil i PC són una sola app (PWA) amb dues cares. Es construeix de dins cap enfora, i el primer que ha de funcionar és **apuntar al mòbil sense internet**, perquè sense registres setmanals no hi ha fita.

**Per què no començar per la web:** el pare apunta al camp (mòbil) i el PC serveix per repassar, i repassar només té sentit quan ja hi ha dades. A més, el risc tècnic més gran és la sincronització sense connexió: si falla, cal saber-ho aviat.

Dates i hores: SUPOSAT (5-10 h/setmana; Nadal pel mig). Es reajusten cada setmana.

| Pas | Què | Per què en aquest ordre | Quan | Llest quan |
|---|---|---|---|---|
| 0 | Aprovar el mapa de pantalles i les històries. ADR del model de dades i prova d'1 dia del servidor (Hostinger) | Són decisions difícils de desfer | 14-20/12 | Servidor triat o descartat |
| 1 | **Esquelet vertical:** compte, 1 zona, 1 feina apuntada sense connexió que arriba al servidor | És el risc més gran; si va, la resta és més segura | 21/12-03/01 | Mode avió → s'apunta → arriba |
| 2 | Nucli compartit: zones amb formulari, llistes de feines (amagar, + Otra), textos en castellà, estil | El mòbil i el PC el fan servir tots dos | 04-10/01 | Es crea «Olivar» en 1 minut |
| 3 | **Mòbil:** Apuntar (amb fotos), Diario i Hoy | És el que el pare toca cada dia | 11-17/01 | El pare apunta un tractament amb foto |
| 4 | Exportar i còpia de seguretat | Abans de posar-hi dades reals | 18-20/01 | Restauració comprovada |
| 5 | **El pare comença amb dades reals** i jo continuo: clima automàtic, pluja corregible, etapa BBCH, collita, fitxa de zona | Les seves proves manen | 18-31/01 | Una setmana real apuntada |
| 6 | **PC:** diari com a taula, estadístiques, comparar anys | Tenen sentit amb dades ja apuntades | 01-20/02 | Resum de campanya al PC |
| 7 | Polir el que el pare toca cada dia, pre-mortem i prova en mòbils reals | Perfeccionista en el que toca cada dia | 21-28/02 | Fita 1 |
| — | Després de la fita: mapa 3D lligat a les zones, avisos, compartir | Opcionals | març+ | — |

## Riscos (pre-mortem)
- Sincronització sense connexió més difícil del previst → per això és el pas 1; pla B: només desar al mòbil i enviar a mà.
- Servidor Hostinger amb límits → prova d'1 dia al pas 0; pla B PocketBase.
- Poc temps per Nadal → el pas 1 és el que s'ha de tancar; si s'allarga, el 6 es redueix.
- Voler polir massa el PC → el 6 només comença amb dades reals.
