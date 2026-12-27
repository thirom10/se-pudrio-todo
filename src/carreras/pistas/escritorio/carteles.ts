/** Papelitos, tapas y pantallas del escritorio, todos en una sola textura. */
import { crearAtlas } from '../../../stages/comun/crearAtlas';
import { LETRA, MANO, hoja, renglones } from '../../../stages/comun/pinceles';
import type { Dibujo } from '../../../stages/comun/pinceles';
import type { Cartel } from '../../escena/patasDeCarteles';

type Lineas = Parameters<typeof renglones>[2];

const papelito =
  (color: string, lineas: Lineas): Dibujo =>
  (g, w, h) => {
    hoja(g, w, h, color);
    // La franja con pegamento.
    g.fillStyle = '#00000012';
    g.fillRect(0, 0, w, h * 0.16);
    renglones(g, w, lineas, MANO);
  };

/** Pantalla con código (o lo que quede después del merge). */
const pantalla =
  (titulo: string, color: string, lineas: readonly (readonly [string, string])[]): Dibujo =>
  (g, w, h) => {
    g.fillStyle = '#12151d';
    g.fillRect(0, 0, w, h);
    g.fillStyle = color;
    g.fillRect(0, 0, w, 34);
    g.fillStyle = '#0c0e14';
    g.font = `bold 21px ${LETRA}`;
    g.textAlign = 'left';
    g.textBaseline = 'middle';
    g.fillText(titulo, 14, 18, w - 28);
    g.font = 'bold 23px monospace';
    lineas.forEach(([texto, tono], i) => {
      g.fillStyle = tono;
      g.fillText(texto, 18, 64 + i * 31, w - 36);
    });
  };

const [GRIS, VERDE, ROJO, CELESTE, AMARILLO] = [
  '#8b93a8',
  '#7bd88f',
  '#ff6b61',
  '#6cc7f5',
  '#ffd166',
];

/** Tapa de una lata de energizante o etiqueta. */
const etiqueta =
  (fondo: string, lineas: Lineas): Dibujo =>
  (g, w, h) => {
    g.fillStyle = fondo;
    g.fillRect(0, 0, w, h);
    renglones(g, w, lineas);
  };

export const ATLAS_ESCRITORIO = crearAtlas(
  {
    largada: [1200, 150, etiqueta('#17181b', [['EL ESCRITORIO DE THIAGO', 78, 88, '#ffb057']])],
    codigo: [
      640,
      384,
      pantalla('fisica.ts — se-pudrio-todo', '#6cc7f5', [
        ['// no tocar. en serio.', GRIS],
        ['if (kart.choca(pared)) {', CELESTE],
        ["  culpar('Juan');", AMARILLO],
        ['  kart.velocidad = 0;', '#e8e4ee'],
        ['}', CELESTE],
        ['// TODO: entender por qué anda', GRIS],
        ['while (viernes) {', CELESTE],
        ['  noDeployar();', AMARILLO],
        ['}', CELESTE],
        ['return birra;', VERDE],
      ]),
    ],
    error: [
      640,
      384,
      pantalla('Producción — 504', '#ff6b61', [
        ['504 Gateway Time-out', ROJO],
        ['', GRIS],
        ['¿Probaste apagarlo', '#e8e4ee'],
        ['y prenderlo?', '#e8e4ee'],
        ['', GRIS],
        ['[x] Sí', GRIS],
        ['[x] También', GRIS],
        ['[ ] Rezar (falta permiso)', AMARILLO],
        ['', GRIS],
        ['Reintentando en 9999 s…', ROJO],
      ]),
    ],
    terminal: [
      640,
      384,
      pantalla('deploy — bash', '#7bd88f', [
        ['$ git push --force', '#e8e4ee'],
        ['remote: ¿estás seguro?', AMARILLO],
        ['$ si', '#e8e4ee'],
        ['remote: bueno, después no llores', AMARILLO],
        ['✓ build', VERDE],
        ['✓ tests (los comenté)', VERDE],
        ['✓ deploy', VERDE],
        ['✗ dignidad', ROJO],
        ['$ rm -rf evidencia/', '#e8e4ee'],
        ['$ _', VERDE],
      ]),
    ],
    todo: [
      256,
      256,
      papelito('#ffe66b', [
        ['TODO:', 66, 46, '#a5282f'],
        ['arreglar esto', 118, 34, '#23262c'],
        ['(2019)', 160, 34, '#23262c'],
        ['(2023) (2026)', 206, 28, '#23262c'],
      ]),
    ],
    clave: [
      256,
      256,
      papelito('#ff9ec4', [
        ['La clave del', 76, 32, '#23262c'],
        ['wifi es:', 116, 32, '#23262c'],
        ['preguntale', 164, 36, '#a5282f'],
        ['a Juan', 206, 36, '#a5282f'],
      ]),
    ],
    reunion: [
      256,
      256,
      papelito('#9be3a4', [
        ['Reunión para', 78, 32, '#23262c'],
        ['definir cuándo', 118, 30, '#23262c'],
        ['hacer la', 156, 32, '#23262c'],
        ['reunión', 200, 38, '#1f5a2e'],
      ]),
    ],
    pato: [
      256,
      256,
      papelito('#8fd3f5', [
        ['El pato', 74, 38, '#23262c'],
        ['ya sabe', 116, 34, '#23262c'],
        ['cuál es el bug.', 158, 30, '#23262c'],
        ['No quiere hablar', 206, 27, '#a5282f'],
      ]),
    ],
    lata: [
      256,
      384,
      etiqueta('#1c2430', [
        ['CAFEÍNA', 90, 50, '#a3e635'],
        ['OVERFLOW', 146, 44, '#a3e635'],
        ['sabor a', 220, 26, '#e8e4ee'],
        ['código heredado', 254, 28, '#e8e4ee'],
        ['500 ml de ansiedad', 330, 24, '#8b93a8'],
      ]),
    ],
  },
  2048,
);

type Dibujos = Parameters<typeof ATLAS_ESCRITORIO.planoDe>[0];

export const CARTELES_ESCRITORIO: readonly Cartel<Dibujos>[] = [
  { dibujo: 'todo', s: 34, lado: -1, tam: [5, 5], alto: 0.6 },
  { dibujo: 'clave', s: 178, lado: -1, tam: [5, 5], alto: 0.6 },
  { dibujo: 'reunion', s: 268, lado: 1, tam: [5, 5], alto: 0.6 },
  { dibujo: 'pato', s: 372, lado: -1, tam: [5, 5], alto: 0.6 },
  { dibujo: 'todo', s: 610, lado: -1, tam: [5, 5], alto: 0.6 },
  { dibujo: 'reunion', s: 772, lado: -1, tam: [5, 5], alto: 0.6 },
  { dibujo: 'clave', s: 940, lado: -1, tam: [5, 5], alto: 0.6 },
];

/** Los monitores: dónde están, para dónde miran y qué muestran. */
export const MONITORES = [
  { dibujo: 'codigo', x: 40, z: 184, giro: Math.PI + 0.15, ancho: 46 },
  { dibujo: 'error', x: 196, z: 134, giro: Math.PI + 0.35, ancho: 46 },
  { dibujo: 'terminal', x: -48, z: 60, giro: Math.PI / 2 + 0.5, ancho: 40 },
] as const satisfies readonly {
  dibujo: Dibujos;
  x: number;
  z: number;
  giro: number;
  ancho: number;
}[];
