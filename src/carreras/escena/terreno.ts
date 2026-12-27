/** Dónde se puede poner decorado: al costado de la pista, sin pisarla y sin encimarse. */
import type { V3 } from '../../scenes/encuadres';
import { muestraEn } from '../motor/pista';
import type { Pista } from '../motor/tipos';
import { PISO, anchoOcupado } from './cinta';

export class Terreno {
  private readonly puestos: { x: number; z: number; r: number }[] = [];
  readonly pista: Pista;
  constructor(pista: Pista) {
    this.pista = pista;
  }

  /** Si un círculo entra ahí sin tocar la pista ni lo ya puesto. */
  libre(x: number, z: number, r: number): boolean {
    for (const m of this.pista.muestras)
      if ((m.x - x) ** 2 + (m.z - z) ** 2 < (anchoOcupado(m) + r) ** 2) return false;
    return this.puestos.every((p) => (p.x - x) ** 2 + (p.z - z) ** 2 >= (p.r + r) ** 2);
  }

  ocupar(x: number, z: number, r: number): void {
    this.puestos.push({ x, z, r });
  }

  /** Lo pone si entra; dice si pudo. */
  poner(x: number, z: number, r: number, hacer: (pos: V3) => void): boolean {
    if (!this.libre(x, z, r)) return false;
    this.ocupar(x, z, r);
    hacer([x, PISO, z]);
    return true;
  }

  /**
   * Al costado de la pista a la altura de `s`: `lado` 1 es la izquierda y `lejos` son los metros desde
   * donde termina lo que ocupa la pista. `giro` deja a la cosa mirando a la pista.
   */
  costado(s: number, lado: 1 | -1, lejos: number): { x: number; z: number; giro: number } {
    const m = muestraEn(this.pista, s);
    const d = lado * (anchoOcupado(m) + lejos);
    return {
      x: m.x + m.tz * d,
      z: m.z - m.tx * d,
      giro: Math.atan2(-m.tz * lado, m.tx * lado),
    };
  }

  /** Pone algo redondo de radio `r` al costado, mirando a la pista. */
  alCostado(
    s: number,
    lado: 1 | -1,
    r: number,
    hacer: (pos: V3, giro: number) => void,
    corrido = 0,
  ): boolean {
    const { x, z, giro } = this.costado(s, lado, r + corrido + 0.05);
    return this.poner(x, z, r, (pos) => hacer(pos, giro));
  }
}
