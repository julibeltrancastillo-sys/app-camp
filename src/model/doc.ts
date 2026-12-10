import type { Entity, EntityKind, FincaDoc, Geometry, ISODate } from './types';
import { SCHEMA } from './types';

export const nowISO = (): ISODate => new Date().toISOString();

export function emptyDoc(at: ISODate = nowISO()): FincaDoc {
  return { schema: SCHEMA, app: 'app-camp', name: '', origin: null, createdAt: at, updatedAt: at, entities: [], prefs: {} };
}

let seq = 0;
export const newId = (p = 'e'): string => p + Date.now().toString(36) + (seq++).toString(36) + Math.random().toString(36).slice(2, 6);

/** Està vigent en la data donada? (passat, present o futur) */
export function isActiveAt(e: Entity, at: ISODate): boolean {
  return e.time.validFrom <= at && (e.time.validTo === null || e.time.validTo > at);
}
export const isCurrent = (e: Entity): boolean => e.time.validTo === null;

/** Elements d'un tipus vigents ara (o en una data), en l'ordre guardat. */
export function query(doc: FincaDoc, kind: EntityKind, at?: ISODate): Entity[] {
  return doc.entities.filter((e) => e.kind === kind && (at ? isActiveAt(e, at) : isCurrent(e)));
}

/** Història completa d'un element (totes les versions retirades + la vigent). */
export function history(doc: FincaDoc, id: string): Entity[] {
  return doc.entities.filter((e) => e.id === id || e.id.startsWith(id + '@'));
}

const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

/** Canvis seguits dins d'aquesta finestra es fusionen (no omplen la història de cada arrossegada). */
export const COALESCE_MS = 10 * 60 * 1000;
const recent = (e: Entity, at: ISODate) => Date.parse(at) - Date.parse(e.time.updatedAt) < COALESCE_MS;
const retire = (e: Entity, at: ISODate): Entity => ({ ...e, id: e.id + '@' + at, time: { ...e.time, validTo: at, updatedAt: at } });

export interface Incoming { id?: string; geom: Geometry | null; data: Record<string, unknown> }

/**
 * Substitueix el conjunt vigent d'un tipus pel nou conjunt (com fa l'editor quan desa).
 * - Igual que abans → no es toca (conserva dates).
 * - Canviat → la versió antiga es retira (validTo, id «id@data») i la nova manté l'id: queda història.
 * - Desaparegut → es retira (no s'esborra).
 * - Excepció: si l'element s'havia tocat fa menys de COALESCE_MS, el canvi es fusiona (o, si s'esborra
 *   un element acabat de crear, desapareix del tot): així desfer errors no omple la història.
 * Els elements sense id es reconeixen per contingut idèntic.
 */
export function replaceKind(doc: FincaDoc, kind: EntityKind, items: Incoming[], at: ISODate = nowISO()): FincaDoc {
  const prev = query(doc, kind);
  const used = new Set<Entity>();
  const next: Entity[] = [];
  const retired: Entity[] = [];
  for (const it of items) {
    let match = it.id ? prev.find((e) => e.id === it.id && !used.has(e)) : prev.find((e) => !used.has(e) && same(e.geom, it.geom) && same(e.data, it.data));
    if (match) used.add(match);
    if (match && same(match.geom, it.geom) && same(match.data, it.data)) { next.push(match); continue; }
    if (match) {
      const keep = !recent(match, at);   // versió prou antiga: es guarda a la història
      if (keep) retired.push(retire(match, at));
      next.push({ ...match, geom: it.geom, data: it.data, time: { ...match.time, updatedAt: at, validFrom: keep ? at : match.time.validFrom } });
      continue;
    }
    next.push({ id: it.id ?? newId(), kind, geom: it.geom, data: it.data, time: { createdAt: at, updatedAt: at, validFrom: at, validTo: null } });
  }
  let dropped = false;
  for (const e of prev) {
    if (used.has(e)) continue;
    if (Date.parse(at) - Date.parse(e.time.createdAt) < COALESCE_MS) dropped = true; else retired.push(retire(e, at));
  }
  if (!retired.length && !dropped && next.length === prev.length && next.every((e, i) => e === prev[i])) return doc;
  const others = doc.entities.filter((e) => !(e.kind === kind && isCurrent(e)));
  return { ...doc, updatedAt: at, entities: [...others, ...retired, ...next] };
}
