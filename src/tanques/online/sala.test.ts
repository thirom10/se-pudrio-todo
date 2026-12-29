/**
 * Varias compus enteras contra el servidor de salas de verdad: cada una con sus propios módulos, su sala y
 * su partida. Lo único de mentira es el WebRTC, que entrega tarde y pierde paquetes, y el reloj, que corre
 * más rápido.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { apagarRed, dormir, pasarHasta, prenderRed } from '../../online/testing/red';
import { terminada } from '../motor/partida';
import type { Partida } from '../motor/tipos';
import { alguien } from '../testing/alguien';

async function prenderCompu(semilla: number, nombre: string) {
  vi.resetModules();
  const { useSala, yaCargue, anotarHuellas } = await import('./useSala');
  const { useTanques } = await import('../estado');
  useSala.getState().ponerNombre(nombre);
  const juega = alguien(semilla);
  let partida: Partida | null = null;
  let cuadros = 0;
  /** Las huellas de lo confirmado, tick por tick. */
  let huellas: number[] = [];
  return {
    sala: useSala.getState,
    tanques: useTanques.getState,
    huellas: () => huellas,
    firme: () => useTanques.getState().enLinea!.linea.firme,
    /** Lo que hace `useLoop` en cada cuadro. */
    cuadro: (dt: number) => {
      const e = useTanques.getState();
      if (!e.enLinea || !e.partida) return;
      if (partida !== e.partida) [partida, cuadros, huellas] = [e.partida, 0, []];
      if (++cuadros === 3) yaCargue();
      const nuevos = e.enLinea.cuadro(dt, () => juega(e.partida!, e.yo));
      const suyas = e.enLinea.sacarHuellas();
      for (const { tick, valor } of suyas) huellas[tick] = valor;
      anotarHuellas(suyas);
      e.publicar(e.enLinea.alfa, nuevos);
      if (terminada(e.enLinea.linea.firme)) e.terminar();
    },
  };
}
type Compu = Awaited<ReturnType<typeof prenderCompu>>;

let compus: Compu[] = [];
const jugando = () => compus.some((c) => c.tanques().pantalla === 'partida');
const hasta = (que: () => boolean, maximo?: number) =>
  pasarHasta(que, (dt) => compus.forEach((c) => c.cuadro(dt)), jugando, maximo);

beforeEach(async () => {
  compus = [];
  await prenderRed();
});
afterEach(async () => {
  for (const c of compus) c.sala().salir();
  await apagarRed();
});

const NOMBRES = ['Ana', 'Beto', 'Caro', 'Dani', 'Eli', 'Fede', 'Gabi', 'Hugo'];

/** Todos en la partida, que se gana con una ronda: enteras tardarían demasiado. */
async function cortita(cuales: readonly Compu[] = compus): Promise<void> {
  await hasta(() => cuales.every((x) => x.tanques().pantalla === 'partida'));
  for (const x of cuales)
    for (const s of [x.tanques().partida!, x.firme()]) Object.assign(s, { meta: 1 });
}

/** `n` compus en la misma sala; la primera la armó. */
async function sala(n: number): Promise<Compu[]> {
  const jefe = await prenderCompu(1, NOMBRES[0]!);
  compus.push(jefe);
  await jefe.sala().crear();
  expect(jefe.sala()).toMatchObject({ estado: 'adentro', yo: 1 });
  expect(jefe.tanques().pantalla).toBe('sala');
  for (let i = 1; i < n; i++) {
    const c = await prenderCompu(i + 1, NOMBRES[i]!);
    compus.push(c);
    void c.sala().entrar(`https://x.test/?juego=tanques&sala=${jefe.sala().codigo}`);
    await hasta(() => c.sala().estado === 'adentro' && jefe.sala().gente.length === i + 1);
  }
  await hasta(() => compus.every((c) => c.sala().gente.length === n));
  return compus;
}

/** Las huellas que tienen dos compus en los mismos ticks. */
function comparar(a: Compu, b: Compu): number {
  let iguales = 0;
  a.huellas().forEach((valor, tick) => {
    const otra = b.huellas()[tick];
    if (otra === undefined) return;
    expect(otra, `tick ${tick}`).toBe(valor);
    iguales++;
  });
  return iguales;
}
const tabla = (c: Compu) => c.firme().tanques.map((t) => [t.id, t.ganadas, t.bajas, t.propias]);

describe('una sala de tanques contra el servidor de verdad', () => {
  it('cuatro entran, eligen, juegan hasta el final viendo lo mismo, y hay revancha', async () => {
    const [jefe, b, c, d] = (await sala(4)) as [Compu, Compu, Compu, Compu];
    expect(d.sala().gente.map((p) => p.nombre)).toEqual(['Ana', 'Beto', 'Caro', 'Dani']);
    // Se puede repetir el personaje.
    b.sala().elegir({ personaje: 'thiago' });
    c.sala().elegir({ personaje: 'thiago' });
    // Solo el jefe decide las rondas, la CPU y cuándo se empieza.
    d.sala().elegir({ meta: 10, hasta: 0 });
    d.sala().empezar();
    jefe.sala().elegir({ meta: 5, hasta: 6 });
    await hasta(() => d.sala().meta === 5);
    jefe.sala().elegir({ meta: 3 });
    await hasta(() =>
      compus.every(
        (x) =>
          x.sala().meta === 3 &&
          x.sala().hasta === 6 &&
          x.sala().gente.filter((p) => p.personaje === 'thiago').length === 2,
      ),
    );
    expect(d.tanques().pantalla).toBe('sala');

    jefe.sala().empezar(11);
    await cortita();
    for (const x of compus) {
      const { partida, yo, puestos } = x.tanques();
      expect(partida!.tanques).toHaveLength(6);
      expect(partida!.tanques[yo]!.humano).toBe(true);
      expect(puestos[yo]!.nombre).toBe(x.sala().gente.find((p) => p.lugar === x.sala().yo)!.nombre);
    }
    expect(new Set(compus.map((x) => x.tanques().yo)).size).toBe(4);
    await hasta(() => compus.every((x) => x.tanques().pantalla === 'final'));
    for (const x of compus) {
      expect(tabla(x)).toEqual(tabla(jefe));
      expect(comparar(jefe, x)).toBeGreaterThan(8);
    }
    // Y no fue porque no hubiera nada que corregir.
    expect(d.tanques().enLinea!.linea.correcciones.veces).toBeGreaterThan(50);

    const primera = compus.map((x) => x.tanques().numero);
    jefe.sala().empezar(12);
    await hasta(() => compus.every((x, i) => x.tanques().numero === primera[i]! + 1));
    await cortita();
    await hasta(() => compus.every((x) => (x.tanques().partida?.tick ?? 0) > 400));

    // Uno se va en plena partida: lo sigue manejando la CPU y su lugar queda libre.
    const cual = b.tanques().yo;
    b.sala().salir();
    expect(b.tanques().pantalla).toBe('entrada');
    await hasta(() => c.sala().gente.length === 3);
    await hasta(() => c.tanques().enLinea!.autos().filter(Boolean).length === 1);
    expect(c.firme().tanques[cual]).toBeDefined();
    // Alguien nuevo puede entrar mientras tanto, y espera en la sala.
    await dormir(300);
    void b.sala().entrar(jefe.sala().codigo);
    await hasta(() => b.sala().estado === 'adentro');
    expect(b.sala().jugando).toBe(true);
    expect(b.tanques().pantalla).toBe('sala');
    await hasta(() => [jefe, c, d].every((x) => x.tanques().pantalla === 'final'));
    for (const x of [c, d]) expect(comparar(jefe, x)).toBeGreaterThan(5);

    // El jefe los lleva a todos de vuelta a la sala.
    jefe.sala().volverALaSala();
    await hasta(() => compus.every((x) => x.tanques().pantalla === 'sala' && !x.sala().jugando));
    expect(d.sala().gente).toHaveLength(4);
  }, 60_000);

  it('ocho a la vez, cada uno con su conexión, ven lo mismo tick a tick; el noveno no entra', async () => {
    const todos = await sala(8);
    const otro = await prenderCompu(9, 'Iván');
    compus.push(otro);
    await otro.sala().entrar(todos[0]!.sala().codigo);
    expect(otro.sala()).toMatchObject({ estado: 'libre', aviso: 'Esa sala ya está completa.' });
    compus.pop();
    todos[0]!.sala().empezar(5);
    await cortita();
    await hasta(() => todos.every((x) => x.tanques().pantalla === 'final'));
    for (const x of todos) {
      expect(tabla(x)).toEqual(tabla(todos[0]!));
      expect(comparar(todos[0]!, x)).toBeGreaterThan(8);
    }
  }, 60_000);

  it('si se va el que armó la sala, cada uno termina la partida contra la CPU', async () => {
    const [jefe, b, c] = (await sala(3)) as [Compu, Compu, Compu];
    jefe.sala().elegir({ hasta: 4 });
    jefe.sala().empezar(3);
    await cortita();
    await hasta(() => compus.every((x) => (x.tanques().partida?.tick ?? 0) > 400));
    jefe.sala().salir();
    await hasta(() => b.sala().solo && c.sala().solo);
    expect(b.tanques().pantalla).toBe('partida');
    await hasta(() => b.tanques().pantalla === 'final' && c.tanques().pantalla === 'final');
    b.sala().salir();
    expect(b.tanques().pantalla).toBe('entrada');
    expect(b.sala()).toMatchObject({ estado: 'libre', solo: false });
  }, 60_000);

  it('solo se puede empezar con alguien más, o contra la CPU', async () => {
    const [jefe] = (await sala(1)) as [Compu];
    jefe.sala().empezar();
    expect(jefe.tanques().pantalla).toBe('sala');
    jefe.sala().elegir({ hasta: 3 });
    jefe.sala().empezar(1);
    expect(jefe.tanques().pantalla).toBe('partida');
    await cortita();
    await hasta(() => jefe.tanques().pantalla === 'final');
  });

  it('códigos mal escritos y salas de otros juegos', async () => {
    const c = await prenderCompu(1, 'Ana');
    compus.push(c);
    await c.sala().entrar('ab');
    expect(c.sala().aviso).toMatch(/5 letras/);
    await c.sala().entrar('BBBBB');
    expect(c.sala().aviso).toMatch(/no existe/);
    const { crearGrupo } = await import('../../online/sala');
    for (const [juego, dice] of [
      ['peleas', /desde Peleas/],
      ['carreras', /desde Carreras/],
      ['bardo', /desde Todos contra todos/],
    ] as const) {
      const servidor = String(import.meta.env.VITE_SERVIDOR_ONLINE);
      const { codigo } = await crearGrupo(servidor, 4, juego);
      await c.sala().entrar(codigo);
      expect(c.sala()).toMatchObject({ estado: 'libre' });
      expect(c.sala().aviso).toMatch(dice);
    }
  });
});
