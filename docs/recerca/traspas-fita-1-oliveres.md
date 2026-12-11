# Traspàs · Fita 1 Oliveres (11/12/2026)

Resum per continuar la feina en aquest fil o en un fil nou. Recull les decisions de la Juli del 11/12, preses en respondre el guió de la trucada.

## Documents
- Full de ruta: `docs/recerca/full-de-ruta.md` i `recorregut-complet.md`. Hi ha la versió validada a `docs/FULL-DE-RUTA.md` (PR #6).
- Camí, subfites i tasques de la fita 1: `cami-fita-1.md` i `fita-1-tasques.md`.
- Idees del pare: Claude Doc «Idees papa 1» i el material en brut a `/mnt/project-files/pare/`.
- Guió de la trucada, contestat per la Juli: `/mnt/project-files/pare/guio-trucada-oliveres.md`.
- Llista de feines (esborrany): `/mnt/project-files/recerca/llista-operacions-llenyosos.md`.

## Decisions de la Juli (11/12)
1. **El mòbil és la cara principal.** Serveix per apuntar i també per consultar (al sofà). El PC és opcional, per tenir més vista i més eines (com TradingView).
2. **Sense internet a les oliveres** (sí que hi ha cobertura de trucades). Apuntar sense connexió, guardar al mòbil i enviar sol quan torni la connexió, fotos incloses. A VERIFICAR: si l'Starlink només arriba a la casa.
3. **PWA** amb icona a la pantalla d'inici. El pare ja n'utilitza una.
4. **General, no només per al pare.** Dissenyar per a una bona gestió de qualsevol arbre o llenyós. El que sigui agronòmicament important hi és com a opció, mai obligatori.
5. **Zones**: nom general «Zona», amb tipus (Finca entera / Bancal / Parcela / Sector / + Otra) i nom lliure. Pendent del sí de la Juli.
6. **Arbres**: edat aproximada o «Ya estaban al comprar». Una zona pot tenir arbres d'edats diferents (replantar un arbre de planter). Pare: ~100 oliveres de 20-30 anys. Pendent: marc, reg, varietat.
7. **Campanya per etapes**, segons l'escala **BBCH** comuna (0 brotació, 1 fulles, 3 brot, 5 botons, 6 floració, 7 fruit, 8 maduració, 9 repòs), amb noms planers per cultiu. La plantació es guarda a la fitxa, no a la campanya. Elaboració (almàssera) i Comercialització són opcionals.
8. **Feines**: llista per defecte per grups (sòl, poda, adobat, reg, sanitat, plantació, collita, almàssera, venda, altres, i un grup per a fruiters). Es poden amagar però no esborrar, i hi ha «+ Otra». Cada feina té una quantitat opcional amb una unitat per defecte. La més freqüent és el reg (SUPOSAT).
9. **Productes**: sense catàleg. Fitxa lliure (nom, per a què serveix, dosi, notes) i termini de seguretat opcional, amb avís si està omplert.
10. **Collita**: kg, rendiment % i litres. Se n'omplen 2 de 3 i l'app calcula la tercera. «Destino» repartible (Consumo propio / Regalo / Venta / + Otra). Preu només per a Venta, que va al balanç.
11. **Clima**: automàtic (Open-Meteo: pluja, tmàx, tmín). L'usuari ho pot corregir amb la seva lectura, marcada «Medido». La pluja no és una feina: se suma al reg per obtenir l'aigua total.
12. **Qui ho ha fet**: no es demana. Cada registre guarda l'autor automàticament, per quan es comparteixi (tipus CRM).
13. **El mapa 3D és opcional** per gestionar. Les zones es creen amb un formulari, també des del mòbil.
14. Les oliveres del sogre queden fora.

## Pendent de confirmar amb el pare
- «C/Fules fi»: probablement caiguda de fulla (BBCH 9).
- «Alta / Baixa» al full.
- Marc, reg i varietat de les oliveres.
- Repassar la llista de feines.
- Una foto d'una pàgina real de la llibreta.

## Propers passos
1. Històries d'usuari (8-10) i model de dades (ADR 0003) amb aquestes decisions.
2. Maqueta clicable pensada primer per al **mòbil** (Avui, Registrar, Clima, Diari, Fitxa de zona) i després la vista de PC.
3. Prova d'1 dia del servidor a l'Hostinger de la Juli (ADR 0002), incloent-hi la sincronització sense connexió.
4. Programar per llesques verticals, amb el pare provant-ho amb dades reals cap al 31/01.
