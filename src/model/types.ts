/**
 * Model de dades de la finca (esquema 1). Vegeu docs/adr/0001-stack-i-model-de-dades.md.
 * Tot element té UBICACIÓ (geom) i LÍNIA DE TEMPS (time). Res no s'esborra: es «retira» (validTo).
 */
import type { XZ } from '../geo/geom';

export type ISODate = string;

export type Geometry =
  | { type: 'Point'; coords: XZ }
  | { type: 'LineString'; coords: XZ[] }
  | { type: 'Polygon'; coords: XZ[] };

export type EntityKind =
  | 'limite'    // límit de la finca
  | 'muro'      // línia de canvi de nivell (Bancales a la UI)
  | 'bancal'    // tros entre línies (alçada, mode pla/inclinat/natural, talussos)
  | 'camino'    // sender, camí de cotxe, escales
  | 'zona'      // zona de cultiu o d'aigua
  | 'parada'    // parada d'hort (antics «bancals» de cultiu)
  | 'marca'     // arbre, lloc, edifici, aigua puntual o lineal
  | 'modelado'; // traç del pinzell de terreny

export interface Timeline {
  createdAt: ISODate;     // quan es va crear el registre
  updatedAt: ISODate;     // darrer canvi
  validFrom: ISODate;     // des de quan existeix a la finca (pot ser futur = planificat)
  validTo: ISODate | null; // fins quan (null = encara hi és)
}

/** Fet datat sobre un element (registre de feina, incidència...). Preparat per a la fita 1. */
export interface LogEvent {
  at: ISODate;
  type: string;
  note?: string;
}

export interface Entity<D extends object = Record<string, unknown>> {
  id: string;
  kind: EntityKind;
  geom: Geometry | null;
  data: D;
  time: Timeline;
  log?: LogEvent[];
}

export interface FincaDoc {
  schema: 1;
  app: 'app-camp';
  name: string;
  /** Origen de les coordenades locals (EPSG:25831). Privat: no surt mai de l'aparell si no s'exporta. */
  origin: { epsg: 25831; x: number; y: number } | null;
  createdAt: ISODate;
  updatedAt: ISODate;
  entities: Entity[];
  /** Preferències de la interfície (capes, vista, guia...). No són dades de la finca. */
  prefs: Record<string, unknown>;
}

export const SCHEMA = 1 as const;
