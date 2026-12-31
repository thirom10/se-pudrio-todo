/** Los carteles de Monte Grande; la estación usa además los dibujos de `stages/plaza-monte-grande`. */
import { crearAtlas } from '../../../stages/comun/crearAtlas';
import { MANO } from '../../../stages/comun/pinceles';
import type { Dibujo } from '../../../stages/comun/pinceles';
import { flechas, liso } from '../../escena/dibujosDeCartel';
import type { Cartel } from '../../escena/patasDeCarteles';

/** Marquesina de local: el nombre grande y el chiste abajo. */
const local = (fondo: string, nombre: string, abajo: string, tinta = '#ffffff', letra = tinta) =>
  [
    480,
    130,
    liso(fondo, [
      [nombre, 48, 46, tinta],
      [abajo, 98, 26, letra],
    ]),
  ] as const;

/** Vueltas de fileteado en las puntas. */
const firuletes: Dibujo = (g, w, h) => {
  g.strokeStyle = '#f0c14b';
  g.lineWidth = 7;
  g.strokeRect(9, 9, w - 18, h - 18);
  for (const l of [-1, 1])
    for (let i = 0; i < 3; i++) {
      g.beginPath();
      g.arc(w / 2 + l * (w * 0.42 - i * 34), h / 2 + (i % 2 ? 18 : -18), 24, i, i + 4.4);
      g.stroke();
    }
};

export const ATLAS_MONTE_GRANDE = crearAtlas(
  {
    largada: [
      1200,
      150,
      liso('#a3202a', [['GRAN PREMIO MONTE GRANDE', 78, 58, '#fff3d0']], MANO, firuletes),
    ],
    bienvenidos: [
      512,
      256,
      liso('#173a6b', [
        ['BIENVENIDOS A', 46, 36, '#cfe0f7'],
        ['MONTE GRANDE', 106, 62, '#ffffff'],
        ['acá el plato volador', 166, 34, '#ffd166'],
        ['da agua', 210, 34, '#ffd166'],
      ]),
    ],
    plato: [
      512,
      256,
      liso('#f2efe6', [
        ['NO ES UN OVNI', 56, 60, '#c5231d'],
        ['Es el tanque de la plaza', 112, 34, '#17181b'],
        ['26 m de alto, 24 de ancho', 158, 32, '#4a4d55'],
        ['y ningún marciano (creemos)', 206, 30, '#4a4d55'],
      ]),
    ],
    alem: [
      512,
      256,
      liso('#1c4f8f', [
        ['CALLE ALEM', 64, 70, '#ffffff'],
        ['Peatonal', 126, 42, '#ffe27a'],
        ['(los karts son peatones', 176, 30, '#cfe0f7'],
        ['con apuro)', 214, 30, '#cfe0f7'],
      ]),
    ],
    colonia: [
      512,
      256,
      liso('#1f4a3a', [
        ['COLONIA ESCOCESA', 54, 48, '#ffe27a'],
        ['Vinieron con la gaita', 116, 34, '#ffffff'],
        ['y se quedaron', 158, 34, '#ffffff'],
        ['por el asado', 206, 42, '#ffb057'],
      ]),
    ],
    asado: [
      512,
      256,
      liso(
        '#7a3a1a',
        [
          ['ASADO A LA CRUZ', 58, 52, '#fff3d0'],
          ['Listo en 5 horas', 118, 38, '#ffd9a0'],
          ['o en 400 vueltas', 162, 38, '#ffd9a0'],
          ['Un aplauso para el asador', 216, 30, '#fff3d0'],
        ],
        MANO,
      ),
    ],
    vacas: [
      512,
      256,
      liso('#f3c623', [
        ['CUIDADO', 58, 62, '#17181b'],
        ['Ganado suelto', 120, 42, '#17181b'],
        ['y juniors con', 172, 36, '#17181b'],
        ['permiso de admin', 214, 36, '#17181b'],
      ]),
    ],
    radio: [
      512,
      256,
      liso('#2b2230', [
        ['RADIO ONDA CORTA', 56, 48, '#7dffb0'],
        ['Si nos escuchás desde Europa', 120, 32, '#ffffff'],
        ['mandá saludos', 164, 36, '#ffffff'],
        ['(y nosotros mandamos yerba)', 214, 28, '#ffd166'],
      ]),
    ],
    mate: [
      512,
      256,
      liso('#3f6b36', [
        ['SI EL MATE ESTÁ LAVADO', 58, 40, '#ffffff'],
        ['SE AVISA', 118, 66, '#ffe27a'],
        ['Y no se dice «gracias»', 178, 34, '#ffffff'],
        ['hasta la última ronda', 216, 32, '#ffffff'],
      ]),
    ],
    ezeiza: [
      512,
      256,
      liso('#1f6b47', [
        ['EZEIZA', 66, 76, '#ffffff'],
        ['aeropuerto, acá nomás', 130, 36, '#ffffff'],
        ['Por ahí se fue', 180, 30, '#ffe27a'],
        ['medio equipo', 216, 30, '#ffe27a'],
      ]),
    ],
    ...{
      empanadas: local('#b3541e', 'EL REPULGUE', 'la docena va de la 0 a la 11', '#fff3d0'),
      facturas: local('#f4e2bd', 'LA MEDIALUNA', 'hacemos factura A, B y con crema', '#7a3a1a'),
      milanesas: local('#a5282f', 'LA NAPO', 'más grande que el plato', '#ffe27a', '#ffffff'),
      helados: local('#f7c6d9', 'DULCE DE LECHE', '14 gustos, todos ese', '#8a2a52'),
      pizza: local('#1f6b47', 'LA FUGAZZETA', 'muzza, fainá y moscato', '#ffffff', '#ffd9a0'),
      cambio: local('#22262c', 'CAMBIO, CAMBIO', 'dólar, euro, figuritas', '#7dffb0'),
      mates: local('#4b6b2a', 'EL CEBADOR', 'mates, bombillas y yerba con palo', '#f2efe6'),
      tornillos: local('#e0a02a', 'EL TARUGO', '«esa pieza no viene más»', '#17181b'),
      fundas: local('#5a3a8e', 'LA FUNDITA', 'vidrio templado y mucha fe', '#ffffff', '#ffd166'),
      botines: local('#2667a8', 'EL ZURDO', 'botines, sólo el izquierdo', '#ffffff', '#cfe0f7'),
    },
    derecha: [512, 128, flechas(1)],
    izquierda: [512, 128, flechas(-1)],
  },
  2048,
);

export type DibujoDeMonteGrande = Parameters<typeof ATLAS_MONTE_GRANDE.planoDe>[0];

/** Los locales de Alem, en el orden en que se repiten. */
export const LOCALES = [
  'empanadas',
  'cambio',
  'milanesas',
  'helados',
  'fundas',
  'facturas',
  'mates',
  'botines',
  'pizza',
  'tornillos',
] as const satisfies readonly DibujoDeMonteGrande[];

export const CARTELES_MONTE_GRANDE: readonly Cartel<DibujoDeMonteGrande>[] = [
  { dibujo: 'plato', s: 96, lado: 1, tam: [7, 3.5] },
  { dibujo: 'izquierda', s: 122, lado: -1, tam: [7, 1.75], alto: 1 },
  { dibujo: 'izquierda', s: 158, lado: -1, tam: [7, 1.75], alto: 1 },
  { dibujo: 'izquierda', s: 194, lado: -1, tam: [7, 1.75], alto: 1 },
  { dibujo: 'mate', s: 226, lado: 1, tam: [7, 3.5] },
  { dibujo: 'derecha', s: 268, lado: 1, tam: [7, 1.75], alto: 1 },
  { dibujo: 'alem', s: 300, lado: -1, tam: [7, 3.5] },
  { dibujo: 'colonia', s: 500, lado: -1, tam: [7, 3.5] },
  { dibujo: 'izquierda', s: 534, lado: -1, tam: [7, 1.75], alto: 1 },
  { dibujo: 'asado', s: 556, lado: 1, tam: [7, 3.5] },
  { dibujo: 'izquierda', s: 584, lado: -1, tam: [7, 1.75], alto: 1 },
  { dibujo: 'vacas', s: 640, lado: 1, tam: [7, 3.5] },
  { dibujo: 'radio', s: 706, lado: 1, tam: [7, 3.5] },
  { dibujo: 'ezeiza', s: 770, lado: -1, tam: [7, 3.5] },
  { dibujo: 'izquierda', s: 818, lado: 1, tam: [7, 1.75], alto: 1 },
  { dibujo: 'izquierda', s: 872, lado: -1, tam: [7, 1.75], alto: 1 },
  { dibujo: 'izquierda', s: 902, lado: -1, tam: [7, 1.75], alto: 1 },
  { dibujo: 'bienvenidos', s: 940, lado: 1, tam: [7, 3.5] },
  { dibujo: 'plato', s: 1010, lado: 1, tam: [7, 3.5] },
];
