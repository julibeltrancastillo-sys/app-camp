/** Exportació i importació JSON de la finca (format propi, versionat). */
import { emptyDoc, nowISO, replaceKind } from './doc';
import { CODECS, NAME_KEY, PREF_KEYS } from './legacy';
import type { FincaDoc } from './types';
import { SCHEMA } from './types';

export function exportJSON(doc: FincaDoc): string {
  return JSON.stringify({ ...doc, exportedAt: nowISO() }, null, 2);
}

export const exportFileName = (doc: FincaDoc, at = new Date()): string =>
  `finca-${(doc.name || 'sin-nombre').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')}-${at.toISOString().slice(0, 10)}.json`;

function isDoc(v: unknown): v is FincaDoc {
  const d = v as FincaDoc;
  return !!d && typeof d === 'object' && d.app === 'app-camp' && typeof d.schema === 'number' && Array.isArray(d.entities);
}

/**
 * Llegeix un JSON exportat: el format actual (esquema 1) o el «Copiar mis datos» del prototip
 * (objecte amb claus finca3d.* i valors en text). Llança un Error amb missatge clar si no és vàlid.
 */
export function parseImport(text: string): FincaDoc {
  let v: unknown;
  try { v = JSON.parse(text); } catch { throw new Error('El archivo no es un JSON válido.'); }
  if (isDoc(v)) {
    if (v.schema > SCHEMA) throw new Error('Estos datos son de una versión más nueva de la app.');
    const { exportedAt: _x, ...doc } = v as FincaDoc & { exportedAt?: string };
    for (const e of doc.entities) if (!e || typeof e.id !== 'string' || !e.kind || !e.time) throw new Error('Hay elementos sin identificador o sin fechas.');
    return { ...emptyDoc(doc.createdAt), ...doc, prefs: doc.prefs ?? {} };
  }
  if (v && typeof v === 'object' && Object.keys(v).some((k) => k.startsWith('finca3d.'))) {
    const old = v as Record<string, string>, at = nowISO();
    let doc = emptyDoc(at);
    const val = (k: string): unknown => { try { return JSON.parse(old[k]!); } catch { return null; } };
    for (const [k, c] of Object.entries(CODECS)) {
      if (!(k in old)) continue;
      const x = val(k); if (x == null) continue;
      const list = c.list ? (Array.isArray(x) ? x : []) : [x];
      doc = replaceKind(doc, c.kind, (list as Record<string, unknown>[]).filter((it) => it && typeof it === 'object').map((it) => c.toEntity(it)), at);
    }
    for (const [k, p] of Object.entries(PREF_KEYS)) if (k in old) doc.prefs[p] = val(k);
    if (NAME_KEY in old) doc.name = String(val(NAME_KEY) ?? '');
    return doc;
  }
  throw new Error('No reconozco este archivo: no parecen datos de la finca.');
}
