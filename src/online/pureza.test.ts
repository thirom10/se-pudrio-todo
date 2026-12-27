/**
 * Online cada compu calcula la pelea por su cuenta: si algo del cálculo usa azar, un reloj o cuentas
 * que cada navegador redondea a su manera, las dos pantallas se desfasan. Esta prueba lo prohíbe.
 */
import { describe, expect, it } from 'vitest';

const archivos: Record<string, string> = {
  ...import.meta.glob<string>('../engine/*.ts', { query: '?raw', import: 'default', eager: true }),
  ...import.meta.glob<string>(
    [
      '../ui/partida.ts',
      '../characters/ficha.ts',
      '../characters/*/ficha.ts',
      '../stages/fichaEscenario.ts',
      './cuadro.ts',
      './sesion.ts',
      './equipos.ts',
      '../bardo/bits.ts',
      '../bardo/motor/*.ts',
    ],
    { query: '?raw', import: 'default', eager: true },
  ),
};
const PROHIBIDO =
  /Math\.(random|sin|cos|tan|asin|acos|atan2?|pow|exp|log\w*|hypot|cbrt|sinh|cosh|tanh)\b|Date\b|performance\b|crypto\b|toLocale|Intl\b| \*\* /;

const sinComentarios = (codigo: string) =>
  codigo.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '');

describe('lo que se calcula en las dos compus', () => {
  const lista = Object.entries(archivos).filter(([ruta]) => !ruta.endsWith('.test.ts'));

  it('están el motor y las fichas', () => {
    expect(lista.length).toBeGreaterThanOrEqual(16);
  });

  it.each(lista)(
    '%s no usa azar, relojes ni cuentas que cambien entre navegadores',
    (_, codigo) => {
      expect(sinComentarios(codigo).match(PROHIBIDO)?.[0]).toBeUndefined();
    },
  );
});
