import { describe, expect, it } from 'vitest';
import { FincaStore, DOC_KEY } from '../src/storage/store';
import { exportJSON, parseImport, exportFileName } from '../src/model/export';
import { History } from '../src/core/history';

class Mem {
  m = new Map<string, string>();
  get length() { return this.m.size; }
  key(i: number) { return [...this.m.keys()][i] ?? null; }
  getItem(k: string) { return this.m.get(k) ?? null; }
  setItem(k: string, v: string) { this.m.set(k, String(v)); }
  removeItem(k: string) { this.m.delete(k); }
}

const zones = [{ id: 'z1', kind: 'cultivo', tipo: 'herbaceos', color: '#f2b233', name: 'Huerto', ring: [[0, 0], [10, 0], [10, 8]], _c: [1, 1] }];
const marks = [
  { id: 'm1', cat: 'arbol', type: 'Olivo', name: 'Olivo', pts: [[3, 4]] },
  { id: 'm2', cat: 'lugar', type: 'Casa', name: 'Casa', pts: [[0, 0], [9, 0], [9, 7], [0, 7]], shape: 'rect' },
  { id: 'm3', cat: 'agua', type: 'Acequia', name: 'Acequia', pts: [[0, 0], [5, 5], [9, 1]] },
];

describe('desat local (FincaStore)', () => {
  it('l\'editor recupera exactament el que ha desat (sense camps transitoris)', () => {
    const kv = new Mem(), fs = new FincaStore(kv);
    fs.store('finca3d.v5.zonesl', zones);
    fs.store('finca3d.v11.marcas', marks);
    fs.store('finca3d.limit.v1', [[0, 0], [50, 0], [50, 40], [0, 40]]);
    fs.store('finca3d.v5.horts', [{ id: 'b1', x: 4, z: 5, L: 6, W: 1.2, t: 0.3, h: 0.25, name: 'Parada 1' }]);
    fs.store('finca3d.v13.nombre', 'El Mas');
    fs.store('finca3d.v11.guia', { skip: [], ok: [1], off: false });
    const again = new FincaStore(kv);   // com si recarreguéssim la pàgina
    const { _c, ...z } = zones[0]!; void _c;
    expect(again.load('finca3d.v5.zonesl', [])).toEqual([z]);
    expect(again.load('finca3d.v11.marcas', [])).toEqual(marks);
    expect(again.load('finca3d.limit.v1', null)).toEqual([[0, 0], [50, 0], [50, 40], [0, 40]]);
    expect(again.load('finca3d.v5.horts', [])).toEqual([{ id: 'b1', x: 4, z: 5, L: 6, W: 1.2, t: 0.3, h: 0.25, name: 'Parada 1' }]);
    expect(again.load('finca3d.v13.nombre', '')).toBe('El Mas');
    expect(again.load('finca3d.v11.guia', null)).toEqual({ skip: [], ok: [1], off: false });
    expect(again.has('finca3d.limit.v1')).toBe(true);
    const casa = again.doc.entities.find((e) => e.id === 'm2')!;
    expect(casa.geom?.type).toBe('Polygon');
    expect(again.doc.entities.find((e) => e.id === 'm1')!.geom).toEqual({ type: 'Point', coords: [3, 4] });
  });

  it('migra les dades del prototip (claus finca3d.*) la primera vegada', () => {
    const kv = new Mem();
    kv.setItem('finca3d.v5.zonesl', JSON.stringify(zones));
    kv.setItem('finca3d.v5.murs', JSON.stringify([{ pts: [[0, 0], [3, 3]] }]));
    kv.setItem('finca3d.v13.nombre', JSON.stringify('El Mas'));
    const fs = new FincaStore(kv);
    expect(fs.load('finca3d.v5.zonesl', []).length).toBe(1);
    expect(fs.load<Array<{ pts: number[][] }>>('finca3d.v5.murs', [])[0]!.pts).toEqual([[0, 0], [3, 3]]);
    expect(fs.doc.name).toBe('El Mas');
    expect(kv.getItem(DOC_KEY)).toBeTruthy();
  });

  it('avisa els oients i fa instantànies per desfer', () => {
    const fs = new FincaStore(new Mem()), keys: string[] = [];
    fs.onChange((k) => keys.push(k));
    const h = new History(fs.snapshot());
    fs.store('finca3d.v5.zonesl', zones); h.push(fs.snapshot());
    fs.store('finca3d.v5.zonesl', []); h.push(fs.snapshot());
    expect(keys).toEqual(['finca3d.v5.zonesl', 'finca3d.v5.zonesl']);
    fs.restore(h.undo()!);
    expect(fs.load('finca3d.v5.zonesl', []).length).toBe(1);
    fs.restore(h.undo()!);
    expect(fs.load('finca3d.v5.zonesl', []).length).toBe(0);
    expect(h.canUndo).toBe(false);
    fs.restore(h.redo()!);
    expect(fs.load('finca3d.v5.zonesl', []).length).toBe(1);
  });

  it('volver a empezar ho esborra tot', () => {
    const kv = new Mem(), fs = new FincaStore(kv);
    fs.store('finca3d.v5.zonesl', zones); kv.setItem('finca3d.onb.v1', '{}'); kv.setItem('altra.app', 'x');
    fs.reset();
    expect(kv.getItem(DOC_KEY)).toBeNull();
    expect(kv.getItem('finca3d.onb.v1')).toBeNull();
    expect(kv.getItem('altra.app')).toBe('x');
    expect(fs.doc.entities).toHaveLength(0);
  });
});

describe('exportació JSON', () => {
  it('exporta i torna a importar sense perdre res (ida i tornada)', () => {
    const fs = new FincaStore(new Mem());
    fs.store('finca3d.v5.zonesl', zones); fs.store('finca3d.v11.marcas', marks); fs.store('finca3d.v13.nombre', 'El Mas de Berenguer');
    fs.setOrigin(300000, 4500000);   // coordenades inventades
    const txt = exportJSON(fs.doc), back = parseImport(txt);
    expect(back).toEqual(fs.doc);
    expect(JSON.parse(txt).schema).toBe(1);
    expect(exportFileName(fs.doc, new Date('2027-02-28T12:00:00Z'))).toBe('finca-el-mas-de-berenguer-2027-02-28.json');
  });

  it('importa el «Copiar mis datos» del prototip', () => {
    const old = { 'finca3d.v5.zonesl': JSON.stringify(zones), 'finca3d.v11.marcas': JSON.stringify(marks), 'finca3d.v12.look': '2' };
    const d = parseImport(JSON.stringify(old));
    expect(d.entities.filter((e) => e.kind === 'marca')).toHaveLength(3);
    expect(d.prefs.aspecto).toBe(2);
  });

  it('rebutja fitxers que no són de la finca, amb un missatge clar', () => {
    expect(() => parseImport('no és json')).toThrow(/JSON válido/);
    expect(() => parseImport('{"a":1}')).toThrow(/No reconozco/);
    expect(() => parseImport(JSON.stringify({ app: 'app-camp', schema: 99, entities: [] }))).toThrow(/más nueva/);
  });
});
