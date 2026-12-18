/**
 * Tiny spring toolkit for the panda rig. Each spring is a damped harmonic oscillator
 * (frequency in Hz, damping ratio zeta): zeta = 1 settles without overshoot, < 1 overshoots
 * and rings out, which is what gives secondary motion its organic follow-through.
 */
export class Spring {
  x: number;
  v = 0;
  private w: number;
  private z: number;

  constructor(freq: number, zeta: number, x0 = 0) {
    this.x = x0;
    this.w = freq * Math.PI * 2;
    this.z = zeta;
  }

  /** Semi-implicit Euler with substeps so large frame gaps never explode. */
  step(target: number, dt: number): number {
    const w = this.w;
    const sub = Math.max(1, Math.ceil((dt * w) / 0.35));
    const h = dt / sub;
    const k = w * w;
    const c = 2 * this.z * w;
    for (let i = 0; i < sub; i++) {
      this.v += (k * (target - this.x) - c * this.v) * h;
      this.x += this.v * h;
    }
    return this.x;
  }

  tune(freq: number, zeta: number): void {
    this.w = freq * Math.PI * 2;
    this.z = zeta;
  }

  /** Instant velocity impulse (a poke, a landing). */
  kick(dv: number): void {
    this.v += dv;
  }

  set(x: number): void {
    this.x = x;
    this.v = 0;
  }
}

export function clamp(v: number, lo: number, hi: number): number {
  return v < lo ? lo : v > hi ? hi : v;
}

export function damp(current: number, target: number, lambda: number, dt: number): number {
  return current + (target - current) * (1 - Math.exp(-lambda * dt));
}

export function smoothstep(a: number, b: number, x: number): number {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
}
