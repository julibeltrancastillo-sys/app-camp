import { describe, expect, it } from 'vitest';
import { emptyDoc, history, isActiveAt, query, replaceKind } from '../src/model/doc';
import type { Incoming } from '../src/model/doc';

const T0 = '2027-01-01T10:00:00.000Z', T1 = '2027-01-01T10:05:00.000Z', T2 = '2027-01-02T10:00:00.000Z', T3 = '2027-01-03T10:00:00.000Z';
const zona = (id: string, x = 0, name = 'Huerto'): Incoming => ({ id, geom: { type: 'Polygon', coords: [[x, 0], [x + 10, 0], [x + 10, 10]] }, data: { name } });

describe('model espacial i temporal', () => {
  it('crea elements amb ubicació i dates', () => {
    const d = replaceKind(emptyDoc(T0), 'zona', [zona('z1')], T0);
    const [z] = query(d, 'zona');
    expect(z?.geom?.type).toBe('Polygon');
    expect(z?.time).toEqual({ createdAt: T0, updatedAt: T0, validFrom: T0, validTo: null });
  });

  it('si no canvia res, no toca el document', () => {
    const d = replaceKind(emptyDoc(T0), 'zona', [zona('z1')], T0);
    expect(replaceKind(d, 'zona', [zona('z1')], T2)).toBe(d);
  });

  it('un canvi antic deixa la versió anterior a la història (passat) i la nova vigent', () => {
    let d = replaceKind(emptyDoc(T0), 'zona', [zona('z1', 0, 'Huerto')], T0);
    d = replaceKind(d, 'zona', [zona('z1', 0, 'Huerto de casa')], T2);
    expect(query(d, 'zona').map((e) => e.data.name)).toEqual(['Huerto de casa']);
    const h = history(d, 'z1');
    expect(h).toHaveLength(2);
    const old = h.find((e) => e.time.validTo !== null)!;
    expect(old.data.name).toBe('Huerto');
    expect(old.time.validTo).toBe(T2);
    // què hi havia el dia T0+1h? la versió antiga
    expect(d.entities.filter((e) => e.kind === 'zona' && isActiveAt(e, '2027-01-01T11:00:00.000Z')).map((e) => e.data.name)).toEqual(['Huerto']);
    expect(query(d, 'zona', T3).map((e) => e.data.name)).toEqual(['Huerto de casa']);
  });

  it('canvis seguits (arrossegar punts) es fusionen: no omplen la història', () => {
    let d = replaceKind(emptyDoc(T0), 'zona', [zona('z1', 0)], T0);
    d = replaceKind(d, 'zona', [zona('z1', 1)], T1);
    expect(d.entities).toHaveLength(1);
    expect(query(d, 'zona')[0]?.geom).toEqual(zona('z1', 1).geom);
  });

  it('esborrar retira (no esborra); esborrar una cosa acabada de crear la treu del tot', () => {
    let d = replaceKind(emptyDoc(T0), 'zona', [zona('z1'), zona('z2', 20)], T0);
    d = replaceKind(d, 'zona', [zona('z1')], T2);
    expect(query(d, 'zona').map((e) => e.id)).toEqual(['z1']);
    expect(d.entities.find((e) => e.id.startsWith('z2@'))?.time.validTo).toBe(T2);
    let e = replaceKind(emptyDoc(T0), 'zona', [zona('z1')], T0);
    e = replaceKind(e, 'zona', [], T1);
    expect(e.entities).toHaveLength(0);
  });

  it('elements sense id (murs del prototip) es reconeixen pel contingut i reben id', () => {
    const mur = (x: number): Incoming => ({ geom: { type: 'LineString', coords: [[x, 0], [x, 5]] }, data: {} });
    let d = replaceKind(emptyDoc(T0), 'muro', [mur(0), mur(3)], T0);
    const ids = query(d, 'muro').map((e) => e.id);
    expect(new Set(ids).size).toBe(2);
    d = replaceKind(d, 'muro', [mur(0), mur(3)], T2);
    expect(query(d, 'muro').map((e) => e.id)).toEqual(ids);
  });

  it('accepta elements planificats (futur)', () => {
    const d = replaceKind(emptyDoc(T0), 'zona', [zona('z1')], T0);
    const fut = { ...query(d, 'zona')[0]!, id: 'z9', time: { createdAt: T0, updatedAt: T0, validFrom: T3, validTo: null } };
    const d2 = { ...d, entities: [...d.entities, fut] };
    expect(isActiveAt(fut, T2)).toBe(false);
    expect(query(d2, 'zona', T3).map((e) => e.id)).toEqual(['z1', 'z9']);
  });
});
