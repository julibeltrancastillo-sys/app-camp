import { describe, expect, it } from 'vitest';
import { areaOf, bbox, centroid, inPoly } from '../src/geo/geom';

const sq: [number, number][] = [[0, 0], [10, 0], [10, 10], [0, 10]];
describe('geometria', () => {
  it('àrea, caixa, centre i punt dins', () => {
    expect(areaOf(sq)).toBe(100);
    expect(bbox(sq)).toEqual([0, 10, 0, 10]);
    expect(centroid(sq)).toEqual([5, 5]);
    expect(inPoly(5, 5, sq)).toBe(true);
    expect(inPoly(15, 5, sq)).toBe(false);
  });
});
