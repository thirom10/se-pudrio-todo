/** El escritorio visto desde un kart de diez centímetros: todo lo de siempre, pero gigante. */
import type { V3 } from '../../../scenes/encuadres';
import { azar } from '../../../scenes/guion/pedazos';
import { patasDeCarteles } from '../../escena/patasDeCarteles';
import { PISO } from '../../escena/cinta';
import { arcoDeLargada, tribuna } from '../../escena/comunes';
import type { Obra } from '../../escena/obra';
import { Terreno } from '../../escena/terreno';
import type { Pista } from '../../motor/tipos';
import { CARTELES_ESCRITORIO, MONITORES } from './carteles';

type Azar = () => number;

/** Una tecla, con la parte de arriba más chica. */
function tecla(o: Obra, x: number, z: number, ancho: number, color: string): void {
  o.bloque([x, 0.6, z], [ancho - 0.25, 0.8, 3.15], color);
  o.bloque([x, 1.4, z], [ancho - 0.8, 0.28, 2.6], color);
}

/** Teclado mecánico de 15 columnas; Escape y Enter, en otro color. Falta la F: se la llevó Juan. */
function teclado(o: Obra, pos: V3, giro: number): void {
  o.en(pos, giro, () => {
    o.bloque([0, 0, 0], [54, 0.7, 20], '#1c1f26');
    for (let f = 0; f < 5; f++)
      for (let c = 0; c < 15; c++) {
        const x = -24.5 + c * 3.5;
        const z = -7.2 + f * 3.55;
        if (f === 4 && c > 3 && c < 10) continue;
        if (f === 2 && c === 4) continue;
        const color =
          f === 0 && c === 0
            ? '#ff7b39'
            : f === 2 && c === 14
              ? '#ff4d4d'
              : (f + c) % 9 === 0
                ? '#59606e'
                : '#383d48';
        tecla(o, x, z, 3.5, color);
      }
    tecla(o, -1.75, 7, 21, '#383d48');
  });
}

function mouse(o: Obra, pos: V3, giro: number): void {
  o.en(pos, giro, () => {
    o.esfera([0, 1, 0], [4, 2.8, 6.4], '#2a2e37');
    o.caja([0, 3.4, 3], [0.7, 1, 1.8], '#ff7b39');
    for (let i = 0; i < 12; i++)
      o.caja([Math.sin(i * 0.5) * 2, 0.25, 7.5 + i * 2.1], [0.5, 0.5, 2.4], '#17191f', [
        0,
        Math.cos(i * 0.5) * 0.45,
        0,
      ]);
  });
}

function taza(o: Obra, [x, y, z]: V3): void {
  o.cilindro([x, y + 5, z], 5.2, 4.6, 10, '#efeadd', 24);
  o.cilindro([x, y + 9.9, z], 4.7, 4.7, 0.4, '#3a2213', 24);
  o.cilindro([x, y + 6, z], 5.12, 4.95, 1.6, '#d8372f', 24);
  for (let i = 0; i <= 8; i++) {
    const a = -1.35 + (i / 8) * 2.7;
    o.bocha([x + 4.6 + Math.cos(a) * 3, y + 5 + Math.sin(a) * 3.1, z], 0.72, '#efeadd');
  }
}

function mateYTermo(o: Obra, [x, y, z]: V3): void {
  o.bocha([x, y + 3.6, z], [4, 3.8, 4], '#7a4a26');
  o.cilindro([x, y + 6.9, z], 3, 3.3, 0.9, '#b9bdc4', 20);
  o.cilindro([x, y + 7.3, z], 2.7, 2.7, 0.3, '#5d7a35', 20);
  o.cilindro([x + 1.6, y + 9.4, z], 0.22, 0.22, 6.5, '#c9ccd0', 8, [0, 0, -0.32]);
  o.cilindro([x + 10, y + 8.5, z + 2], 3.1, 3.1, 17, '#2f6b4a', 20);
  o.cilindro([x + 10, y + 18.2, z + 2], 2.2, 3.1, 2.4, '#1c1f26', 20);
  o.cilindro([x + 10, y + 3, z + 2], 3.16, 3.16, 0.7, '#c9ccd0', 20);
  o.cilindro([x + 10, y + 14, z + 2], 3.16, 3.16, 0.7, '#c9ccd0', 20);
}

/** El pato de goma al que se le explican los bugs. */
function pato(o: Obra, pos: V3, giro: number): void {
  o.en(pos, giro, () => {
    const amarillo = '#ffd02e';
    o.esfera([0, 4, 0], [5, 4.2, 6.4], amarillo);
    o.cono([0, 6.2, -6], 2.6, 4.4, amarillo, 10, [-0.95, 0, 0]);
    for (const s of [1, -1]) o.esfera([s * 4.6, 4.6, -0.6], [1.2, 2.3, 3.6], '#f4bd12');
    o.esfera([0, 10.4, 2.6], 3.7, amarillo);
    o.esfera([0, 9.8, 6.5], [2.1, 0.75, 1.9], '#f0761f');
    for (const s of [1, -1]) {
      o.esfera([s * 1.6, 11.6, 5.5], 0.72, '#ffffff');
      o.esfera([s * 1.65, 11.6, 6.05], 0.4, '#14121a');
    }
  });
}

const LOMOS = ['#a5282f', '#2553a0', '#2f6b4a', '#c98a2b', '#5b3a7a', '#1c1f26'];

/** Pila de libros técnicos sin abrir. */
function libros(o: Obra, r: Azar, pos: V3, giro: number, cuantos: number): void {
  o.en(pos, giro, () => {
    let y = 0;
    for (let i = 0; i < cuantos; i++) {
      const alto = 1.5 + r() * 1.3;
      const color = LOMOS[Math.floor(r() * LOMOS.length)]!;
      const gira = (r() - 0.5) * 0.35;
      o.en([0, y, 0], gira, () => {
        o.bloque([0, 0.18, 0], [11.2, alto - 0.36, 7.8], '#efe8d6');
        o.bloque([0, 0, 0], [12, 0.2, 8.4], color);
        o.bloque([0, alto - 0.2, 0], [12, 0.2, 8.4], color);
        o.bloque([-5.95, 0, 0], [0.3, alto, 8.4], color);
        o.caja([-6.12, alto / 2, 0], [0.06, alto * 0.45, 4.6], '#f0d58a');
      });
      y += alto;
    }
  });
}

/** Lápiz acostado, mirando a +x. */
function lapiz(o: Obra, pos: V3, giro: number, color: string, largo = 18): void {
  const acostado: V3 = [0, 0, -Math.PI / 2];
  o.en(pos, giro, () => {
    o.cilindro([0, 0.75, 0], 0.75, 0.75, largo, color, 6, acostado);
    o.cono([largo / 2 + 1.1, 0.75, 0], 0.74, 2.2, '#e3bd8a', 6, acostado);
    o.cono([largo / 2 + 1.95, 0.75, 0], 0.22, 0.65, '#1c1f26', 6, acostado);
    o.cilindro([-largo / 2 - 0.4, 0.75, 0], 0.78, 0.78, 0.9, '#c9ccd0', 8, acostado);
    o.cilindro([-largo / 2 - 1.3, 0.75, 0], 0.72, 0.72, 1.1, '#ef8fa3', 8, acostado);
  });
}

function pendrive(o: Obra, pos: V3, giro: number, color: string): void {
  o.en(pos, giro, () => {
    o.bloque([0, 0, 0], [6, 1.4, 2.8], color);
    o.bloque([3.8, 0.25, 0], [2, 0.9, 2.1], '#c9ccd0');
    for (const z of [-0.5, 0.5]) o.caja([4, 1.17, z], [0.6, 0.04, 0.45], '#23262c');
  });
}

function lata(o: Obra, [x, y, z]: V3): void {
  o.cilindro([x, y + 6, z], 2.9, 2.9, 11, '#1c2430', 22);
  o.cilindro([x, y + 11.8, z], 2.5, 2.9, 0.7, '#c9ccd0', 22);
  o.cilindro([x, y + 0.3, z], 2.9, 2.5, 0.7, '#c9ccd0', 22);
  o.caja([x, y + 12.25, z + 0.6], [0.8, 0.12, 1.7], '#a3e635');
  o.cilindro([x, y + 3.2, z], 2.95, 2.95, 0.5, '#a3e635', 22);
}

function cactus(o: Obra, [x, y, z]: V3): void {
  o.cilindro([x, y + 2, z], 3, 2.2, 4, '#b8613c', 14);
  o.cilindro([x, y + 4.05, z], 2.7, 2.7, 0.2, '#4a3324', 14);
  o.bocha([x, y + 7.4, z], [2.1, 4, 2.1], '#4f8a4a');
  o.bocha([x + 2.2, y + 7.6, z], [1, 1.9, 1], '#5a9a54');
  o.bocha([x - 2, y + 8.6, z + 0.3], [0.9, 1.6, 0.9], '#5a9a54');
  o.bocha([x, y + 11.6, z], 0.7, '#ff7fa8', 0);
}

function auriculares(o: Obra, pos: V3, giro: number): void {
  o.en(pos, giro, () => {
    for (const s of [1, -1]) {
      o.cilindro([s * 6.4, 3, 0], 3, 3, 1.8, '#23262c', 18, [0, 0, Math.PI / 2]);
      o.cilindro([s * 5.3, 3, 0], 2.5, 2.7, 1, '#ff7b39', 18, [0, 0, Math.PI / 2]);
    }
    for (let i = 0; i <= 14; i++) {
      const a = (i / 14) * Math.PI;
      o.caja([Math.cos(a) * 6.9, 4.5 + Math.sin(a) * 7, 0], [0.7, 1.7, 1.7], '#383d48', [0, 0, a]);
    }
  });
}

function monitor(o: Obra, { x, z, giro, ancho }: (typeof MONITORES)[number]): void {
  const alto = ancho * 0.6;
  o.en([x, -0.12, z], giro, () => {
    o.bloque([0, 0, -3], [ancho * 0.45, 0.8, 11], '#1c1f26');
    o.bloque([0, 0, -4.4], [4.5, 12, 1.6], '#23262c');
    o.caja([0, 7 + alto / 2, -1.6], [ancho + 1.8, alto + 1.8, 2.2], '#1c1f26');
    // Papelitos pegados en el borde.
    o.caja([-ancho * 0.4, 6.6, -0.4], [3.4, 3.4, 0.05], '#ffe66b', [0, 0, 0.08]);
    o.caja([ancho * 0.31, 6.4, -0.4], [3.4, 3.4, 0.05], '#ff9ec4', [0, 0, -0.1]);
  });
}

const PAPELES = ['#ffe66b', '#ff9ec4', '#9be3a4', '#8fd3f5'];

export function decorarEscritorio(o: Obra, pista: Pista): void {
  const t = new Terreno(pista);
  const r = azar(404);
  // Las tablas de la madera.
  for (let z = -260; z <= 260; z += 26)
    for (let x = -240; x <= 440; x += 68)
      o.caja([x + ((z / 26) % 2 ? 20 : 0), PISO, z], [67, 0.02, 0.5], '#6f523d');
  arcoDeLargada(o, pista, '#23262c', '#ff7b39');
  tribuna(o, t, 16, -1, 24, azar(6));
  tribuna(o, t, -18, -1, 18, azar(12));
  patasDeCarteles(o, pista, CARTELES_ESCRITORIO);
  for (const c of CARTELES_ESCRITORIO) {
    const { x, z } = t.costado(c.s, c.lado, 0.8);
    t.ocupar(x, z, c.tam[0] / 2);
  }
  for (const m of MONITORES) {
    monitor(o, m);
    t.ocupar(m.x, m.z, m.ancho * 0.42);
  }

  // Lo grande, en su lugar.
  t.poner(43, 62, 21, (p) => teclado(o, p, Math.PI / 2 + 0.06));
  t.poner(196, 16, 13, (p) => pato(o, p, -0.7));
  t.poner(112, 44, 10, (p) => mouse(o, p, 0.5));
  t.poner(50, -40, 7, (p) => taza(o, p));
  t.poner(102, -52, 14, (p) => mateYTermo(o, p));
  t.poner(258, 86, 9, (p) => cactus(o, p));
  t.poner(270, -20, 9, (p) => auriculares(o, p, 1.9));
  t.poner(-26, 118, 5, (p) => lata(o, p));
  t.poner(120, 92, 5, (p) => lata(o, p));
  t.poner(200, -84, 9, (p) => libros(o, r, p, 0.4, 4));
  t.poner(98, 160, 9, (p) => libros(o, r, p, -0.3, 6));
  t.poner(-24, -70, 9, (p) => libros(o, r, p, 1.2, 5));
  t.poner(60, -138, 9, (p) => libros(o, r, p, 0.1, 3));

  // Lo que se fue juntando alrededor de la pista.
  const COLORES = ['#ffc83a', '#d8372f', '#2f6fae', '#3d7a55', '#ff7b39'];
  for (let s = 5; s < pista.largo; s += 11)
    for (const lado of [1, -1] as const) {
      const cual = r();
      const color = COLORES[Math.floor(r() * COLORES.length)]!;
      if (cual < 0.24)
        t.alCostado(s, lado, 7.5, (p, g) => lapiz(o, p, g + (r() - 0.5) * 0.7, color, 11));
      else if (cual < 0.4) t.alCostado(s, lado, 4, (p, g) => pendrive(o, p, g + r(), color));
      else if (cual < 0.52)
        t.alCostado(
          s,
          lado,
          8,
          (p, g) => libros(o, r, p, g + Math.PI / 2, 1 + Math.floor(r() * 4)),
          1,
        );
      else if (cual < 0.6) t.alCostado(s, lado, 3.6, (p) => lata(o, p), 1);
      else if (cual < 0.68) t.alCostado(s, lado, 3.8, (p) => cactus(o, p), 1);
      else if (cual < 0.86)
        t.alCostado(s, lado, 2.6, ([x, y, z]) => {
          // Bollo de papel: la primera versión de algo.
          o.bocha([x, y + 1.3, z], [1.6, 1.4, 1.5], '#efebe0', 0, [r() * 3, r() * 3, 0]);
          o.bocha([x + 1.4, y + 0.6, z + 0.9], 0.75, '#e3ded0', 0, [r() * 3, 0, 1]);
        });
      else
        t.alCostado(s, lado, 2.8, ([x, y, z], g) =>
          o.en([x, y, z], g + (r() - 0.5), () => {
            const c = PAPELES[Math.floor(r() * PAPELES.length)]!;
            for (let i = 0; i < 5; i++)
              o.bloque([0, i * 0.22, 0], [4, 0.22, 4], c, [0, i * 0.05, 0]);
          }),
        );
    }
  // Clips y migas sueltas.
  for (let i = 0; i < 90; i++) {
    const s = r() * pista.largo;
    t.alCostado(
      s,
      r() < 0.5 ? 1 : -1,
      0.6,
      ([x, y, z]) =>
        o.bocha([x, y + 0.2, z], 0.25 + r() * 0.35, r() < 0.5 ? '#c98a4a' : '#e3bd8a', 0, [
          r() * 3,
          r() * 3,
          0,
        ]),
      r() * 9,
    );
  }
}
