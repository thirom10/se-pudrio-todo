/**
 * El radar: el laberinto alrededor de uno, girado para que arriba sea adelante, o entero con el norte fijo. Muestra
 * solo lo que uno sabría (`motor/radar.ts`). Dibuja sobre cualquier canvas.
 */
import { CELDA } from '../motor/constantes';
import type { Laberinto } from '../motor/laberinto';
import { loQueViene, seSabeDe } from '../motor/radar';
import { PODERES } from '../motor/poderes';
import type { Partida } from '../motor/tipos';
import { colorDe } from '../estado';
import { ZONAS, zonaDe } from '../escena/laberinto3d';

export interface Vista {
  /** El tanque que queda en el medio. */
  quien: number;
  x: number;
  z: number;
  /** Para dónde mira la cámara: queda arriba. */
  rumbo: number;
  /** Para dónde está el tanque y para dónde apunta. */
  casco: number;
  torreta: number;
  /** El mapa entero en vez de lo de alrededor. */
  entero: boolean;
}

/** Metros que entran del medio al borde del radar. */
export const ALCANCE = 25;

type Lienzo = CanvasRenderingContext2D;

/** De un lugar del laberinto a la pantalla. A la izquierda del tanque está +x: por eso el signo. */
export function proyectar(
  v: Pick<Vista, 'x' | 'z' | 'rumbo' | 'entero'>,
  lab: Laberinto,
  lado: number,
) {
  const medio = lado / 2;
  if (v.entero) {
    const k = (lado * 0.94) / Math.max(lab.ancho, lab.largo);
    return {
      k,
      a: (x: number, z: number): [number, number] => [
        medio - (x - lab.ancho / 2) * k,
        medio - (z - lab.largo / 2) * k,
      ],
      rumbo: (r: number) => -r,
    };
  }
  const k = medio / ALCANCE;
  const [s, c] = [Math.sin(v.rumbo), Math.cos(v.rumbo)];
  return {
    k,
    a: (x: number, z: number): [number, number] => {
      const [dx, dz] = [x - v.x, z - v.z];
      return [medio - (dx * c - dz * s) * k, medio - (dx * s + dz * c) * k];
    },
    rumbo: (r: number) => v.rumbo - r,
  };
}

export function dibujarRadar(g: Lienzo, s: Partida, v: Vista, lado: number): void {
  const { lab } = s;
  const { k, a, rumbo } = proyectar(v, lab, lado);
  g.save();
  g.clearRect(0, 0, lado, lado);
  if (!v.entero) {
    g.beginPath();
    g.arc(lado / 2, lado / 2, lado / 2 - 2, 0, Math.PI * 2);
    g.clip();
  }
  g.fillStyle = '#10131cd9';
  g.fillRect(0, 0, lado, lado);
  // El piso de cada zona, para ubicarse con los gigantes de las esquinas.
  g.globalAlpha = 0.3;
  for (const [fx, fz] of [
    [0, 0],
    [1, 0],
    [0, 1],
    [1, 1],
  ] as const) {
    const [w, d] = [lab.ancho / 2, lab.largo / 2];
    g.fillStyle = ZONAS[fx + fz * 2]!.color;
    g.beginPath();
    for (const [x, z] of [
      [fx * w, fz * d],
      [(fx + 1) * w, fz * d],
      [(fx + 1) * w, (fz + 1) * d],
      [fx * w, (fz + 1) * d],
    ] as const)
      g.lineTo(...a(x, z));
    g.fill();
  }
  g.globalAlpha = 1;
  g.lineWidth = Math.max(2, k * 0.6);
  g.lineCap = 'round';
  for (const p of lab.paredes) {
    const [x, z] = [p.x + p.w / 2, p.z + p.d / 2];
    const acostada = p.w > p.d;
    g.strokeStyle = '#eef1f8';
    g.beginPath();
    g.moveTo(...a(acostada ? p.x : x, acostada ? z : p.z));
    g.lineTo(...a(acostada ? p.x + p.w : x, acostada ? z : p.z + p.d));
    g.stroke();
  }
  const punto = (x: number, z: number, radio: number, color: string) => {
    g.fillStyle = color;
    g.beginPath();
    g.arc(...a(x, z), radio, 0, Math.PI * 2);
    g.fill();
  };
  for (const c of s.cajas) {
    const [x, y] = a(c.x, c.z);
    const m = Math.max(3.5, k * 0.7);
    g.fillStyle = PODERES[c.tipo].color;
    g.fillRect(x - m, y - m, m * 2, m * 2);
  }
  const yo = s.tanques[v.quien]!;
  for (const m of s.minas)
    if (m.duenio === v.quien) punto(m.x, m.z, Math.max(2.5, k * 0.4), '#ff5a4a');
  for (const p of loQueViene(s, yo)) punto(p.tiro.x, p.tiro.z, Math.max(2.5, k * 0.35), '#ff3b2e');

  for (const t of s.tanques) {
    if (t !== yo && !seSabeDe(s, yo, t)) continue;
    if (!t.vive) continue;
    const propio = t === yo;
    const [x, y] = a(propio ? v.x : t.x, propio ? v.z : t.z);
    const m = Math.max(5, k * (v.entero ? 1.5 : 1));
    // El cañón, para saber a dónde apunta.
    const hacia = rumbo(propio ? v.torreta : t.torreta);
    g.strokeStyle = propio ? '#ffffff' : colorDe(t.n);
    g.lineWidth = 2.5;
    g.beginPath();
    g.moveTo(x, y);
    g.lineTo(x + Math.sin(hacia) * m * 2.3, y - Math.cos(hacia) * m * 2.3);
    g.stroke();
    g.save();
    g.translate(x, y);
    g.rotate(rumbo(propio ? v.casco : t.rumbo));
    g.fillStyle = colorDe(t.n);
    g.strokeStyle = propio ? '#ffffff' : '#0b0d14';
    g.lineWidth = 2;
    g.beginPath();
    g.moveTo(0, -m * 1.35);
    g.lineTo(m, m);
    g.lineTo(0, m * 0.55);
    g.lineTo(-m, m);
    g.closePath();
    g.fill();
    g.stroke();
    g.restore();
  }
  g.restore();
}

/** En qué zona está, para el cartelito de abajo del radar. */
export const lugarDe = (lab: Laberinto, x: number, z: number): string =>
  `Zona de ${ZONAS[zonaDe(lab, x, z)]!.nombre}`.replace('de el ', 'del ');

/** Cuántas celdas tiene de lado lo que muestra el radar: para las pruebas y la ayuda. */
export const CELDAS_QUE_ENTRAN = (ALCANCE * 2) / CELDA;
