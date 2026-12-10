/**
 * Pont entre l'editor (que treballa amb llistes, com el prototip) i el model d'entitats.
 * Cada «col·lecció» del prototip (clau finca3d.*) té un còdec que separa la UBICACIÓ (geom)
 * de la resta de dades, i al revés. Els camps transitoris (començats per «_», ring calculat...) no es desen.
 */
import type { XZ } from '../geo/geom';
import type { EntityKind, Geometry } from './types';
import type { Incoming } from './doc';

type Item = Record<string, unknown>;
const pts = (v: unknown): XZ[] => (Array.isArray(v) ? (v as XZ[]).map((q) => [q[0], q[1]] as XZ) : []);
const clean = (it: Item, drop: string[]): Item => {
  const o: Item = {};
  for (const [k, v] of Object.entries(it)) if (!drop.includes(k) && !k.startsWith('_') && v !== undefined) o[k] = v;
  return o;
};

export interface Codec {
  kind: EntityKind;
  /** desa una llista (true) o un sol valor (false: el límit) */
  list: boolean;
  toEntity(it: Item): Incoming;
  fromEntity(geom: Geometry | null, data: Item, id: string): Item;
}

const withId = (it: Item) => (typeof it.id === 'string' ? (it.id as string) : undefined);

const lineCodec = (kind: EntityKind): Codec => ({
  kind, list: true,
  toEntity: (it) => ({ id: withId(it), geom: { type: 'LineString', coords: pts(it.pts) }, data: clean(it, ['id', 'pts']) }),
  // en carregar, tots els elements reben l'id del model (els murs i traços del prototip no en tenien)
  fromEntity: (g, d, id) => ({ id, ...d, pts: g ? pts(g.coords) : [] }),
});

export const CODECS: Record<string, Codec> = {
  'finca3d.limit.v1': {
    kind: 'limite', list: false,
    toEntity: (ring) => ({ id: 'limite', geom: { type: 'Polygon', coords: pts(ring) }, data: {} }),
    fromEntity: (g) => (g ? (pts(g.coords) as unknown as Item) : (null as unknown as Item)),
  },
  'finca3d.v5.murs': lineCodec('muro'),
  'finca3d.v5.modelat': lineCodec('modelado'),
  'finca3d.v5.camins': lineCodec('camino'),
  'finca3d.v5.bancals': {
    kind: 'bancal', list: true,
    toEntity: (it) => ({ id: withId(it), geom: Array.isArray(it.anchor) ? { type: 'Point', coords: [(it.anchor as XZ)[0], (it.anchor as XZ)[1]] } : null, data: clean(it, ['id', 'anchor', 'ring', 'bb']) }),
    fromEntity: (g, d, id) => ({ id, ...d, ...(g && g.type === 'Point' ? { anchor: [g.coords[0], g.coords[1]] } : {}) }),
  },
  'finca3d.v5.zonesl': {
    kind: 'zona', list: true,
    toEntity: (it) => ({ id: withId(it), geom: { type: 'Polygon', coords: pts(it.ring) }, data: clean(it, ['id', 'ring']) }),
    fromEntity: (g, d, id) => ({ id, ...d, ring: g ? pts(g.coords) : [] }),
  },
  'finca3d.v5.horts': {
    kind: 'parada', list: true,
    toEntity: (it) => ({ id: withId(it), geom: { type: 'Point', coords: [Number(it.x), Number(it.z)] }, data: clean(it, ['id', 'x', 'z']) }),
    fromEntity: (g, d, id) => ({ id, ...d, x: g && g.type === 'Point' ? g.coords[0] : 0, z: g && g.type === 'Point' ? g.coords[1] : 0 }),
  },
  'finca3d.v11.marcas': {
    kind: 'marca', list: true,
    toEntity: (it) => {
      const P = pts(it.pts);
      const geom: Geometry = it.shape === 'rect' ? { type: 'Polygon', coords: P } : P.length === 1 ? { type: 'Point', coords: P[0]! } : { type: 'LineString', coords: P };
      return { id: withId(it), geom, data: clean(it, ['id', 'pts']) };
    },
    fromEntity: (g, d, id) => ({ id, ...d, pts: !g ? [] : g.type === 'Point' ? [[g.coords[0], g.coords[1]]] : pts(g.coords) }),
  },
};

/** Claus de preferències (no són dades de la finca): es guarden a doc.prefs amb el nom curt. */
export const PREF_KEYS: Record<string, string> = {
  'finca3d.v5.capes': 'capas',
  'finca3d.v11.guia': 'guia',
  'finca3d.vista': 'vista',
  'finca3d.v12.look': 'aspecto',
  'finca3d.v13.modo': 'modo',
  'finca3d.onb.v1': 'entrada',
};
/** El nom de la finca va a doc.name. */
export const NAME_KEY = 'finca3d.v13.nombre';
