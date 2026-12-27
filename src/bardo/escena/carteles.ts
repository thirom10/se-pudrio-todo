/** Los carteles que lleva la gente y los que hay pegados en la oficina. */
import { crearAtlas } from '../../stages/comun/crearAtlas';
import { hoja, renglones } from '../../stages/comun/pinceles';
import type { Dibujo } from '../../stages/comun/pinceles';

type Renglon = readonly [texto: string, y: number, px: number, color?: string];
const cartel =
  (fondo: string, tinta: string, ...lista: Renglon[]): Dibujo =>
  (g, w, h) => {
    hoja(g, w, h, fondo);
    g.fillStyle = tinta;
    renglones(g, w, lista);
  };

export const CARTELES = crearAtlas(
  {
    compu: [
      300,
      190,
      cartel('#f4efe2', '#1d1d22', ['EN MI COMPU', 62, 40], ['GANABA YO', 126, 48]),
    ],
    force: [300, 190, cartel('#1d2430', '#8ef0a0', ['git push', 62, 46], ['--force', 126, 54])],
    tests: [300, 190, cartel('#ffe08a', '#7a1f14', ['¿Y LOS', 60, 46], ['TESTS?', 124, 60])],
    viernes: [
      300,
      190,
      cartel('#f4efe2', '#b3241c', ['¡DEPLOY', 62, 50], ['DE VIERNES!', 126, 42]),
    ],
    refactor: [
      300,
      190,
      cartel('#cfe6ff', '#17315c', ['VENÍ QUE TE', 62, 42], ['REFACTORIZO', 126, 40]),
    ],
    feature: [
      300,
      190,
      cartel('#f4efe2', '#1d1d22', ['NO ES UNA PIÑA,', 60, 34], ['ES UNA FEATURE', 122, 34]),
    ],
    dias: [
      460,
      300,
      cartel(
        '#f7f4ea',
        '#1d1d22',
        ['DÍAS SIN PELEARSE', 48, 42],
        ['0', 158, 130, '#b3241c'],
        ['récord: 1 (feriado)', 262, 28],
      ),
    ],
    apuestas: [
      460,
      300,
      cartel(
        '#fff3b0',
        '#23324a',
        ['APUESTAS', 44, 44],
        ['Producción se cae: 1.01', 108, 32],
        ['Alguien pide disculpas: 40.0', 160, 32],
        ['Hay merge conflict: ya hay', 212, 32],
        ['paga la caja chica', 264, 26, '#b3241c'],
      ),
    ],
  },
  1024,
);
export const PARA_LLEVAR = ['compu', 'force', 'tests', 'viernes', 'refactor', 'feature'] as const;
