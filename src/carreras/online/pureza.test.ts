/**
 * Online todas las compus calculan la misma carrera. Si algo del motor usa azar, un reloj o cuentas que
 * cada navegador redondea a su manera, se desfasan. Estas pruebas lo prohíben.
 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { avanzarCarrera, crearCarrera } from '../motor/carrera';
import { aTexto, copiarCarrera, deTexto, huellaDe } from '../motor/copiar';
import { crearPista } from '../motor/pista';
import type { Carrera } from '../motor/tipos';
import { armarGrilla } from '../estado';
import { pistas, trazadoDe } from '../pistas/registro';
import { CPU, SUELTO, aBits, deBits, limpiar } from './volantes';
import { MAX_CUADROS, escribirPaquete, leerPaquete } from '../../online/enVivo/paquetes';

const PROHIBIDAS = [
  ...['random', 'sin', 'cos', 'tan', 'asin', 'acos', 'atan', 'atan2', 'pow', 'exp', 'log', 'log2'],
  ...['log10', 'hypot', 'cbrt', 'sinh', 'cosh', 'tanh'],
] as (keyof Math)[];

const archivos: Record<string, string> = import.meta.glob<string>(
  ['../motor/*.ts', '!../motor/*.test.ts', '!../motor/ayudas.ts', './volantes.ts'],
  { query: '?raw', import: 'default', eager: true },
);
const sinComentarios = (codigo: string) =>
  codigo.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '');

const cpus = (semilla: number) =>
  armarGrilla('juan', semilla).map((c, i) => ({ ...c, humano: i === 2 }));
const carreraDe = (pista = 0): Carrera =>
  crearCarrera(trazadoDe(pistas[pista]!), cpus(4), { semilla: 4, dificultad: 'dificil' });

afterEach(() => vi.restoreAllMocks());

describe('lo que se calcula en todas las compus', () => {
  it.each(Object.entries(archivos))('%s no usa azar, relojes ni potencias', (_, codigo) => {
    expect(
      sinComentarios(codigo).match(
        new RegExp(
          `Math\\.(${PROHIBIDAS.join('|')})\\b|Date\\b|performance\\b|toLocale|Intl\\b| \\*\\* `,
        ),
      )?.[0],
    ).toBeUndefined();
  });

  it('armar cada pista y correrla tampoco las llama por otro lado', () => {
    for (const que of PROHIBIDAS)
      vi.spyOn(Math, que as 'sin').mockImplementation(() => {
        throw new Error(`Math.${String(que)} no da igual en todos los navegadores`);
      });
    for (const p of pistas) {
      const c = crearCarrera(crearPista(p.datos), cpus(9), { semilla: 9 });
      for (let i = 0; i < 2500; i++) avanzarCarrera(c, {});
      expect(Math.max(...c.karts.map((k) => k.avance))).toBeGreaterThan(500);
    }
  });
});

describe('copiar una carrera', () => {
  const avanzada = () => {
    const c = carreraDe();
    while (c.tick < 2400 || !c.tiros.length || !c.charcos.length) avanzarCarrera(c, {});
    return c;
  };
  it('queda igual, sigue igual y no comparte nada que cambie', () => {
    const c = avanzada();
    const otra = carreraDe();
    copiarCarrera(c, otra);
    expect(otra).toEqual(c);
    const antes = huellaDe(c);
    for (let i = 0; i < 600; i++) avanzarCarrera(otra, {});
    expect(huellaDe(c)).toBe(antes);
    for (let i = 0; i < 600; i++) avanzarCarrera(c, {});
    expect(huellaDe(otra)).toBe(huellaDe(c));
  });
  it('va y vuelve como texto, y lo que no tiene la forma justa se rechaza sin tocar nada', () => {
    const c = avanzada();
    const texto = aTexto(c);
    const otra = carreraDe();
    expect(deTexto(otra, texto)).toBe(true);
    for (let i = 0; i < 300; i++) {
      avanzarCarrera(otra, {});
      avanzarCarrera(c, {});
    }
    expect(huellaDe(otra)).toBe(huellaDe(c));
    const limpia = carreraDe();
    const antes = huellaDe(limpia);
    const romper = (como: (d: Carrera) => void) => {
      const d = JSON.parse(texto) as Carrera;
      como(d);
      return JSON.stringify(d);
    };
    for (const malo of [
      '',
      'null',
      '[]',
      '{}',
      romper((d) => d.karts.pop()),
      romper((d) => (d.karts[0]!.i = 1e9)),
      romper((d) => (d.karts[0]!.id = 'otro')),
      romper((d) => (d.karts[1]!.x = 'x' as never)),
      romper((d) => (d.tiros[0]!.duenio = 40)),
      romper((d) => (d.orden = [0, 0, 0, 0, 0, 0, 0])),
    ])
      expect(deTexto(limpia, malo)).toBe(false);
    expect(huellaDe(limpia)).toBe(antes);
  });
});

describe('lo que viaja', () => {
  it('el volante va y vuelve', () => {
    for (let b = 0; b < 1 << 12; b++) {
      if (b >> 6 > 62) expect(limpiar(b)).toBe(SUELTO);
      else expect(aBits(deBits(limpiar(b)) as never)).toBe(b);
    }
    expect(deBits(CPU)).toBe('cpu');
    expect(deBits(SUELTO)).toMatchObject({ giro: 0, acelera: false });
  });
  it('el paquete también, y entra sin partirse', () => {
    const p = {
      numero: 3,
      tick: 70_000,
      ventaja: -300,
      recibidos: 69_000,
      desde: 69_001,
      cuadros: [
        [SUELTO, CPU, 5],
        [7, 8, 9],
      ],
    };
    expect(leerPaquete(escribirPaquete(p), 3, limpiar)).toEqual(p);
    expect(leerPaquete(escribirPaquete(p), 2, limpiar)).toBeNull();
    const seis = Array.from({ length: 200 }, () => [1, 2, 3, 4, 5, 6]);
    const lleno = escribirPaquete({ ...p, cuadros: seis });
    expect(lleno.byteLength).toBeLessThan(1150);
    expect(leerPaquete(lleno, 6, limpiar)!.cuadros).toHaveLength(MAX_CUADROS);
  });
});
