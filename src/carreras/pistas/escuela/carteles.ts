/** Los carteles de la escuela. El frente y el patio usan además los dibujos de `stages/escuela`. */
import { crearAtlas } from '../../../stages/comun/crearAtlas';
import { MANO } from '../../../stages/comun/pinceles';
import type { Dibujo } from '../../../stages/comun/pinceles';
import { flechas, liso } from '../../escena/dibujosDeCartel';
import type { Cartel } from '../../escena/patasDeCarteles';

/** Pizarrón con marco de madera, escrito con tiza. */
const pizarron = (lineas: Parameters<typeof liso>[1]): Dibujo =>
  liso('#1f4a3a', lineas, MANO, (g, w, h) => {
    g.strokeStyle = '#a5713f';
    g.lineWidth = 18;
    g.strokeRect(9, 9, w - 18, h - 18);
  });

/** Guirnalda de escarapelas arriba del cartel. */
const escarapelas: Dibujo = (g, w) => {
  for (let x = 26; x < w; x += 46)
    for (const [radio, color] of [
      [15, '#74b2e2'],
      [10, '#ffffff'],
      [5, '#74b2e2'],
    ] as const) {
      g.fillStyle = color;
      g.beginPath();
      g.arc(x, 20, radio, 0, 7);
      g.fill();
    }
};

export const ATLAS_RECREO = crearAtlas(
  {
    largada: [1200, 150, liso('#d79f38', [['RECREO EN LA TÉCNICA', 78, 92, '#2a2118']])],
    acto: [
      512,
      256,
      liso(
        '#f7f7f2',
        [
          ['ACTO DEL 25 DE MAYO', 66, 42, '#1f4f8a'],
          ['Se busca French, Beruti', 114, 32, '#26303a'],
          ['y alguien que ande el proyector', 154, 30, '#26303a'],
          ['Después hay pastelitos', 214, 38, '#b3262e'],
        ],
        undefined,
        escarapelas,
      ),
    ],
    buffet: [
      512,
      256,
      pizarron([
        ['BUFFET', 54, 58, '#ffe27a'],
        ['Pebete ............ $2048', 108, 30, '#ffffff'],
        ['Alfajor triple .... $1024', 146, 30, '#ffffff'],
        ['Mate cocido ....... 0x40', 184, 30, '#ffffff'],
        ['Fiado: error 402', 224, 28, '#ff9c8f'],
      ]),
    ],
    boletin: [
      512,
      256,
      liso('#ffe98a', [
        ['BOLETÍN DE JUAN', 44, 44, '#1d1f24'],
        ['Redes: 4 (se cayó)', 96, 32, '#b3262e'],
        ['Taller: 10 (lo hizo Mariano)', 136, 32, '#1d1f24'],
        ['Educ. Física: 1 v 1', 176, 32, '#1d1f24'],
        ['Conducta: en revisión', 220, 32, '#b3262e'],
      ]),
    ],
    amonestaciones: [
      512,
      256,
      liso('#b3262e', [
        ['25 AMONESTACIONES', 60, 50, '#ffffff'],
        ['al que haga push --force', 116, 36, '#ffe27a'],
        ['en el laboratorio', 158, 36, '#ffe27a'],
        ['Firmado: la preceptora', 220, 28, '#ffffff'],
      ]),
    ],
    rata: [
      512,
      256,
      liso('#ffffff', [
        ['PROHIBIDO', 52, 58, '#c5231d'],
        ['HACERSE LA RATA', 112, 50, '#17181b'],
        ['Preceptoría mira los logs', 172, 32, '#4a4d55'],
        ['(y a tu vieja la llaman igual)', 216, 28, '#4a4d55'],
      ]),
    ],
    truco: [
      512,
      256,
      liso('#1d5c3f', [
        ['TORNEO DE TRUCO', 56, 52, '#ffffff'],
        ['aula 9, en hora libre', 106, 34, '#ffe27a'],
        ['«Quiero vale cuatro', 164, 34, '#ffffff'],
        ['y que compile»', 208, 34, '#ffffff'],
      ]),
    ],
    bariloche: [
      512,
      256,
      liso('#2b6fb5', [
        ['VIAJE DE EGRESADOS', 54, 44, '#ffffff'],
        ['BARILOCHE', 116, 74, '#ffe27a'],
        ['en 48 cuotas sin interés', 176, 32, '#ffffff'],
        ['(sin interés de los padres)', 220, 28, '#cfe3f7'],
      ]),
    ],
    taller: [
      1000,
      150,
      liso('#2a3138', [
        ['TALLER', 52, 70, '#ffb23e'],
        ['torno · soldadura · prender la PC del fondo', 118, 32, '#e8e4da'],
      ]),
    ],
    hechoEnTaller: [
      512,
      256,
      liso('#e8e0c8', [
        ['HECHO EN EL TALLER', 50, 42, '#2a3138'],
        ['Un velador', 104, 36, '#2a3138'],
        ['Un portarretratos', 146, 36, '#2a3138'],
        ['Un kart (no homologado)', 204, 36, '#b3262e'],
      ]),
    ],
    cabildo: [
      512,
      128,
      liso(
        '#f3ead2',
        [
          ['CABILDO', 46, 54, '#5d4a24'],
          ['cartón corrugado, 6º3ª', 98, 28, '#5d4a24'],
        ],
        MANO,
      ),
    ],
    salida: [512, 128, liso('#1f6b47', [['SALIDA · SIN CORRER', 66, 50, '#ffffff']])],
    derecha: [512, 128, flechas(1)],
    izquierda: [512, 128, flechas(-1)],
  },
  2048,
);

type Dibujos = Parameters<typeof ATLAS_RECREO.planoDe>[0];

export const CARTELES_ESCUELA: readonly Cartel<Dibujos>[] = [
  { dibujo: 'rata', s: 70, lado: 1, tam: [7, 3.5] },
  { dibujo: 'izquierda', s: 88, lado: -1, tam: [7, 1.75], alto: 1 },
  { dibujo: 'izquierda', s: 112, lado: -1, tam: [7, 1.75], alto: 1 },
  { dibujo: 'izquierda', s: 258, lado: -1, tam: [7, 1.75], alto: 1 },
  { dibujo: 'izquierda', s: 288, lado: -1, tam: [7, 1.75], alto: 1 },
  { dibujo: 'acto', s: 326, lado: 1, tam: [7, 3.5] },
  { dibujo: 'buffet', s: 372, lado: -1, tam: [6.4, 3.2] },
  { dibujo: 'derecha', s: 418, lado: 1, tam: [7, 1.75], alto: 1 },
  { dibujo: 'derecha', s: 446, lado: 1, tam: [7, 1.75], alto: 1 },
  { dibujo: 'amonestaciones', s: 482, lado: 1, tam: [6.4, 3.2] },
  { dibujo: 'hechoEnTaller', s: 512, lado: -1, tam: [7, 3.5] },
  { dibujo: 'truco', s: 556, lado: -1, tam: [7, 3.5] },
  { dibujo: 'izquierda', s: 588, lado: -1, tam: [7, 1.75], alto: 1 },
  { dibujo: 'izquierda', s: 618, lado: -1, tam: [7, 1.75], alto: 1 },
  { dibujo: 'bariloche', s: 676, lado: 1, tam: [7, 3.5] },
  { dibujo: 'boletin', s: 738, lado: 1, tam: [7, 3.5] },
  { dibujo: 'izquierda', s: 776, lado: -1, tam: [7, 1.75], alto: 1 },
  { dibujo: 'rata', s: 832, lado: -1, tam: [7, 3.5] },
];
