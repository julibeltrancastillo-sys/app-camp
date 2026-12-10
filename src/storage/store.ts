/**
 * Desat local de la finca: un sol document versionat a localStorage (clau appcamp.finca.v1).
 * L'editor hi parla amb load/store per claus del prototip (finca3d.*); aquí es tradueix al model.
 */
import { emptyDoc, nowISO, query, replaceKind } from '../model/doc';
import type { FincaDoc } from '../model/types';
import { CODECS, NAME_KEY, PREF_KEYS } from '../model/legacy';
import { parseImport } from '../model/export';

export const DOC_KEY = 'appcamp.finca.v1';
type KV = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'> & { readonly length: number; key(i: number): string | null };

export class FincaStore {
  doc: FincaDoc;
  private listeners: Array<(key: string) => void> = [];
  /** Última fallada en desar (p. ex. espai ple), perquè la UI ho pugui dir. */
  lastError: unknown = null;

  constructor(private kv: KV, private key = DOC_KEY) {
    this.doc = this.read() ?? this.migrate() ?? emptyDoc();
  }

  private read(): FincaDoc | null {
    try { const t = this.kv.getItem(this.key); return t ? parseImport(t) : null; } catch { return null; }
  }

  /** Primera vegada: si hi ha dades del prototip (finca3d.*) en aquest navegador, s'importen. */
  private migrate(): FincaDoc | null {
    const old: Record<string, string> = {};
    for (let i = 0; i < this.kv.length; i++) { const k = this.kv.key(i); if (k && k.startsWith('finca3d.')) old[k] = this.kv.getItem(k) ?? ''; }
    if (!Object.keys(old).length) return null;
    try { const d = parseImport(JSON.stringify(old)); this.doc = d; this.persist(); return d; } catch { return null; }
  }

  private persist(): void {
    try { this.kv.setItem(this.key, JSON.stringify(this.doc)); this.lastError = null; } catch (e) { this.lastError = e; }
  }

  onChange(fn: (key: string) => void): void { this.listeners.push(fn); }

  /** Llegeix una col·lecció o preferència amb la forma que espera l'editor. */
  load<T>(k: string, d: T): T {
    const c = CODECS[k];
    if (c) {
      const es = query(this.doc, c.kind);
      if (!c.list) { const e = es[0]; return e ? (c.fromEntity(e.geom, e.data, e.id) as T) : d; }
      return es.map((e) => c.fromEntity(e.geom, structuredClone(e.data), e.id)) as T;
    }
    if (k === NAME_KEY) return (this.doc.name || d) as T;
    const p = PREF_KEYS[k] ?? k;
    return (p in this.doc.prefs ? structuredClone(this.doc.prefs[p]) : d) as T;
  }

  has(k: string): boolean {
    const c = CODECS[k];
    if (c) return query(this.doc, c.kind).length > 0;
    if (k === NAME_KEY) return !!this.doc.name;
    return (PREF_KEYS[k] ?? k) in this.doc.prefs;
  }

  store(k: string, v: unknown): void {
    const c = CODECS[k], at = nowISO();
    if (c) {
      const list = c.list ? (Array.isArray(v) ? v : []) : v == null ? [] : [v];
      this.doc = replaceKind(this.doc, c.kind, (list as Record<string, unknown>[]).map((it) => c.toEntity(JSON.parse(JSON.stringify(it)))), at);
    } else if (k === NAME_KEY) this.doc = { ...this.doc, name: String(v ?? ''), updatedAt: at };
    else this.doc = { ...this.doc, prefs: { ...this.doc.prefs, [PREF_KEYS[k] ?? k]: JSON.parse(JSON.stringify(v ?? null)) } };
    this.persist();
    this.listeners.forEach((f) => f(k));
  }

  remove(k: string): void {
    const c = CODECS[k];
    if (c) { this.store(k, c.list ? [] : null); return; }
    if (k === NAME_KEY) { this.store(k, ''); return; }
    const p = PREF_KEYS[k] ?? k, prefs = { ...this.doc.prefs }; delete prefs[p];
    this.doc = { ...this.doc, prefs }; this.persist();
  }

  setOrigin(x: number, y: number): void {
    if (this.doc.origin && this.doc.origin.x === x && this.doc.origin.y === y) return;
    this.doc = { ...this.doc, origin: { epsg: 25831, x, y } }; this.persist();
  }

  /** Instantània per desfer/refer: les entitats (amb la seva història) i el nom. */
  snapshot(): string { return JSON.stringify({ e: this.doc.entities, n: this.doc.name }); }
  restore(s: string): void {
    const v = JSON.parse(s) as { e: FincaDoc['entities']; n: string };
    this.doc = { ...this.doc, entities: v.e, name: v.n, updatedAt: nowISO() }; this.persist();
  }

  replaceAll(d: FincaDoc): void { this.doc = d; this.persist(); }

  /** Volver a empezar: esborra la finca d'aquest navegador (i les restes del prototip). */
  reset(): void {
    const ks: string[] = [];
    for (let i = 0; i < this.kv.length; i++) { const k = this.kv.key(i); if (k && (k.startsWith('finca3d.') || k === this.key)) ks.push(k); }
    ks.forEach((k) => this.kv.removeItem(k));
    this.doc = emptyDoc();
  }
}
