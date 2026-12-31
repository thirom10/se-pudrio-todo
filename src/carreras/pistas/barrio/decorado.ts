/** El barrio: casas bajas, árboles, postes con cables, la canchita, el tanque y el bondi. */
import type { V3 } from '../../../scenes/encuadres';
import { azar } from '../../../scenes/guion/pedazos';
import {
  AUTOS,
  arbol,
  auto,
  bondi,
  casa,
  choripanes,
  cubiertas,
  jugador,
  postes,
  uno,
} from '../../escena/calle';
import { arcoDeLargada, tribuna } from '../../escena/comunes';
import type { Obra } from '../../escena/obra';
import { Terreno } from '../../escena/terreno';
import type { Pista } from '../../motor/tipos';
import { patasDeCarteles } from '../../escena/patasDeCarteles';
import { CARTELES_BARRIO } from './carteles';

/** La canchita del medio, con los arcos y el picado parado por el paso de los karts. */
function canchita(o: Obra, [x, y, z]: V3, giro: number): void {
  o.en([x, y, z], giro, () => {
    o.caja([0, 0.03, 0], [26, 0.04, 40], '#b08a58');
    for (const s of [1, -1]) {
      o.caja([0, 0.06, s * 19.8], [26, 0.02, 0.18], '#f2efe6');
      o.caja([s * 12.8, 0.06, 0], [0.18, 0.02, 39.6], '#f2efe6');
      for (const p of [-2.6, 2.6]) o.cilindro([p, 1.25, s * 19.6], 0.08, 0.08, 2.5, '#f2efe6', 8);
      o.cilindro([0, 2.5, s * 19.6], 0.08, 0.08, 5.3, '#f2efe6', 8, [0, 0, Math.PI / 2]);
    }
    o.caja([0, 0.06, 0], [26, 0.02, 0.18], '#f2efe6');
    o.esfera([1.4, 0.3, 2], 0.26, '#f7f5ee');
    const equipo = ['#3d8fd1', '#d8372f'];
    for (let i = 0; i < 8; i++)
      jugador(o, [Math.sin(i * 2.4) * 8, 0.04, Math.cos(i * 1.7) * 13], i * 1.3, equipo[i % 2]!);
  });
}

/** El tanque de agua que se ve desde cualquier lado. */
function tanque(o: Obra, [x, y, z]: V3): void {
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    o.cilindro([x + Math.cos(a) * 3, y + 6.5, z + Math.sin(a) * 3], 0.32, 0.42, 13, '#c9c2b2', 8);
  }
  o.cilindro([x, y + 6.5, z], 0.9, 0.9, 13, '#bdb6a6', 10);
  o.cilindro([x, y + 13.2, z], 4.6, 3.2, 1.2, '#d8d1c0', 16);
  o.cilindro([x, y + 16, z], 4.6, 4.6, 4.6, '#e6dfcf', 16);
  o.cilindro([x, y + 15.2, z], 4.65, 4.65, 1, '#6fb7dd', 16);
  o.cilindro([x, y + 17.2, z], 4.65, 4.65, 1, '#6fb7dd', 16);
  o.cono([x, y + 19.3, z], 5, 2, '#b35a3a', 16);
}

export function decorarBarrio(o: Obra, pista: Pista): void {
  const t = new Terreno(pista);
  const r = azar(2024);
  arcoDeLargada(o, pista, '#d8372f', '#f2efe6');
  tribuna(o, t, 14, 1, 24, azar(5));
  tribuna(o, t, -20, 1, 18, azar(9));

  patasDeCarteles(o, pista, CARTELES_BARRIO);
  for (const c of CARTELES_BARRIO) {
    const { x, z } = t.costado(c.s, c.lado, 0.8);
    t.ocupar(x, z, c.tam[0] / 2);
  }

  // Lo que va en un lugar fijo, primero.
  t.poner(-48, 30, 24, (p) => canchita(o, p, 0));
  t.poner(-52, 92, 8, (p) => tanque(o, p));
  t.alCostado(530, 1, 4, (p, g) => choripanes(o, p, g));
  t.alCostado(46, -1, 3, (p, g) => choripanes(o, p, g));
  t.alCostado(300, 1, 5.4, (p, g) => o.en(p, g, () => bondi(o)));
  t.alCostado(655, 1, 5.4, (p, g) => o.en(p, g, () => bondi(o)));
  for (const [a, b, l] of [
    [140, 175, 1],
    [388, 412, 1],
    [478, 505, 1],
    [796, 835, 1],
  ] as const)
    cubiertas(o, t, a, b, l);
  postes(o, t);

  // Autos estacionados contra el cordón, y las casas en fila atrás.
  for (let s = 6; s < pista.largo; s += 23)
    for (const lado of [1, -1] as const)
      if (r() < 0.34)
        t.alCostado(s + r() * 8, lado, 2.3, (p, g) =>
          o.en(p, g, () => auto(o, uno(r, AUTOS), r() < 0.3)),
        );
  for (let s = 0; s < pista.largo; s += 9.5)
    for (const lado of [1, -1] as const)
      if (
        !t.alCostado(
          s,
          lado,
          4.6,
          (p, g) => o.en(p, g, () => o.en([0, 0, 3.4], 0, () => casa(o, r))),
          3.2,
        )
      )
        t.alCostado(s, lado, 1.4, (p) => arbol(o, r, p), 0.4);
  for (let s = 4; s < pista.largo; s += 8)
    for (const lado of [1, -1] as const)
      if (r() < 0.7) t.alCostado(s, lado, 1.1, (p) => arbol(o, r, p), r() * 2);
  // Segunda fila, para que no se vea el fin del mundo.
  for (let s = 0; s < pista.largo; s += 13)
    for (const lado of [1, -1] as const)
      t.alCostado(
        s,
        lado,
        5,
        (p, g) => o.en(p, g + (r() - 0.5) * 0.4, () => casa(o, r)),
        15 + r() * 8,
      );
}
