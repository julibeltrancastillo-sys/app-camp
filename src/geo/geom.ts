/** Geometria plana en metres locals (x = est, z = sud). Funcions pures, sense Three.js. */
export type XZ = [number, number];
export type Ring = XZ[];

/** El punt (x, z) és dins de l'anell? (regla parell-senar) */
export function inPoly(x: number, z: number, r: readonly XZ[]): boolean {
  let c = false;
  for (let i = 0, j = r.length - 1; i < r.length; j = i++) {
    const [xi, zi] = r[i]!, [xj, zj] = r[j]!;
    if ((zi > z) !== (zj > z) && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) c = !c;
  }
  return c;
}

/** Àrea (m²) d'un anell, sense signe. */
export function areaOf(r: readonly XZ[]): number {
  let a = 0;
  for (let i = 0; i < r.length; i++) {
    const [x, z] = r[i]!, [x2, z2] = r[(i + 1) % r.length]!;
    a += x * z2 - x2 * z;
  }
  return Math.abs(a) / 2;
}

/** Mitjana dels vèrtexs (no és el centre de masses: es manté com al prototip). */
export function centroid(r: readonly XZ[]): XZ {
  return r.reduce<XZ>((a, [x, z]) => [a[0] + x / r.length, a[1] + z / r.length], [0, 0]);
}

/** [xmin, xmax, zmin, zmax] */
export function bbox(r: readonly XZ[]): [number, number, number, number] {
  let a = 1e9, b = -1e9, c = 1e9, d = -1e9;
  for (const [x, z] of r) { a = Math.min(a, x); b = Math.max(b, x); c = Math.min(c, z); d = Math.max(d, z); }
  return [a, b, c, d];
}
