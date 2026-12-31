/** La Técnica entera: el frente, el pasillo, el patio en pleno acto, la cancha, el taller y la cuadra. */
import type { V3 } from '../../../scenes/encuadres';
import { azar } from '../../../scenes/guion/pedazos';
import {
  AUTOS,
  arbol,
  auto,
  bondi,
  casa,
  cubiertas,
  jugador,
  postes,
  uno,
} from '../../escena/calle';
import type { Azar } from '../../escena/calle';
import { PISO, anchoOcupado } from '../../escena/cinta';
import { arcoDeLargada, tribuna } from '../../escena/comunes';
import type { Obra } from '../../escena/obra';
import { patasDeCarteles } from '../../escena/patasDeCarteles';
import { Terreno } from '../../escena/terreno';
import { muestraEn, puntoEn } from '../../motor/pista';
import type { Pista } from '../../motor/tipos';
import { CARTELES_ESCUELA } from './carteles';
import { PASILLO, PATIO } from './datos';
import { frenteDeLaEscuela } from './frente';
import { alumno, patriota } from './gente';
import { ACTO, FRENTE, KIOSCO, MASTIL, MURAL, PLAYON, TALLER, lugarDelFrente } from './lugares';
import { pasillo } from './pasillo';

/** Marca como ocupado un rectángulo, con círculos en grilla. */
function reservar(t: Terreno, x: number, z: number, ancho: number, fondo: number): void {
  const R = 4;
  const lugares = (largo: number) => {
    const n = Math.max(1, Math.round(largo / (R * 1.5)));
    return Array.from({ length: n }, (_, i) => ((i + 0.5) / n - 0.5) * largo);
  };
  for (const dx of lugares(ancho)) for (const dz of lugares(fondo)) t.ocupar(x + dx, z + dz, R);
}

/** El Cabildo de cartón pintado, mirando a -z, con los puntales a la vista. */
function cabildo(o: Obra, [x, y, z]: V3): void {
  o.en([x, y, z], Math.PI, () => {
    const [blanco, sombra] = ['#f7f3e6', '#6d5a3c'];
    o.bloque([0, 0, 0], [17, 1, 3], '#8a6a48');
    for (const p of [1, 4]) {
      o.bloque([0, p, -0.2], [15, 3, 0.16], blanco);
      for (let i = 0; i < 7; i++) {
        const w = p === 1 ? 1.35 : 1.2;
        o.bloque([-6.3 + i * 2.1, p + 0.1, -0.1], [w, 1.7, 0.06], sombra);
        o.cilindro([-6.3 + i * 2.1, p + 1.8, -0.1], w / 2, w / 2, 0.06, sombra, 14, [
          Math.PI / 2,
          0,
          0,
        ]);
      }
      o.bloque([0, p + 2.85, -0.1], [15.4, 0.18, 0.4], '#e3dcc6');
    }
    o.bloque([0, 7, -0.2], [3.2, 3.4, 0.16], blanco);
    o.cilindro([0, 9.1, -0.1], 0.62, 0.62, 0.06, '#fffbe8', 18, [Math.PI / 2, 0, 0]);
    o.caja([0, 9.28, -0.04], [0.07, 0.4, 0.04], '#17181b');
    o.caja([0.14, 9.1, -0.04], [0.3, 0.07, 0.04], '#17181b');
    o.bloque([0, 10.4, -0.2], [2.2, 1.4, 0.16], blanco);
    o.cono([0, 12.3, -0.2], 1.3, 1.2, '#b35a3a', 4, [0, Math.PI / 4, 0]);
    for (const s of [-5.5, 0, 5.5]) o.caja([s, 3, -1.3], [0.14, 6, 0.14], '#b98a52', [0.42, 0, 0]);
  });
}

/** El acto: la formación por cursos, el Cabildo, la mesa del sonido que no anda y los pastelitos. */
function acto(o: Obra, t: Terreno, r: Azar): void {
  const { x, z } = ACTO;
  o.caja([x, PISO + 0.02, z + 1], [64, 0.04, 31], '#b56f56');
  for (let k = -28; k <= 28; k += 8)
    o.caja([x + k, PISO + 0.05, z + 1], [0.12, 0.02, 31], '#e3c4ac');
  reservar(t, x, z + 1, 64, 30);
  cabildo(o, [x, PISO, z + 14]);
  patriota(o, [x - 3.4, PISO + 1, z + 13], Math.PI, '#2b5e95');
  patriota(o, [x + 2.6, PISO + 1, z + 13], Math.PI - 0.3, '#7a2f3a');
  for (let c = 0; c < 6; c++)
    for (let f = 0; f < 5; f++)
      for (const l of [-0.5, 0.5])
        if (r() < 0.93)
          alumno(
            o,
            [x - 14 + c * 5.4 + l * 1.1, PISO, z + 4 - f * 2.1 + r() * 0.3],
            // Los del fondo miran la carrera, no el acto.
            f > 2 && r() < 0.7 ? Math.PI + (r() - 0.5) : (r() - 0.5) * 0.4,
            r,
            f > 2,
          );
  // Guirnaldas celestes y blancas, del mástil al Cabildo.
  for (let i = 0; i < 26; i++) {
    const k = i / 25;
    const alto = 9 - Math.sin(k * Math.PI) * 2.2;
    o.caja(
      [MASTIL[0] + k * 34, PISO + alto, MASTIL[2] - 1 - k * 5],
      [0.7, 0.5, 0.04],
      i % 2 ? '#ffffff' : '#74b2e2',
    );
  }
  // Mesa de los pastelitos.
  o.en([x + 24, PISO, z - 9], Math.PI, () => {
    o.bloque([0, 0.85, 0], [4.4, 0.08, 1.2], '#f7f7f2');
    for (const s of [-2, 2]) o.bloque([s, 0, 0], [0.1, 0.85, 1], '#8b8f94');
    for (let i = 0; i < 12; i++)
      o.bocha([-1.9 + (i % 6) * 0.72, 1.02, i < 6 ? -0.25 : 0.3], [0.22, 0.13, 0.22], '#c98a3a', 0);
    jugador(o, [-0.8, 0, -1], 0, '#d9455f');
    jugador(o, [1, 0, -1], 0.2, '#e8e4da');
  });
}

/** Banderines celestes y blancos cruzando la pista, de poste a poste. */
function banderines(o: Obra, t: Terreno): void {
  const { pista } = t;
  for (let s = PATIO.desde + 14; s < PATIO.hasta; s += 27) {
    const p = puntoEn(pista, s, 0);
    const medio = anchoOcupado(muestraEn(pista, s)) + 0.5;
    o.en([p.x, PISO, p.z], p.rumbo, () => {
      for (const l of [1, -1]) o.cilindro([l * medio, 3.6, 0], 0.09, 0.12, 7.2, '#e8e4da', 8);
      const CUANTOS = 17;
      for (let i = 0; i < CUANTOS; i++) {
        const k = ((i + 0.5) / CUANTOS) * 2 - 1;
        const y = 5.7 + k * k * 1.3;
        const color = i % 2 ? '#ffffff' : '#74b2e2';
        o.caja([k * medio, y + 0.42, 0], [(medio * 2) / CUANTOS, 0.05, 0.05], '#e8e4da');
        o.caja([k * medio, y, 0], [0.78, 0.5, 0.05], color);
        o.caja([k * medio, y - 0.26, 0], [0.5, 0.5, 0.05], color, [0, 0, Math.PI / 4]);
      }
    });
    for (const l of [1, -1] as const) {
      const q = t.costado(s, l, 0.5);
      t.ocupar(q.x, q.z, 0.3);
    }
  }
}

/** La cancha de básquet del patio, adentro de la horquilla. */
function cancha(o: Obra, [x, , z]: V3, r: Azar): void {
  o.en([x, PISO, z], 0, () => {
    o.caja([0, 0.03, 0], [46, 0.04, 17], '#2f7d6b');
    o.caja([0, 0.05, 0], [0.14, 0.03, 16], '#f7f3e6');
    for (const s of [1, -1]) {
      o.caja([0, 0.05, s * 8], [44, 0.03, 0.14], '#f7f3e6');
      o.caja([s * 22, 0.05, 0], [0.14, 0.03, 16], '#f7f3e6');
      o.caja([s * 19, 0.05, 0], [6, 0.03, 5], '#c9743f');
      // Jirafa, tablero y aro.
      o.bloque([s * 23.4, 0, 0], [0.4, 3.6, 0.4], '#2b5e95');
      o.caja([s * 22.5, 3.5, 0], [2.2, 0.18, 0.18], '#2b5e95');
      o.caja([s * 21.4, 3.9, 0], [0.1, 1.3, 2.1], '#f7f7f2');
      o.caja([s * 21.33, 3.7, 0], [0.04, 0.5, 0.7], '#d8372f');
      o.cilindro([s * 20.95, 3.4, 0], 0.32, 0.32, 0.06, '#f0761f', 12);
    }
    o.bocha([-18.6, 3.9, 0.3], 0.22, '#f0761f');
    for (let i = 0; i < 8; i++)
      jugador(
        o,
        [-17 + (i % 4) * 3 + r() * 2, 0.04, -4 + Math.floor(i / 4) * 6 + r() * 2],
        r() * 6,
        i % 2 ? '#f2efe6' : '#d8372f',
      );
  });
}

/** Fútbol cinco en el playón, en el descanso de la hora libre. */
function playon(o: Obra, [x, , z]: V3): void {
  o.en([x, PISO, z], 0, () => {
    o.caja([0, 0.03, 0], [38, 0.04, 22], '#3f6f9e');
    for (const s of [1, -1]) {
      o.caja([0, 0.05, s * 10.4], [36, 0.03, 0.16], '#f2efe6');
      o.caja([s * 18, 0.05, 0], [0.16, 0.03, 20.8], '#f2efe6');
      for (const p of [-2, 2]) o.cilindro([s * 18, 1.1, p], 0.08, 0.08, 2.2, '#f2efe6', 8);
      o.cilindro([s * 18, 2.2, 0], 0.08, 0.08, 4.1, '#f2efe6', 8, [Math.PI / 2, 0, 0]);
      // Alambrado del costado.
      for (let k = -18; k <= 18; k += 4) o.bloque([k, 0, s * 11.4], [0.1, 3.4, 0.1], '#5d636d');
      for (const y of [0.4, 1.4, 2.4, 3.35]) o.caja([0, y, s * 11.4], [36, 0.04, 0.04], '#8b9299');
    }
    o.caja([0, 0.05, 0], [0.16, 0.03, 20.8], '#f2efe6');
    o.esfera([4, 0.3, 1], 0.24, '#f7f5ee');
    // Los de la selección contra los de la promo.
    for (let i = 0; i < 10; i++)
      jugador(
        o,
        [Math.sin(i * 2.4) * 14, 0.04, Math.cos(i * 1.7) * 8],
        i * 1.3,
        i % 2 ? '#7a2f8a' : '#74b2e2',
      );
  });
}

/** Galpón con techo diente de sierra, abierto a los dos lados: tornos, morsas y un auto a medias. */
function taller(o: Obra): void {
  const { x, z, ancho, fondo, alto } = TALLER;
  o.en([x, PISO, z], 0, () => {
    o.caja([0, 0.04, 0], [ancho, 0.06, fondo], '#7d8288');
    for (const s of [1, -1]) {
      o.bloque([s * (ancho / 2), 0, 0], [0.4, alto, fondo], '#b9674f');
      for (let k = -1; k <= 1; k++)
        o.bloque([k * (ancho / 3), 0, s * (fondo / 2)], [0.5, alto, 0.5], '#8b3f34');
      o.bloque([0, alto - 1.9, s * (fondo / 2)], [ancho, 2.3, 0.24], '#b9674f');
    }
    for (let i = 0; i < 6; i++) {
      const cx = -ancho / 2 + (ancho / 6) * (i + 0.5);
      const w = ancho / 6;
      o.caja([cx, alto + 1.15, 0], [Math.hypot(w, 1.9), 0.16, fondo + 0.6], '#9aa1ab', [
        0,
        0,
        Math.atan2(1.9, w),
      ]);
      o.caja([cx + w / 2, alto + 1.1, 0], [0.12, 1.7, fondo], '#bfe0ee');
    }
    // Tornos en fila.
    for (let i = 0; i < 4; i++)
      o.en([-12 + i * 5, 0, -4], 0, () => {
        o.bloque([0, 0, 0], [3, 0.9, 1], '#3b6b57');
        o.bloque([-1, 0.9, 0], [1, 0.9, 0.9], '#2f5546');
        o.cilindro([-0.3, 1.3, 0], 0.26, 0.26, 0.4, '#c9ccd0', 12, [0, 0, Math.PI / 2]);
        o.caja([0.5, 1.3, 0], [1.4, 0.12, 0.12], '#c9ccd0');
        o.bloque([1.2, 0.9, 0], [0.4, 0.6, 0.6], '#2f5546');
      });
    // Banco de trabajo y el kart de cuarto año.
    o.bloque([-8, 0, 5], [7, 0.95, 1.2], '#8a5a36');
    for (let i = 0; i < 4; i++) o.bloque([-10.6 + i * 1.8, 0.95, 5], [0.4, 0.4, 0.5], '#2f6fae');
    o.en([9, 0.5, 3.4], 0.3, () => auto(o, '#e0b23a'));
    for (const k of [7.4, 10.6]) o.bloque([k, 0, 3.4], [0.4, 0.56, 1.2], '#5d636d');
    for (const [k, c] of [
      [-3, '#2b5e95'],
      [3.5, '#2b5e95'],
      [12.4, '#d9812f'],
    ] as const)
      jugador(o, [k, 0.06, 1], k, c);
  });
}

/** El kiosco de enfrente: la casita de ladrillo con techo de chapa. */
function kiosco(o: Obra): void {
  o.bloque([0, 0, -1.8], [6.4, 3.6, 3.5], '#96543e');
  o.caja([0, 3.75, 0.2], [7.4, 0.14, 7], '#c3bba9', [0.09, 0, 0]);
  for (const x of [-3.3, 3.3]) o.bloque([x, 0, 3.3], [0.12, 3.4, 0.12], '#ddd8c8');
  o.caja([0, 3.1, 0.04], [6.2, 1.1, 0.1], '#12492f');
  for (const x of [-1.6, 1.4]) {
    o.bloque([x, 0.44, 2.5], [2, 0.08, 0.5], '#c9c5b8');
    for (const s of [-0.8, 0.8]) o.bloque([x + s, 0, 2.5], [0.1, 0.44, 0.4], '#b8b3a4');
  }
  o.cilindro([2, 4.4, -2.2], 0.55, 0.55, 1.2, '#2f62a8', 14);
}

export function decorarEscuela(o: Obra, pista: Pista): void {
  const t = new Terreno(pista);
  const r = azar(1982);
  arcoDeLargada(o, pista, '#d79f38', '#f7f3e6');

  // El frente, con el fondo que da al patio y el mural.
  const frente = lugarDelFrente(pista);
  o.en(frente.pos, frente.giro, () => frenteDeLaEscuela(o), FRENTE.escala);
  o.bloque([MURAL.x - 0.7, PISO, MURAL.z + 2], [1.2, 9, 40], '#d8d2c4');
  o.bloque([MURAL.x - 0.7, PISO + 9, MURAL.z + 2], [1.5, 0.2, 40.4], '#a39c90');
  reservar(t, 16.5, 25, 13, 52);
  reservar(t, 26, MURAL.z, 3, 22);

  pasillo(o, t, azar(6));
  patasDeCarteles(o, pista, CARTELES_ESCUELA);
  for (const c of CARTELES_ESCUELA) {
    const { x, z } = t.costado(c.s, c.lado, 0.8);
    t.ocupar(x, z, c.tam[0] / 2);
    // Y que nada lo tape de lejos.
    for (const antes of [6, 11]) {
      const p = t.costado(c.s - antes, c.lado, 1.4);
      t.ocupar(p.x, p.z, 1.6);
    }
  }
  acto(o, t, azar(25));
  cancha(o, [92, PISO, 18.5], azar(3));
  reservar(t, 92, 18.5, 48, 14);
  taller(o);
  reservar(t, TALLER.x, TALLER.z, TALLER.ancho, TALLER.fondo);
  playon(o, [PLAYON.x, PISO, PLAYON.z]);
  reservar(t, PLAYON.x, PLAYON.z, 38, 22);

  tribuna(o, t, 12, -1, 26, azar(5));
  tribuna(o, t, -22, -1, 20, azar(9));
  const k = t.costado(KIOSCO.s, KIOSCO.lado, 4);
  o.en([k.x, PISO, k.z], k.giro, () => kiosco(o));
  t.ocupar(k.x, k.z, 5.4);
  t.alCostado(-46, 1, 5.4, (p, g) => o.en(p, g, () => bondi(o)));
  t.alCostado(690, -1, 5.4, (p, g) => o.en(p, g, () => bondi(o)));
  for (const [a, b, l] of [
    [78, 104, -1],
    [424, 440, 1],
    [570, 610, -1],
    [760, 790, -1],
  ] as const)
    cubiertas(o, t, a, b, l);
  postes(o, t, (s) => s > PASILLO.hasta + 10 || s < PASILLO.desde - 6);

  banderines(o, t);

  // Alumnos que se escaparon del acto para ver la carrera.
  for (let s = PATIO.desde - 20; s < PATIO.hasta + 40; s += 2.4)
    for (const lado of [1, -1] as const)
      if (r() < 0.42)
        t.alCostado(s, lado, 0.45, (p, g) => alumno(o, p, g + (r() - 0.5) * 0.6, r), 0.2 + r());

  // La cuadra: autos, casas del lado de afuera y árboles donde quede lugar.
  const calle = (s: number) => s < PASILLO.desde - 16 || s > 640;
  const patio = (s: number) => s > PATIO.desde + 20 && s < PATIO.hasta - 6;
  for (let s = 6; s < pista.largo; s += 19)
    if (calle(s) && r() < 0.5)
      t.alCostado(s, -1, 2.3, (p, g) => o.en(p, g, () => auto(o, uno(r, AUTOS), r() < 0.3)));
  for (const corrido of [3, 17])
    for (let s = 0; s < pista.largo; s += 10.5)
      if (!patio(s))
        t.alCostado(s, -1, 5, (p, g) => o.en(p, g, () => casa(o, r)), corrido + r() * 3);
  for (let s = 3; s < pista.largo; s += 9)
    for (const lado of [1, -1] as const)
      if (r() < (patio(s) ? 0.3 : 0.75))
        t.alCostado(s, lado, 1.1, (p) => arbol(o, r, p), 0.4 + r() * 5);
}
