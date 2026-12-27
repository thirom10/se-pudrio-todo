/** Los carteles del barrio, todos en una sola textura. */
import { crearAtlas } from '../../../stages/comun/crearAtlas';
import { MANO, hoja, renglones } from '../../../stages/comun/pinceles';
import type { Dibujo } from '../../../stages/comun/pinceles';
import type { Cartel } from '../../escena/patasDeCarteles';

const liso =
  (
    fondo: string,
    lineas: Parameters<typeof renglones>[2],
    fuente?: string,
    encima?: Dibujo,
  ): Dibujo =>
  (g, w, h) => {
    hoja(g, w, h, fondo);
    encima?.(g, w, h);
    renglones(g, w, lineas, fuente);
  };

/** Flechas de curva, apuntando a la derecha o a la izquierda. */
const flechas =
  (lado: 1 | -1): Dibujo =>
  (g, w, h) => {
    g.fillStyle = '#f3c623';
    g.fillRect(0, 0, w, h);
    g.strokeStyle = '#17181b';
    g.lineWidth = 34;
    g.lineJoin = 'miter';
    for (let i = 0; i < 4; i++) {
      const x = (w / 4) * (i + 0.5);
      g.beginPath();
      g.moveTo(x - lado * 24, h * 0.16);
      g.lineTo(x + lado * 24, h * 0.5);
      g.lineTo(x - lado * 24, h * 0.84);
      g.stroke();
    }
  };

export const ATLAS_BARRIO = crearAtlas(
  {
    largada: [1200, 150, liso('#d8372f', [['VUELTA A LA MANZANA', 78, 96, '#fff6e6']])],
    merge: [
      512,
      256,
      liso('#1f3b63', [
        ['GOMERÍA «EL MERGE»', 70, 54, '#ffd166'],
        ['Resolvemos conflictos', 138, 36, '#ffffff'],
        ['y pinchaduras', 180, 36, '#ffffff'],
        ['Hoy no se fía. Mañana tampoco.', 226, 24, '#9fc3e8'],
      ]),
    ],
    viernes: [
      512,
      256,
      liso('#f2efe6', [
        ['PROHIBIDO', 62, 74, '#c5231d'],
        ['DEPLOYAR LOS VIERNES', 132, 46, '#17181b'],
        ['Ordenanza municipal 404/19', 190, 28, '#4a4d55'],
        ['La grúa se lleva el servidor', 226, 26, '#4a4d55'],
      ]),
    ],
    bache: [
      512,
      256,
      liso('#f08a24', [
        ['BACHE EN', 66, 60, '#17181b'],
        ['PRODUCCIÓN', 128, 66, '#17181b'],
        ['desde 2019 · «ya lo arreglamos»', 188, 30, '#3a2206'],
        ['Ticket #1337 (en backlog)', 226, 26, '#3a2206'],
      ]),
    ],
    git: [
      512,
      256,
      liso('#7a1f1a', [
        ['PARRILLA', 52, 40, '#ffd9a0'],
        ['GIT BIFE', 118, 88, '#ffffff'],
        ['Commit de achuras · Push de vacío', 190, 28, '#ffd9a0'],
        ['No hacemos rebase de asado', 226, 26, '#ffd9a0'],
      ]),
    ],
    localhost: [
      512,
      256,
      liso('#ffffff', [
        ['SE ALQUILA', 60, 64, '#c5231d'],
        ['localhost:3000', 126, 54, '#17181b'],
        ['2 amb. · luminoso · sin HTTPS', 184, 28, '#3a3d43'],
        ['Trato directo con el dueño del puerto', 222, 24, '#3a3d43'],
      ]),
    ],
    pc: [
      512,
      256,
      liso(
        '#ffef9a',
        [
          ['VENDO PC GAMER', 60, 54, '#17181b'],
          ['corre el Buscaminas', 118, 42, '#c5231d'],
          ['a 30 fps (sentado)', 164, 38, '#17181b'],
          ['Preguntar por Workill', 216, 32, '#17181b'],
        ],
        MANO,
      ),
    ],
    helado: [
      512,
      256,
      liso('#f7c6d9', [
        ['HELADERÍA MATEO', 62, 54, '#8a2a52'],
        ['1/4 kg gratis', 128, 56, '#ffffff'],
        ['si cerrás el sprint', 178, 36, '#8a2a52'],
        ['(nadie lo logró todavía)', 222, 26, '#8a2a52'],
      ]),
    ],
    taller: [
      512,
      256,
      liso('#2553a0', [
        ['TALLER MARIANO', 60, 60, '#ffffff'],
        ['Motos · Autos · Aire acondicionado', 122, 30, '#cfe0f7'],
        ['«Si hace ruido, subí la radio»', 176, 32, '#ffd166'],
        ['Presupuesto sin cargo de conciencia', 222, 26, '#cfe0f7'],
      ]),
    ],
    lomo: [
      256,
      256,
      liso('#f3c623', [
        ['LOMO', 80, 66, '#17181b'],
        ['DE BURRO', 140, 46, '#17181b'],
        ['(al plato, $4500)', 204, 28, '#17181b'],
      ]),
    ],
    derecha: [512, 128, flechas(1)],
    izquierda: [512, 128, flechas(-1)],
  },
  2048,
);

type Dibujos = Parameters<typeof ATLAS_BARRIO.planoDe>[0];

export const CARTELES_BARRIO: readonly Cartel<Dibujos>[] = [
  { dibujo: 'merge', s: 58, lado: -1, tam: [7, 3.5] },
  { dibujo: 'viernes', s: 112, lado: 1, tam: [6.4, 3.2] },
  { dibujo: 'derecha', s: 152, lado: 1, tam: [7, 1.75], alto: 1 },
  { dibujo: 'derecha', s: 186, lado: 1, tam: [7, 1.75], alto: 1 },
  { dibujo: 'git', s: 262, lado: 1, tam: [7, 3.5] },
  { dibujo: 'lomo', s: 322, lado: -1, tam: [3, 3] },
  { dibujo: 'derecha', s: 392, lado: 1, tam: [7, 1.75], alto: 1 },
  { dibujo: 'bache', s: 448, lado: 1, tam: [7, 3.5] },
  { dibujo: 'derecha', s: 500, lado: 1, tam: [7, 1.75], alto: 1 },
  { dibujo: 'localhost', s: 574, lado: 1, tam: [6.4, 3.2] },
  { dibujo: 'helado', s: 632, lado: -1, tam: [7, 3.5] },
  { dibujo: 'izquierda', s: 716, lado: -1, tam: [7, 1.75], alto: 1 },
  { dibujo: 'pc', s: 744, lado: -1, tam: [6, 3] },
  { dibujo: 'izquierda', s: 806, lado: -1, tam: [7, 1.75], alto: 1 },
  { dibujo: 'izquierda', s: 838, lado: -1, tam: [7, 1.75], alto: 1 },
  { dibujo: 'taller', s: 922, lado: -1, tam: [7, 3.5] },
];
