/**
 * Online todas las compus calculan la misma partida. Si algo del motor usa azar, un reloj o cuentas que cada
 * navegador redondea a su manera, se desfasan. Estas pruebas lo prohíben.
 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { MAX_CUADROS, escribirPaquete, leerPaquete } from '../../online/enVivo/paquetes';
import { vueltaCorta } from '../../carreras/motor/azar';
import { CPU, SUELTO, aBits, deBits, limpiar } from '../bits';
import { armarPartida, armarPuestos } from '../estado';
import { aTexto, copiarPartida, deTexto, huellaDe } from '../motor/copiar';
import { avanzarPartida } from '../motor/partida';
import type { Partida } from '../motor/tipos';

const PROHIBIDAS = [
  ...['random', 'sin', 'cos', 'tan', 'asin', 'acos', 'atan', 'atan2', 'pow', 'exp', 'log', 'log2'],
  ...['log10', 'hypot', 'cbrt', 'sinh', 'cosh', 'tanh'],
] as (keyof Math)[];

const archivos: Record<string, string> = import.meta.glob<string>(
  ['../motor/*.ts', '!../motor/*.test.ts', '../bits.ts'],
  { query: '?raw', import: 'default', eager: true },
);
const sinComentarios = (codigo: string) =>
  codigo.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '');

const nueva = (semilla = 4, cuantos = 6): Partida =>
  armarPartida(
    armarPuestos([{ lugar: 1, nombre: '', personaje: 'juan' }], cuantos, semilla),
    semilla,
    5,
  );
const avanzar = (s: Partida, ticks: number) => {
  const bits = s.tanques.map(() => CPU);
  for (let i = 0; i < ticks; i++) avanzarPartida(s, bits);
};

afterEach(() => vi.restoreAllMocks());

describe('lo que se calcula en todas las compus', () => {
  it.each(Object.entries(archivos))('%s no usa azar, relojes ni potencias', (_, codigo) => {
    expect(
      sinComentarios(codigo).match(
        new RegExp(`Math\\.(${PROHIBIDAS.join('|')})\\b|Date\\b|performance\\b|toLocale|Intl\\b`),
      )?.[0],
    ).toBeUndefined();
  });

  it('jugar varias rondas tampoco las llama por otro lado', () => {
    for (const que of PROHIBIDAS)
      vi.spyOn(Math, que as 'sin').mockImplementation(() => {
        throw new Error(`Math.${String(que)} no da igual en todos los navegadores`);
      });
    const s = nueva(9, 8);
    avanzar(s, 6000);
    expect(s.ronda).toBeGreaterThan(1);
  });
});

describe('copiar una partida', () => {
  const avanzada = () => {
    const s = nueva();
    for (let i = 0; i < 20_000 && !(s.tiros.length && s.cajas.length && s.ronda > 1); i++)
      avanzar(s, 1);
    expect(s.tiros.length && s.cajas.length).toBeTruthy();
    return s;
  };

  it('queda igual, sigue igual y no comparte nada que cambie', () => {
    const s = avanzada();
    const otra = nueva();
    copiarPartida(s, otra);
    expect(otra).toEqual(s);
    const antes = huellaDe(s);
    avanzar(otra, 900);
    expect(huellaDe(s)).toBe(antes);
    avanzar(s, 900);
    expect(huellaDe(otra)).toBe(huellaDe(s));
  });

  it('va y vuelve como texto, y lo que no tiene la forma justa se rechaza sin tocar nada', () => {
    const s = avanzada();
    const texto = aTexto(s);
    const otra = nueva();
    expect(deTexto(otra, texto)).toBe(true);
    expect(otra.lab).toEqual(s.lab);
    avanzar(otra, 600);
    avanzar(s, 600);
    expect(huellaDe(otra)).toBe(huellaDe(s));

    const limpia = nueva();
    const antes = huellaDe(limpia);
    const romper = (como: (d: Partida) => void) => {
      const d = JSON.parse(texto) as Partida;
      como(d);
      return JSON.stringify(d);
    };
    for (const [i, malo] of [
      ...['', 'null', '[]', '{}'],
      romper((d) => d.tanques.pop()),
      romper((d) => (d.tanques[0]!.x = 1e9)),
      romper((d) => Object.assign(d.tanques[0]!, { id: 'otro' })),
      romper((d) => (d.tanques[1]!.x = 'x' as never)),
      romper((d) => (d.tanques[1]!.poder = 'bomba' as never)),
      romper((d) => (d.tiros[0]!.duenio = 40)),
      romper((d) => (d.tiros[0]!.tipo = 'bomba' as never)),
      romper((d) => (d.cajas[0]!.tipo = 'bomba' as never)),
      romper((d) => (d.fase = 'siesta' as never)),
      romper((d) => (d.ganoRonda = 40)),
    ].entries())
      expect(deTexto(limpia, malo), `caso ${i}`).toBe(false);
    expect(huellaDe(limpia)).toBe(antes);
  });
});

describe('lo que viaja', () => {
  it('los botones van y vuelven, y lo que no existe es no tocar nada', () => {
    for (let b = 0; b < 1 << 16; b++) {
      if (b === CPU) continue;
      const l = limpiar(b);
      expect(aBits(deBits(l))).toBe(l);
      expect(l === b || l === SUELTO).toBe(true);
    }
    expect(limpiar(CPU)).toBe(CPU);
    expect(deBits(SUELTO)).toEqual({ avanza: 0, gira: 0, dispara: false, mira: null });
    expect(deBits(aBits({ avanza: -1, gira: 1, dispara: true }))).toEqual({
      avanza: -1,
      gira: 1,
      dispara: true,
      mira: null,
    });
  });

  it('la puntería viaja en pasos de menos de un grado, con el resto de los botones al lado', () => {
    for (let mira = -3.2; mira < 3.2; mira += 0.0137)
      for (const [avanza, gira, dispara] of [
        [1, -1, true],
        [0, 0, false],
        [-0.5, 1, false],
      ] as const) {
        const bits = aBits({ avanza, gira, dispara, mira });
        expect(limpiar(bits)).toBe(bits);
        const m = deBits(bits);
        expect(m).toMatchObject({ avanza, gira, dispara });
        expect(Math.abs(vueltaCorta(m.mira! - mira))).toBeLessThan((0.42 * Math.PI) / 180);
        expect(Math.abs(m.mira!)).toBeLessThanOrEqual(Math.PI);
      }
  });

  it('el paquete también, con ocho personas entra sin partirse', () => {
    const ocho = Array.from({ length: 200 }, () => [1, SUELTO, CPU, 4, 5, 6, 7, 8]);
    const p = { numero: 3, tick: 70_000, ventaja: -300, recibidos: 69_000, desde: 69_001 };
    const lleno = escribirPaquete({ ...p, cuadros: ocho });
    expect(lleno.byteLength).toBeLessThan(1300);
    const vuelta = leerPaquete(lleno, 8, limpiar)!;
    expect(vuelta.cuadros.length).toBeLessThanOrEqual(MAX_CUADROS);
    expect(vuelta.cuadros[0]).toEqual(ocho[0]!.map(limpiar));
  });
});
