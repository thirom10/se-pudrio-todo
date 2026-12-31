/**
 * El frente de la Escuela Técnica Nº1 «Malvinas Argentinas», con las medidas del escenario de las
 * peleas (`stages/escuela/Edificio.tsx`) en piezas lisas. Mira a +z; los carteles van en `Extras`.
 */
import type { Obra } from '../../escena/obra';

const AMARILLO = '#d79f38';
const SOMBRA = '#b07c24';
const CREMA = '#d9d2b4';
const CEMENTO = '#a39c90';
const ROJO = '#a4493a';
const VIDRIO = '#46565f';

function reja(o: Obra, x0: number, x1: number, y0: number, y1: number, hojas: number, z = -6.86) {
  const [w, h] = [x1 - x0, y1 - y0];
  const x = (x0 + x1) / 2;
  for (const y of [y0 + 0.05, y1 - 0.62, y1 - 0.04]) o.caja([x, y, z], [w, 0.09, 0.08], CREMA);
  for (let i = 0; i <= hojas; i++)
    o.caja([x0 + (w / hojas) * i, y0 + h / 2, z], [0.09, h, 0.09], CREMA);
  for (let y = y0 + 0.25; y < y1 - 0.1; y += 0.25) o.caja([x, y, z + 0.04], [w, 0.03, 0.03], CREMA);
}

function moto(o: Obra, x: number, color: string): void {
  o.en([x, 0.42, -5.4], 1.4, () => {
    for (const z of [-0.62, 0.62])
      o.cilindro([0, 0.3, z], 0.3, 0.3, 0.12, '#17181b', 12, [0, 0, Math.PI / 2]);
    o.caja([0, 0.62, 0], [0.24, 0.3, 0.9], color);
    o.caja([0, 0.85, -0.3], [0.24, 0.12, 0.6], '#1c1d20');
    o.caja([0, 1.02, 0.48], [0.6, 0.05, 0.06], '#8b8f94');
  });
}

export function frenteDeLaEscuela(o: Obra): void {
  // Descanso, escalones y la rampa roja con barandas.
  o.bloque([4, 0, -5.7], [26, 0.42, 3.6], CEMENTO);
  o.bloque([-0.95, 0, -3.8], [9.7, 0.28, 0.7], '#b1aa9d');
  o.bloque([-0.95, 0, -3.3], [9.7, 0.14, 0.6], '#b1aa9d');
  for (const z of [-3.42, -4.82]) {
    o.caja([-9.7, 0.42, z], [6.6, 0.84, 0.16], ROJO, [0, 0, 0.05]);
    for (const y of [1.05, 1.35]) o.caja([-9.7, y, z], [6.6, 0.06, 0.06], CREMA, [0, 0, 0.05]);
    for (let i = 0; i < 6; i++) o.bloque([-12.7 + i * 1.2, 0.7, z], [0.06, 0.62, 0.06], CREMA);
  }
  o.caja([-9.7, 0.2, -4.1], [6.6, 0.1, 1.4], CEMENTO, [0, 0, 0.06]);

  // La pared de vidrio, las columnas y las bandas amarillas.
  o.bloque([0.6, 0, -7.35], [19.8, 6.9, 0.7], VIDRIO);
  for (const x of [-9, -3.5, 2.17]) o.bloque([x, 0.4, -6.9], [0.36, 6.5, 0.4], AMARILLO);
  o.caja([-3.45, 3.66, -7], [11.5, 1.08, 0.4], AMARILLO);
  o.caja([6.4, 3.26, -7], [8.4, 0.3, 0.4], SOMBRA);
  o.caja([-3.45, 6.65, -7], [11.5, 0.55, 0.44], AMARILLO);
  o.caja([-3.45, 6.96, -7], [11.5, 0.08, 0.6], CEMENTO);
  reja(o, -8.95, -3.68, 0.42, 3.12, 4);
  reja(o, -8.95, -3.68, 4.2, 6.38, 4);
  reja(o, -3.3, 1.98, 4.2, 6.38, 3);
  reja(o, -3.3, 1.98, 0.42, 3.12, 4);
  reja(o, 2.36, 10.45, 0.42, 3.12, 5);
  o.caja([-1.4, 1.5, -6.9], [1.2, 2.1, 0.06], '#23272a');

  // El ala de bloques, con las ventanitas.
  o.bloque([-12.5, 0, -6.6], [7, 7, 2.2], '#8e8a80');
  o.bloque([-12.5, 7, -6.6], [7.2, 0.12, 2.4], CEMENTO);
  o.caja([-12.5, 3.2, -5.46], [7.06, 0.2, 0.08], '#87837a');
  for (const y of [1.15, 2.62])
    for (let i = 0; i < 4; i++) {
      o.caja([-14.3 + i * 1.12, y, -5.46], [0.52, 0.5, 0.04], '#a5a299');
      o.caja([-14.3 + i * 1.12, y, -5.44], [0.42, 0.4, 0.04], '#20262a');
    }

  // El volumen que vuela sobre la entrada, con su columna, y el ala de la derecha.
  o.caja([6.4, 5.2, -6.1], [8.4, 3.6, 2.3], AMARILLO);
  o.caja([6.4, 7.04, -6.1], [8.6, 0.12, 2.5], CEMENTO);
  o.bloque([4.06, 0.42, -5.05], [0.4, 3, 0.4], AMARILLO);
  o.bloque([13.8, 0, -4.6], [6.6, 7.4, 6.8], AMARILLO);
  o.bloque([13.8, 7.4, -4.6], [6.8, 0.12, 7], CEMENTO);
  for (let y = 0.6; y < 7; y += 0.6) o.caja([13.8, y, -1.2], [6.62, 0.03, 0.03], SOMBRA);
  moto(o, -7.4, '#9c2a22');
  moto(o, -5.6, '#1f2226');

  // El perro de Redes, que no se inmuta.
  o.en([5.9, 0.42, -3.8], 0.4, () => {
    o.caja([0, 0.18, 0], [0.9, 0.34, 0.44], '#c4a373');
    o.caja([0.56, 0.26, 0.04], [0.32, 0.3, 0.3], '#d9c096');
    o.caja([0.76, 0.2, 0.04], [0.14, 0.14, 0.16], '#1c1815');
    o.caja([-0.6, 0.12, 0.05], [0.4, 0.1, 0.1], '#8d6e47');
  });
}
