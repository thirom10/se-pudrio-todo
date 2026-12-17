import { describe, expect, it } from 'vitest';
import { Group, Object3D, Vector3 } from 'three';
import { leerEmpties, propsParaMotor, validarFichaEscenario } from './fichaEscenario';
import oficina from './oficina/ficha';
import type { FichaEscenario } from './fichaEscenario';

function escenarioRelleno(campos: Partial<FichaEscenario> = {}): FichaEscenario {
  return {
    id: 'deposito',
    nombre: 'Depósito',
    colores: { piso: '#3a3446', fondo: '#14121a' },
    luz: { ambiental: 0.5, direccional: 1, posicion: { x: 3, y: 6, z: 4 } },
    spawnP1: { x: -2, y: 0, z: 0 },
    spawnP2: { x: 2, y: 0, z: 0 },
    camera: { x: 0, y: 1.7, z: 6 },
    limites: { xMin: -5, xMax: 5 },
    ...campos,
  };
}

/** Empty suelto, como los que exporta Blender (Empty → Plain Axes). */
function empty(nombre: string, x: number, y: number, z: number): Object3D {
  const e = new Object3D();
  e.name = nombre;
  e.position.set(x, y, z);
  return e;
}

describe('validarFichaEscenario', () => {
  it('acepta un escenario bien completo', () => {
    expect(validarFichaEscenario(escenarioRelleno())).toEqual([]);
  });

  it('rechaza ids que no sirven de nombre de carpeta', () => {
    expect(validarFichaEscenario(escenarioRelleno({ id: 'El Depósito' })).length).toBeGreaterThan(
      0,
    );
  });

  it('avisa cuando el id no coincide con la carpeta', () => {
    const errores = validarFichaEscenario(escenarioRelleno(), { carpeta: 'oficina' });
    expect(errores.some((e) => e.includes('oficina') && e.includes('deposito'))).toBe(true);
  });

  it('rechaza colores que no son hex', () => {
    const f = escenarioRelleno({ colores: { piso: 'gray', fondo: '#14121a' } });
    expect(validarFichaEscenario(f).some((e) => e.includes('piso'))).toBe(true);
  });

  it('exige que los spawns caigan dentro del pasillo', () => {
    const f = escenarioRelleno({ spawnP2: { x: 9, y: 0, z: 0 } });
    expect(validarFichaEscenario(f).some((e) => e.includes('spawnP2'))).toBe(true);
  });

  it('exige luz no negativa y un pasillo coherente', () => {
    expect(
      validarFichaEscenario(
        escenarioRelleno({
          luz: { ambiental: -1, direccional: 1, posicion: { x: 0, y: 1, z: 0 } },
        }),
      ).length,
    ).toBeGreaterThan(0);
    expect(
      validarFichaEscenario(escenarioRelleno({ limites: { xMin: 5, xMax: -5 } })).length,
    ).toBeGreaterThan(0);
  });
});

describe('leerEmpties', () => {
  it('toma las posiciones mundo de los empties, aunque estén anidados', () => {
    const raiz = new Group();
    const padre = new Group();
    padre.position.set(1, 0, 2);
    padre.rotation.y = Math.PI / 2; // 90°: la Z local pasa a X
    raiz.add(padre);
    padre.add(empty('spawn_p1', 0, 0, 0.5));
    raiz.add(empty('spawn_p2', -3, 0, 0));
    raiz.add(empty('camera', 0, 2, 7));

    const leido = leerEmpties(raiz, escenarioRelleno());
    expect(leido.spawnP1.x).toBeCloseTo(1.5);
    expect(leido.spawnP1.y).toBeCloseTo(0);
    expect(leido.spawnP1.z).toBeCloseTo(2);
    expect(leido.spawnP2).toEqual({ x: -3, y: 0, z: 0 });
    expect(leido.camera).toEqual({ x: 0, y: 2, z: 7 });
    expect(leido.advertencias).toEqual([]);
  });

  it('recolecta todos los prop_* con su nombre sin prefijo', () => {
    const raiz = new Group();
    raiz.add(empty('prop_barril', 0, 0.5, 1));
    raiz.add(empty('prop_papas', 2, 0.3, -1));
    raiz.add(empty('escritorio', 1, 0, 0)); // no es un prop

    const leido = leerEmpties(raiz, escenarioRelleno());
    expect(leido.props.map((p) => p.nombre)).toEqual(['barril', 'papas']);
    expect(leido.props[1]?.posicion).toEqual({ x: 2, y: 0.3, z: -1 });
    // Los únicos avisos son por los empties que faltan; «escritorio» no molesta.
    expect(
      leido.advertencias.filter((w) => w.includes('prop') || w.includes('escritorio')),
    ).toEqual([]);
  });

  it('usa los valores de la ficha y avisa cuando falta un empty', () => {
    const leido = leerEmpties(new Group(), escenarioRelleno());
    expect(leido.spawnP1).toEqual({ x: -2, y: 0, z: 0 });
    expect(leido.spawnP2).toEqual({ x: 2, y: 0, z: 0 });
    expect(leido.camera).toEqual({ x: 0, y: 1.7, z: 6 });
    expect(leido.props).toEqual([]);
    expect(leido.advertencias.length).toBeGreaterThanOrEqual(3);
    expect(leido.advertencias.some((w) => w.includes('spawn_p1'))).toBe(true);
    expect(leido.advertencias.some((w) => w.includes('camera'))).toBe(true);
  });

  it('avisa si hay dos empties con el mismo nombre y se queda con el primero', () => {
    const raiz = new Group();
    raiz.add(empty('spawn_p1', -2, 0, 0));
    raiz.add(empty('spawn_p1', 4, 0, 0));
    const leido = leerEmpties(raiz, escenarioRelleno());
    expect(leido.spawnP1.x).toBeCloseTo(-2);
    expect(leido.advertencias.some((w) => w.includes('spawn_p1'))).toBe(true);
  });

  it('ignora un prop sin nombre y lo avisa', () => {
    const raiz = new Group();
    raiz.add(empty('prop_', 1, 1, 1));
    const leido = leerEmpties(raiz, escenarioRelleno());
    expect(leido.props).toEqual([]);
    expect(leido.advertencias.some((w) => w.includes('prop_'))).toBe(true);
  });

  it('no modifica el árbol de la escena', () => {
    const raiz = new Group();
    const e = empty('spawn_p1', -1, 0, 0);
    raiz.add(e);
    e.updateWorldMatrix(true, true);
    const antes = e.getWorldPosition(new Vector3());
    leerEmpties(raiz, escenarioRelleno());
    expect(e.getWorldPosition(new Vector3())).toEqual(antes);
  });
});

describe('props del escenario (issue #8, S6)', () => {
  it('propsParaMotor usa los prop_* leídos del .glb', () => {
    const ficha = escenarioRelleno({ props: [{ nombre: 'taza', x: 1 }] });
    const leidos = [
      { nombre: 'monitor', posicion: { x: -3, y: 0.8, z: 0 } },
      { nombre: 'monitor', posicion: { x: 3, y: 0, z: 0 } },
    ];
    expect(propsParaMotor(ficha, leidos)).toEqual([
      { id: 'monitor', x: -3, y: 0.8 },
      { id: 'monitor-2', x: 3, y: 0 },
    ]);
  });

  it('sin prop_* en el .glb usa el respaldo de la ficha', () => {
    const ficha = escenarioRelleno({ props: [{ nombre: 'taza', x: 1 }] });
    expect(propsParaMotor(ficha, [])).toEqual([{ id: 'taza', x: 1 }]);
    expect(propsParaMotor(ficha)).toEqual([{ id: 'taza', x: 1 }]);
    expect(propsParaMotor(escenarioRelleno())).toEqual([]);
  });

  it('valida los props de respaldo: nombre y X dentro del pasillo', () => {
    const errores = validarFichaEscenario(
      escenarioRelleno({
        props: [
          { nombre: '', x: 0 },
          { nombre: 'silla', x: 9 },
        ],
      }),
    );
    expect(errores.some((e) => e.includes('prop') && e.includes('nombre'))).toBe(true);
    expect(errores.some((e) => e.includes('silla'))).toBe(true);
  });

  it('la oficina trae monitor, silla y taza del prototipo', () => {
    expect(propsParaMotor(oficina).map((p) => p.id)).toEqual(['monitor', 'silla', 'taza']);
  });
});
