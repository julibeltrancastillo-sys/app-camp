/** Desfer/refer de tota la finca: pila d'instantànies del model (fins a `max` passos enrere). */
export class History {
  private stack: string[];
  private pos = 0;
  constructor(initial: string, private max = 15) { this.stack = [initial]; }
  get current(): string { return this.stack[this.pos]!; }
  get canUndo(): boolean { return this.pos > 0; }
  get canRedo(): boolean { return this.pos < this.stack.length - 1; }
  /** Afegeix un estat nou (si és diferent de l'actual) i descarta el «refer». */
  push(s: string): boolean {
    if (s === this.current) return false;
    this.stack = this.stack.slice(0, this.pos + 1); this.stack.push(s);
    if (this.stack.length > this.max + 1) this.stack.shift();
    this.pos = this.stack.length - 1; return true;
  }
  undo(): string | null { if (!this.canUndo) return null; this.pos--; return this.current; }
  redo(): string | null { if (!this.canRedo) return null; this.pos++; return this.current; }
}
