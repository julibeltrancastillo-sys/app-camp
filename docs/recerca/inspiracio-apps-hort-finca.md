# Inspiració 1: apps d'hort i de finca
_11/12/2026 · Fil «Replantejar el camí de l'app». Fonts consultades aquest dia (al final). L'altre recull: [apps d'altres sectors](inspiracio-apps-altres-sectors.md)._

## En una frase
Les millors fan girar tot al voltant d'**un sol objecte, la plantació** (què, on, quan), i el mapa i el calendari en són dues vistes. **Planificar i registrar són el mateix registre** amb data futura o passada; així el «pla vs realitat» surt sol.

## App per app

| App | Què fa bé (SABUT, web oficial) | Què n'agafem |
|---|---|---|
| **GrowVeg** (planificador) | Avís vermell si poses un cultiu on la seva família hi era els anys anteriors; pla de l'any següent copiant l'actual; compte de plantes segons el marc; vista mes a mes per veure forats; dates segons les gelades locals. | Avís de rotació per família, «copiar el pla a l'any que ve», compte de plantes pel marc. **No** n'agafem ser només planificador: per això el pare el va deixar. |
| **Seedtime** (calendari) | Dates de sembra, trasplantament i collita a partir de les gelades; arrossegues una plantació i les dates lligades es mouen; **tasques setmanals generades del calendari**; diari amb fotos lligat a cada plantació. Gratis (1 calendari, 8 bancals), 7 $/mes o 14 $/mes (anual). | Plantació amb fases arrossegables; tasques de la setmana fetes soles; fotos penjades a la plantació. |
| **farmOS** (codi obert) | Tot és un **registre** amb tipus (activitat, observació, aportació, collita, sembra, trasplantament…) i estat *fet / pendent*. Planificar = el mateix registre amb data futura; pendent amb data passada = endarrerit. | **Aquest model.** Encaixa amb la nostra línia de temps (ADR 0001). |
| **Farmbrite** (granja professional) | Plans de tractament amb recordatori de repetició i terminis de seguretat; registre d'aigua, adob i fitosanitaris; comparació de collita per camp i varietat. | Plaga → mesura → «comprova-ho d'aquí a X dies». Comparar collites per bancal i any. |
| **Agroptima** (quadern de camp, ES) | Registrar una feina en segons des del camp; funciona sense cobertura i sincronitza; diverses persones alhora. | **Diversos usuaris** (pare i parella) i sincronització Mac ↔ iPhone. |

## Patrons que es repeteixen
1. **Plantació = cor** (cultiu + varietat + bancal + dates + marc).
2. **Un registre, dos temps**: pla (pendent) i fet. Marcar «fet» = 1 clic.
3. **Tasques de la setmana generades** a partir del pla.
4. **Registrar en 2-3 tocs**: plantilles, «repetir l'últim», valors per defecte.
5. **Avís de rotació** per família botànica, no per cultiu.

## [Agrònom] Funcions útils al Matarranya
- **Rotació per famílies** (solanàcies, cucurbitàcies, brassicàcies, al·liàcies, apiàcies, lleguminoses, compostes, quenopodiàcies): no repetir família al mateix bancal en 3-4 anys; alternar exigents (tomaca, pebrot, carabassa) → lleguminoses → arrel o fulla. Guies públiques: Ajuntament de Madrid i Junta d'Andalusia (enllaços).
- **Gelades tardanes** de primavera sobre l'hort i la floració dels fruiters. Dates de la finca: **A VERIFICAR** amb l'històric d'Open-Meteo (gratis per a ús no comercial).
- **Olivera**: floració, mosca, collita i rendiment (kg d'oliva → litres d'oli). **Fruiters**: floració, gelada en flor, aclarida, collita. Dates: **A VERIFICAR amb el pare**.
- **Reg + pluja**: litres per zona i data + pluja del dia = aigua total per bancal.

## Fonts (11/12/2026)
- https://www.growveg.com/guides/using-the-garden-planner-to-make-the-most-of-your-garden/
- https://seedtime.us/ · https://seedtime.us/pricing
- https://farmos.org/guide/logs/ · https://farmos.org/model/
- https://www.farmbrite.com/crops
- https://www.agroptima.com/en/digital-field-journal
- https://www.madrid.es/UnidadesDescentralizadas/Educacion_Ambiental/ContenidosBasicos/Publicaciones/HuertoJardineria/Guia_Asociaciones_y_Rotaciones_cultivos.pdf
- https://juntadeandalucia.es/educacion/eaprendizaje/wp-content/uploads/2024/02/Diagramas-de-rotaciones.pdf
- https://open-meteo.com/en/docs/historical-weather-api
