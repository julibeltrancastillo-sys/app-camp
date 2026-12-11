# Full de ruta oficial: d'avui (11/12/2026) a l'app completa (31/12/2027)

_Validat críticament el 11/12/2026 (producte, agrònom mediterrani, arquitecte). **Estat: veredicte i ajustes pendents d'aprovació de la Juli.** Fonts: `docs/recerca/recorregut-complet.md`, `full-de-ruta.md` i `cami-fita-1.md` (PR #5, fil «Replantejar el camí de l'app»). El detall de l'etapa 1 és d'aquell fil i no es toca aquí._

## Veredicte
**El recorregut és correcte i realista en l'ordre i en el ritme; té 4 forats concrets que cal arreglar abans d'acceptar-lo tal qual.** Meta: app completa per a la família el 31/12/2027 (no publicació). Les etapes 5-7 (beta, comunitat, publicació) queden fora i opcionals.

## Les etapes (vigents)
| # | Etapa | Data | Prova d'èxit |
|---|---|---|---|
| 1 | Oliveres: diari al mòbil (PWA) + PC, clima, balanç del cicle, servidor | **28/02/2027** (ferma) | Pare i parella apunten cada setmana, 4 setmanes seguides; còpia restaurada |
| 2 | Hort: bancals, cultius, rotació, planificador (el tria el pare) | 31/05/2027 | Plantacions de primavera registrades a l'app |
| 3 | Tota la finca: vinya, ametllers, fruiters, arbres sols, reg i aigua, lupa 3D | 30/09/2027 | Tots els cultius a l'app |
| 4 | Analitzar i tancar l'any: comparador, resum, primer cicle d'oliveres amb balanç | 31/12/2027 | Respon «quan vaig podar?», «quin rendiment?», «què va funcionar?» |

Cicle de cada etapa: descobrir → dissenyar (maqueta) → decidir (ADR si cal) → construir en talls → llançar → mesurar → replantejar (retro + pre-mortem). Una setmana de replantejament després de cada fita. Si una etapa porta 3 setmanes de retard, es retalla l'abast, no la data.

## Pros i contres de l'enfocament (oliveres primer, després hort)
**Pros**
- **[Producte]** Ho ha demanat el pare, i les seves proves manen. Els llenyosos són un domini més simple (perennes, operacions prefixades) i ensenyen la mecànica de registre que reaprofita l'hort.
- **[Agrònom]** El calendari encaixa: gener-febrer és poda i tractaments d'hivern (prova real a l'etapa 1); la collita i el molí cauen al nov-des (prova de foc a l'etapa 4); l'agost és de ritme baix.
- **[Arquitecte]** Cada etapa és útil per si sola; l'editor congelat evita polir en lloc de gestionar (risc principal de la fita 1).

**Contres**
- **[Producte]** El que més il·lusiona la Juli (3D, lupa, hort visual) queda per a l'agost. Risc de motivació i de perdre el «bessó digital»: s'acaba pareixent a un diari.
- **[Agrònom]** La primavera de 2027 de l'hort es planifica al febrer-març, abans del planificador: aquell any seguirà a l'Excel (ja assumit al recorregut).
- **[Arquitecte]** L'etapa 1 són ~11 setmanes (55-110 h de la Juli, amb Nadal) per a maqueta, servidor, model, mòbil, PC, fotos, estadístiques i CSV: ajustat. Depèn també de la disponibilitat del pare per provar.

## Forats trobats (amb ajust proposat)
| # | Problema | Ajust proposat (**pendent d'aprovació**) |
|---|---|---|
| 1 | **L'etapa 4 promet coses impossibles amb 1 any de dades.** «Any contra any» i «fa un any avui» (la primera dada és del 18/1/2027) no es poden fer al 31/12/2027. | Demanar al pare el **cicle 2025-26** (Excel/notes/fulls) i **importar-lo** com a històric a l'etapa 2. Si no n'hi ha, comparar només **zona contra zona** el 2027 i deixar any contra any per al 2028. |
| 2 | **31/12 és massa just per a la prova de foc.** La collita i el molí poden acabar a finals de desembre; el balanç del cicle queda sense dades. | Fita 4 = «funcions acabades» el 31/12; **revisió del balanç real el 31/01/2028**. |
| 3 | **L'hort es descobreix massa tard** (8/3), quan ja hi ha la plantació a la porta. | Fer el «descobrir» de l'hort (veure el seu Excel, preguntar com rota) a la **mateixa trucada del pare de desembre/gener**, i decidir si s'importa l'Excel 2026 per planificar el 2027. |
| 4 | **L'etapa 3 és una bossa:** 4 cultius, reg i aigua, lupa 3D i errors de l'editor en 16 setmanes. | Les «oliveres del sogre» **queden fora** (era només un exemple; Juli, 11/12); separar la **lupa 3D** com a tall propi opcional i, si la Juli ho vol, fer-ne una **versió mínima** (clic a un bancal/zona → zoom) a l'etapa 2 per al planificador. |

## Decisions difícils de desfer que convé prendre ara (barates avui, cares després)
- **Multi-usuari i multi-finca des del primer dia** (comptes, finca com a entitat) a l'ADR 0002/0003, tot i que avui només és la família: la Juli ha dit que pot obrir-se. Fer-ho després obliga a migrar dades.
- **Privacitat:** fotos sense GPS i ubicació de la finca mai pública (ja decidit); és gratis aplicar-ho des de l'inici.
- **Mesura de l'èxit:** per etapa, un número (p. ex. registres setmanals del pare) revisat cada setmana.

## SABUT / SUPOSAT / A VERIFICAR
**SABUT** (del projecte): fita 1 el 28/02/2027; el pare vol començar per oliveres i és al Mac, la parella a l'iPhone; la finca té bona cobertura (Starlink); editor 3D acabat al PR #4; **el mòbil és la cara principal** (apuntar al camp i consultar), i el PC és opcional per a més vista (Juli, 11/12; com TradingView). Una nota anterior deia que el pare apuntaria al PC: encara convé **confirmar-ho amb ell a la trucada**.
**SUPOSAT** (sense font aquí): capacitat de 5-10 h/setmana constant (agost i feina d'arquitecta poden baixar-la); que el pare aguanti l'ús setmanal a l'hivern i, sobretot, **durant la collita (nov-des)**, quan té menys temps; que el cicle de l'olivera a la zona és poda gener-març, floració maig, collita nov-des.
**A VERIFICAR**
1. Límits reals de l'API Node.js + MySQL al Hostinger Business de la Juli (prova d'1 dia; pla B PocketBase en VPS).
2. Persistència de dades d'una web instal·lada a l'iPhone (la cua local de registres sense senyal pot perdre's) i avisos push només amb la web instal·lada.
3. Condicions d'Open-Meteo: gratis només per a ús no comercial (OK per a la família; revisar si s'obre).
4. **Renovació del Hostinger el 17/11/2027:** cau en plena collita; mirar el preu de renovació abans.
5. **Crèdits de Claude** durant tot el 2027 (promo de 100 $ i després Pro): és un risc de pressupost del camí sencer; convé una estimació trimestral.
6. Llicències de Catastro/IGN/PNOA només si algun dia s'obre a tercers.

## Riscos i senyals
- El pare passa 2 setmanes sense apuntar: parlar-hi i simplificar (és el senyal més important).
- Una sola persona que decideix (la Juli) i un sol «programador» (Claude): tot el que importi ha de ser a `docs/` i amb proves.
- Cerimònia: revisió mensual de 30 min, simulacre de còpia trimestral i retros són útils, però han de caber en les 5-10 h; si no, es retallen primer les retros llargues.

## Següent revisió
Al replantejament 1 (1-7/3/2027), amb el resultat de la fita 1, o abans si salta un senyal.
