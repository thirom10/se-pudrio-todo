import { describe, expect, it } from 'vitest';
import { escenarios, obtenerEscenario, construirRegistroEscenarios } from './registro';
import type { FichaEscenario } from './fichaEscenario';

function relleno(id: string, campos: Partial<FichaEscenario> = {}): FichaEscenario {
  return {
    id,
    nombre: id,
    colores: { piso: '#3a3446', fondo: '#14121a' },
    luz: { ambiental: 0.5, direccional: 1, posicion: { x: 3, y: 6, z: 4 } },
    spawnP1: { x: -2, y: 0, z: 0 },
    spawnP2: { x: 2, y: 0, z: 0 },
    camera: { x: 0, y: 1.7, z: 6 },
    limites: { xMin: -5, xMax: 5 },
    ...campos,
  };
}

describe('construirRegistroEscenarios', () => {
  it('ordena por id y busca por id', () => {
    const r = construirRegistroEscenarios({
      './oficina/ficha.ts': { default: relleno('oficina') },
      './deposito/ficha.ts': { default: relleno('deposito') },
    });
    expect(r.escenarios.map((e) => e.id)).toEqual(['deposito', 'oficina']);
    expect(r.obtenerEscenario('oficina')?.nombre).toBe('oficina');
    expect(r.obtenerEscenario('inexistente')).toBeUndefined();
  });

  it('nombra la carpeta cuando la ficha del escenario está mal', () => {
    let error = '';
    try {
      construirRegistroEscenarios({ './oficina/ficha.ts': { default: relleno('otra-cosa') } });
    } catch (e) {
      error = (e as Error).message;
    }
    expect(error).toContain('oficina');
  });

  it('rechaza escenarios duplicados y módulos sin export por defecto', () => {
    expect(() =>
      construirRegistroEscenarios({
        './oficina/ficha.ts': { default: relleno('oficina') },
        './oficina2/ficha.ts': { default: relleno('oficina') },
      }),
    ).toThrowError(/oficina2/);
    expect(() => construirRegistroEscenarios({ './oficina/ficha.ts': {} })).toThrowError(/oficina/);
  });
});

describe('registro real de escenarios (import.meta.glob)', () => {
  it('encuentra la oficina', () => {
    expect(escenarios.map((e) => e.id)).toContain('oficina');
    const oficina = obtenerEscenario('oficina')!;
    expect(oficina.nombre).toBeTruthy();
    // Todavía no hay .glb: la ficha tiene que traer los valores de respaldo.
    expect(oficina.spawnP1.x).toBeLessThan(0);
    expect(oficina.spawnP2.x).toBeGreaterThan(0);
    expect(oficina.limites).toEqual({ xMin: -5, xMax: 5 });
  });

  it('todas las fichas del repo validan', () => {
    expect(escenarios.length).toBeGreaterThanOrEqual(1);
    expect(escenarios.every((e) => e.colores.fondo.startsWith('#'))).toBe(true);
  });
});
