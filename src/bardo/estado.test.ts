import { afterEach, describe, expect, it } from 'vitest';
import { personajesJugables } from '../characters/registro';
import { escenarios } from '../stages/registro';
import { CPU } from './bits';
import { CANTIDADES, armarPelea, armarPuestos, nombresDe, useBardo, vestidos } from './estado';
import { huellaDe } from './motor/copiar';
import { avanzarPelea } from './motor/pelea';
import { leerMensaje } from './online/mensajes';
import { seguirMirando } from './useLoop';

const e = useBardo.getState;
afterEach(() => e().volver());

describe('quiénes pelean', () => {
  const gente = [
    { lugar: 1, nombre: 'Tito', personaje: 'thiago' },
    { lugar: 3, nombre: '', personaje: 'juan' },
  ];

  it('con CPU se completa hasta donde dice, primero con los que nadie eligió', () => {
    const puestos = armarPuestos(gente, personajesJugables.length, 9);
    expect(puestos).toHaveLength(personajesJugables.length);
    expect(new Set(puestos.map((p) => p.id)).size).toBe(personajesJugables.length);
    expect(puestos.filter((p) => p.lugar !== null).map((p) => p.lugar)).toHaveLength(2);
    expect(armarPuestos(gente, 8, 9)).toHaveLength(8);
    expect(armarPuestos(gente, 0, 9)).toHaveLength(2);
  });

  it('con la misma semilla, los mismos en el mismo lugar', () => {
    expect(armarPuestos(gente, 8, 4)).toEqual(armarPuestos(gente, 8, 4));
    expect(armarPuestos(gente, 8, 4)).not.toEqual(armarPuestos(gente, 8, 5));
  });

  it('los nombres repetidos se numeran, y el personaje repetido cambia de ropa', () => {
    const puestos = [
      { id: 'juan', nombre: '' },
      { id: 'juan', nombre: 'Tito' },
      { id: 'juan', nombre: '' },
    ];
    expect(nombresDe(puestos)).toEqual(['Juan', 'Tito', 'Juan 2']);
    expect(new Set(vestidos(puestos).map((f) => f.colores.primario)).size).toBe(3);
  });

  it.each(escenarios.map((x) => x.id))('en «%s» entran ocho sin quedar metidos en nada', (id) => {
    const pelea = armarPelea(armarPuestos(gente, 8, 2), id, 2)!;
    const lugares = pelea.peleadores.map(({ f }) => f);
    for (const a of lugares)
      for (const b of lugares)
        if (a !== b) expect(Math.hypot(a.x - b.x, a.z - b.z)).toBeGreaterThan(0.9);
    // Nadie sale corrido por estar pisando algo.
    const antes = lugares.map((f) => [f.x, f.z]);
    avanzarPelea(
      pelea,
      lugares.map(() => 0),
    );
    expect(lugares.map((f) => [f.x, f.z])).toEqual(antes);
  });
});

describe('las pantallas', () => {
  it('entrada, pelea, pausa, final y revancha', () => {
    e().elegir({ personaje: 'juan', escenario: 'escuela', cuantos: 4 });
    e().pelearSolo(7);
    expect(e()).toMatchObject({ pantalla: 'pelea', enLinea: null });
    expect(e().puestos[e().yo]).toMatchObject({ id: 'juan', lugar: 1 });
    expect(e().vistas).toEqual([{ yo: e().yo, mirando: e().yo }]);
    e().alternarPausa();
    expect(e().pausado).toBe(true);
    e().alternarPausa();
    e().terminar();
    expect(e().pantalla).toBe('final');
    const numero = e().numero;
    e().pelearSolo(8);
    expect(e()).toMatchObject({ pantalla: 'pelea', numero: numero + 1 });
    e().volver();
    expect(e()).toMatchObject({ pantalla: 'entrada', pelea: null, puestos: [] });
  });

  it.each(CANTIDADES)('contra la CPU se puede con %i', (n) => {
    e().elegir({ cuantos: n });
    e().pelearSolo(1);
    expect(e().pelea!.peleadores).toHaveLength(n);
  });

  it('ya caído se mira a otro, y con cambiar de rival al que sigue', () => {
    e().elegir({ cuantos: 4 });
    e().pelearSolo(3);
    const s = e().pelea!;
    for (const i of [0, 2]) s.peleadores[i]!.f.state = 'ko';
    expect(seguirMirando(s, 0, false)).toBe(1);
    expect(seguirMirando(s, 1, false)).toBe(1);
    expect(seguirMirando(s, 1, true)).toBe(3);
    expect(seguirMirando(s, 3, true)).toBe(1);
    for (const p of s.peleadores) p.f.state = 'ko';
    expect(seguirMirando(s, 1, true)).toBe(1);
  });
});

describe('lo que se dicen las compus', () => {
  const puestos = armarPuestos([{ lugar: 1, nombre: 'Tito', personaje: 'juan' }], 4, 1);
  const arranca = { t: 'arranca', n: 2, escenario: 'oficina', tiempo: 0, semilla: 5, puestos };

  it('lo que mandamos se entiende, y arma la misma pelea en la otra', () => {
    const m = leerMensaje(JSON.stringify(arranca));
    expect(m).toEqual(arranca);
    if (m?.t !== 'arranca') throw new Error('no era');
    const [a, b] = [puestos, m.puestos].map((p) => armarPelea(p, 'oficina', 5)!);
    for (let i = 0; i < 400; i++)
      for (const s of [a!, b!])
        avanzarPelea(
          s,
          s.peleadores.map(() => CPU),
        );
    expect(huellaDe(a!)).toBe(huellaDe(b!));
  });

  it.each([
    ['basura', 'hola'],
    ['otro escenario', JSON.stringify({ ...arranca, escenario: 'la-luna' })],
    ['alguien que no existe', JSON.stringify({ t: 'elijo', personaje: 'goku' })],
    ['uno solo', JSON.stringify({ ...arranca, puestos: puestos.slice(0, 1) })],
    ['nueve', JSON.stringify({ ...arranca, puestos: [...puestos, ...puestos, ...puestos] })],
    [
      'dos en el mismo lugar',
      JSON.stringify({ ...arranca, puestos: puestos.map((p) => ({ ...p, lugar: 1 })) }),
    ],
    [
      'sin el jefe',
      JSON.stringify({ ...arranca, puestos: puestos.map((p) => ({ ...p, lugar: null })) }),
    ],
    ['un tiempo que no está en la lista', JSON.stringify({ ...arranca, tiempo: 7 })],
    ['una semilla rota', JSON.stringify({ ...arranca, semilla: 1.5 })],
    ['nada', 'null'],
  ])('%s no se cree', (_, texto) => {
    expect(leerMensaje(texto)).toBeNull();
  });
});
