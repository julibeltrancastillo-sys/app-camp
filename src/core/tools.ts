/**
 * Sistema únic d'eines. Només hi pot haver UNA eina activa; totes les sortides (×, Esc, clic dret,
 * tornar a tocar l'eina, clic fora, canviar d'eina) passen per `exit()`, que crida una sola funció de tancament.
 *
 * Estats: inactiva (cap eina) → dibuixant (punts a mitges) / editant (eina oberta sense res a mitges).
 * Les eines «lleugeres» (tipus Paint: Zona de cultivo, Lugar, Agua…) s'obren i es tanquen sense «Hecho».
 */
export type ToolPhase = 'inactive' | 'editing' | 'drawing';

export interface ActiveTool {
  id: string;      // p. ex. 'cpick', 'mark', 'pdraw', 'limit'
  light: boolean;  // eina tipus Paint (sense Guardar/Cancelar)
  phase: Exclude<ToolPhase, 'inactive'>;
}

type Listener = (t: ActiveTool | null, prev: ActiveTool | null) => void;

export class ToolManager {
  private cur: ActiveTool | null = null;
  private listeners: Listener[] = [];
  private closer: ((reason: string) => void) | null = null;

  get active(): ActiveTool | null { return this.cur; }
  get phase(): ToolPhase { return this.cur ? this.cur.phase : 'inactive'; }
  is(id: string): boolean { return this.cur?.id === id; }

  /** Obre una eina. Si n'hi havia una altra d'oberta, es considera substituïda (sense passos intermedis). */
  begin(id: string, light: boolean): void {
    const prev = this.cur; this.cur = { id, light, phase: 'editing' };
    this.listeners.forEach((f) => f(this.cur, prev));
  }
  /** Marca si hi ha un dibuix a mitges (canvia què fa Esc: primer descarta el dibuix, després tanca). */
  setPhase(p: 'editing' | 'drawing'): void { if (this.cur) this.cur.phase = p; }
  /** L'eina s'ha tancat (des de qualsevol camí). */
  end(): void { const prev = this.cur; if (!prev) return; this.cur = null; this.listeners.forEach((f) => f(null, prev)); }

  /** La funció que sap tancar l'eina activa (la registra l'editor una sola vegada). */
  setCloser(fn: (reason: string) => void): void { this.closer = fn; }
  /** L'única porta de sortida. */
  exit(reason: string): void { if (this.cur && this.closer) this.closer(reason); }

  onChange(fn: Listener): () => void { this.listeners.push(fn); return () => { this.listeners = this.listeners.filter((f) => f !== fn); }; }
}
