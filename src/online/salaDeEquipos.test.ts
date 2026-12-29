/**
 * Varios clientes contra el servidor de salas de verdad: entran, arman equipos, eligen, pelean, votan y
 * se van. Lo único de mentira es el navegador (`testing/navegadores.ts`).
 */
import type { Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { crearServidor } from '../../servidor/servidor.ts';
import { aBits } from './entradas';
import { huella } from './cuadro';
import { crearRival } from '../ui/rival';
import { abiertas, abrirNavegador, enchufar, PAGINA } from './testing/navegadores';
import type { Navegador } from './testing/navegadores';

let servidor: Server;
let gente: Navegador[] = [];

beforeEach(async () => {
  servidor = crearServidor({ origenes: [PAGINA], porMinuto: 1000 });
  await new Promise<void>((listo) => servidor.listen(0, '127.0.0.1', listo));
  enchufar(`http://127.0.0.1:${(servidor.address() as AddressInfo).port}`);
});
afterEach(async () => {
  for (const n of gente) n.useEquipos.getState().salir();
  gente = [];
  await new Promise((listo) => setTimeout(listo, 20));
  for (const c of [...abiertas]) c.close();
  servidor.closeAllConnections();
  servidor.close();
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

const hasta = (que: () => boolean, ms = 4000) => vi.waitUntil(que, { timeout: ms, interval: 2 });
const e = (n: Navegador) => n.useEquipos.getState();
const flujo = (n: Navegador) => n.store.getState().flujo;
const enTodos = (que: (n: Navegador) => boolean, ms?: number) => hasta(() => gente.every(que), ms);

/** Una sala con `n` adentro; el primero es el jefe. */
async function juntar(n: number): Promise<Navegador[]> {
  gente = [];
  for (let i = 0; i < n; i++) gente.push(await abrirNavegador());
  gente.forEach((x, i) =>
    e(x).ponerNombre(['Thiago', 'Juan', 'Mateo', 'Workill', 'Mariano', 'Jesús'][i]!),
  );
  await e(gente[0]!).crear();
  for (const [i, x] of gente.entries()) {
    if (i === 0) continue;
    // Entra por la misma puerta que a una sala de dos.
    await x.useOnline.getState().entrar(e(gente[0]!).codigo!);
    await hasta(() => e(gente[0]!).jugadores.length === i + 1);
  }
  await enTodos((x) => e(x).estado === 'sala' && e(x).jugadores.length === n);
  // A un round, para no tardar; el resto lo prueba el de los rounds.
  const valor = { rounds: 'uno', tiempo: 'normal' } as const;
  gente[0]!.store.getState().despachar({ tipo: 'opciones', valor });
  return gente;
}

const PIBES = ['juan', 'thiago', 'mateo', 'mariano', 'workill'];
/** Todos eligen personaje, el jefe elige el mapa y arranca la pelea. */
async function elegirYPelear(personajes = PIBES): Promise<void> {
  await enTodos((x) => flujo(x).pantalla === 'seleccion');
  for (const [i, x] of gente.entries()) {
    const { s, apuntar, confirmar } = x.useSeleccion.getState();
    const id = personajes[i % personajes.length]!;
    s.grilla.forEach((fila, f) =>
      fila.forEach((c, k) => {
        if (c.tipo === 'personaje' && c.id === id) apuntar(x.ladoMio(), [f, k]);
      }),
    );
    confirmar(x.ladoMio());
  }
  await enTodos((x) => !!x.personajesElegidos(e(x).puestos, e(x).jugadores));
  // Lo despachan todas las pantallas; solo vale la del jefe.
  for (const x of [...gente].reverse())
    x.store.getState().despachar({ tipo: 'verMapas', p1: '', p2: '' });
  await enTodos((x) => flujo(x).pantalla === 'mapa');
  const jefe = gente[0]!.store.getState();
  jefe.despachar({ tipo: 'escenario', id: 'escuela' });
  jefe.despachar({ tipo: 'elegir', p1: flujo(gente[0]!).p1!, p2: flujo(gente[0]!).p2! });
  await enTodos((x) => flujo(x).pantalla === 'intro' && flujo(x).escenario === 'escuela');
  // Uno solo saltea la entrada.
  gente.at(-1)!.store.getState().despachar({ tipo: 'introTerminada' });
  gente.at(-1)!.avisarListo();
  await enTodos((x) => flujo(x).pantalla === 'pelea');
}

/** Juega con la CPU en cada compu, a cinco ticks por cuadro, hasta que `seguir` diga basta. */
async function jugar(seguir: () => boolean, ms = 25_000): Promise<void> {
  const cpus = gente.map((_, i) => crearRival('dificil', 40 + i));
  const limite = Date.now() + ms;
  while (seguir() && Date.now() < limite) {
    for (const [i, x] of gente.entries()) {
      const duelo = x.dueloActual();
      if (!duelo || flujo(x).pantalla !== 'pelea') continue;
      const lado = flujo(x).yo;
      duelo.cuadro(5 / 60, () =>
        aBits({ ...cpus[i]!(duelo.partida.match, lado), tag: duelo.sesion.tick % 500 < 2 }),
      );
      x.anotarHuellas(duelo.sacarHuellas());
      if (duelo.terminado) {
        const m = duelo.sesion.seguro.partida.match;
        x.store.getState().despachar({
          tipo: 'finPartida',
          ganador: m.winner ?? 0,
          adentro: [m.teams![0].active, m.teams![1].active],
        });
        x.store.getState().despachar({ tipo: 'victoriaTerminada' });
      }
    }
    await new Promise((listo) => setTimeout(listo, 0));
  }
}
const terminar = () => jugar(() => gente.some((x) => flujo(x).pantalla === 'pelea'));

function vieronLoMismo(): void {
  expect(gente.map((x) => flujo(x).pantalla)).toEqual(gente.map(() => 'victoria'));
  const huellas = gente.map((x) => huella(x.dueloActual()!.sesion.seguro));
  expect(new Set(huellas).size).toBe(1);
  expect(new Set(gente.map((x) => flujo(x).ganador)).size).toBe(1);
  for (const x of gente) expect(e(x).desfase).toBeNull();
}

describe('sala por equipos contra el servidor de verdad', () => {
  it('cinco entran con el mismo código, se acomodan 3 contra 2 y todos ven lo mismo', async () => {
    await juntar(5);
    // Van entrando de a uno por equipo.
    const lados = () => e(gente[4]!).jugadores.map((j) => [j.nombre, j.equipo]);
    expect(lados()).toEqual([
      ['Thiago', 0],
      ['Juan', 1],
      ['Mateo', 0],
      ['Workill', 1],
      ['Mariano', 0],
    ]);
    // En un equipo entran tres: el cuarto se queda donde estaba.
    e(gente[3]!).cambiarEquipo();
    await new Promise((listo) => setTimeout(listo, 60));
    expect(lados()[3]).toEqual(['Workill', 1]);
    // Solo el jefe empieza.
    e(gente[2]!).empezar();
    expect(e(gente[2]!).puestos).toBeNull();
    e(gente[0]!).empezar();
    await elegirYPelear();
    for (const x of gente) {
      expect(flujo(x).equipos).toEqual([
        ['juan', 'mateo', 'workill'],
        ['thiago', 'mariano'],
      ]);
      expect(flujo(x).yo).toBe(gente.indexOf(x) % 2 ? 2 : 1);
    }
    await terminar();
    vieronLoMismo();
  }, 40_000);

  it('2 contra 1: con todos los votos hay revancha, y si uno quiere cambiar equipos vuelven a la sala', async () => {
    await juntar(3);
    e(gente[0]!).empezar();
    await elegirYPelear();
    await terminar();
    vieronLoMismo();
    for (const x of gente) x.store.getState().despachar({ tipo: 'revancha' });
    await enTodos((x) => flujo(x).pantalla === 'pelea' && e(x).pelea === 2);
    await terminar();
    vieronLoMismo();
    e(gente[1]!).votar('sala');
    for (const x of gente) x.store.getState().despachar({ tipo: 'revancha' });
    await enTodos((x) => flujo(x).pantalla === 'menu' && e(x).puestos === null);
    // La sala sigue abierta y se puede armar otra cosa.
    e(gente[2]!).cambiarEquipo();
    await enTodos((x) => e(x).jugadores.filter((j) => j.equipo === 1).length === 2);
    e(gente[0]!).empezar();
    await enTodos((x) => flujo(x).pantalla === 'seleccion' && e(x).puestos?.[1].length === 2);
  }, 60_000);

  it('los rounds y el tiempo que elige el jefe valen para todos', async () => {
    const [jefe, b] = await juntar(4);
    // Lo que tenía puesto un invitado no cuenta.
    const suyas = { rounds: 'uno', tiempo: 'corto' } as const;
    b!.store.getState().despachar({ tipo: 'opciones', valor: suyas });
    const valor = { rounds: 'cinco', tiempo: 'libre' } as const;
    jefe!.store.getState().despachar({ tipo: 'opciones', valor });
    e(jefe!).empezar();
    await elegirYPelear();
    b!.store.getState().despachar({ tipo: 'opciones', valor: suyas });
    for (const x of gente) {
      expect(flujo(x).opciones).toEqual(valor);
      expect(x.dueloActual()!.partida.match).toMatchObject({
        roundsToWin: 3,
        roundTicksLimit: Number.MAX_SAFE_INTEGER,
      });
    }
    await terminar();
    vieronLoMismo();
    const m = b!.dueloActual()!.sesion.seguro.partida.match;
    expect(Math.max(...m.roundWins)).toBe(3);
    // La revancha es con lo mismo.
    for (const x of gente) x.store.getState().despachar({ tipo: 'revancha' });
    await enTodos((x) => flujo(x).pantalla === 'pelea' && e(x).pelea === 2);
    for (const x of gente) expect(x.dueloActual()!.partida.match.roundsToWin).toBe(3);
  }, 60_000);

  it('uno cierra la página en plena pelea: sigue sin él y su lugar queda para otro', async () => {
    const [jefe, , , cuarto] = await juntar(4);
    e(jefe!).empezar();
    await elegirYPelear();
    await jugar(() => jefe!.dueloActual()!.sesion.tick < 200);
    e(cuarto!).salir();
    gente = gente.slice(0, 3);
    await jugar(() => jefe!.dueloActual()!.sesion.bajas.size === 0);
    await terminar();
    vieronLoMismo();
    const m = jefe!.dueloActual()!.sesion.seguro.partida.match;
    expect(m.teams![1].members[1]!.retired).toBe(true);
    // Al terminar faltan jugadores: vuelven a la sala aunque todos pidan revancha.
    for (const x of gente) x.store.getState().despachar({ tipo: 'revancha' });
    await enTodos((x) => flujo(x).pantalla === 'menu' && e(x).jugadores.length === 3);
    expect(e(gente[1]!).aviso).toMatch(/Se fue alguien/);
    const nuevo = await abrirNavegador();
    await nuevo.useOnline.getState().entrar(e(jefe!).codigo!);
    gente.push(nuevo);
    await enTodos((x) => e(x).jugadores.length === 4);
  }, 40_000);

  it('el que entra con la pelea empezada espera en la sala y juega la próxima', async () => {
    await juntar(3);
    e(gente[0]!).empezar();
    await elegirYPelear();
    const tarde = await abrirNavegador();
    await tarde.useOnline.getState().entrar(e(gente[0]!).codigo!);
    await hasta(() => e(tarde).jugadores.length === 4);
    expect(flujo(tarde).pantalla).toBe('menu');
    await terminar();
    vieronLoMismo();
    for (const x of gente) e(x).votar('sala');
    gente.push(tarde);
    await enTodos((x) => flujo(x).pantalla === 'menu' && !e(x).puestos);
    e(gente[0]!).empezar();
    await enTodos((x) => flujo(x).pantalla === 'seleccion' && e(x).puestos!.flat().length === 4);
  }, 40_000);

  it('si se va uno mientras eligen, vuelven a armar los equipos; si se va el jefe, se cierra', async () => {
    const [jefe, b, c] = await juntar(3);
    e(jefe!).empezar();
    await enTodos((x) => flujo(x).pantalla === 'seleccion');
    c!.store.getState().despachar({ tipo: 'volver' });
    expect(flujo(c!).pantalla).toBe('menu');
    gente = [jefe!, b!];
    await enTodos((x) => flujo(x).pantalla === 'menu' && e(x).jugadores.length === 2);
    expect(e(b!).aviso).toMatch(/Se fue Mateo/);
    e(jefe!).salir();
    await hasta(() => e(b!).estado === 'libre');
    expect(e(b!).aviso).toBe('Se fue el que armó la sala.');
  }, 20_000);

  it('el jefe puede seguir sin uno que quedó colgado', async () => {
    const [jefe, b] = await juntar(4);
    e(jefe!).empezar();
    await elegirYPelear();
    await jugar(() => jefe!.dueloActual()!.sesion.tick < 150);
    // El segundo está peleando y se queda duro: los demás lo esperan.
    gente = gente.filter((x) => x !== b);
    await jugar(() => jefe!.dueloActual()!.esperando < 1);
    expect(jefe!.dueloActual()!.sesion.esperado).toBe(2);
    e(jefe!).seguirSin(2);
    await hasta(() => e(b!).estado === 'libre');
    expect(e(b!).aviso).toMatch(/Siguieron sin vos/);
    await terminar();
    vieronLoMismo();
  }, 40_000);

  it('uno con otra versión del juego no entra, y se le dice por qué', async () => {
    const [jefe] = await juntar(2);
    const viejo = await abrirNavegador();
    vi.doMock('./config', async (real) => ({ ...(await real<object>()), VERSION: 'vieja' }));
    const otro = await abrirNavegador();
    vi.doUnmock('./config');
    await otro.useOnline.getState().entrar(e(jefe!).codigo!);
    await hasta(() => e(otro).estado === 'libre');
    expect(e(otro).aviso).toMatch(/versiones distintas/);
    expect(e(jefe!).jugadores).toHaveLength(2);
    // Y el lugar quedó libre para uno que sí.
    await viejo.useOnline.getState().entrar(e(jefe!).codigo!);
    await hasta(() => e(jefe!).jugadores.length === 3);
    expect(e(viejo).yo).toBe(3);
    gente.push(viejo);
  }, 20_000);
});

describe('la sala de dos, con el mismo servidor', () => {
  it('sigue igual: se encuentran, eligen y arranca la pelea', async () => {
    const [a, b] = [await abrirNavegador(), await abrirNavegador()];
    await a.useOnline.getState().crear();
    await b.useOnline.getState().entrar(a.useOnline.getState().codigo!);
    await hasta(() => [a, b].every((x) => flujo(x).pantalla === 'seleccion'));
    expect([flujo(a), flujo(b)]).toMatchObject([
      { modo: 'online', yo: 1 },
      { modo: 'online', yo: 2 },
    ]);
    expect(e(b).estado).toBe('libre');
    a.useOnline.getState().salir();
    await hasta(() => b.useOnline.getState().estado === 'libre');
    expect(b.useOnline.getState().aviso).toBe('Tu rival se fue.');
  }, 20_000);
});

describe('con el servidor del VPS sin actualizar', () => {
  it('la sala por equipos avisa que falta actualizarlo, y la de dos anda', async () => {
    // El de antes no entiende `lugares` y contesta sin decir cuántos entran.
    const pedir = globalThis.fetch;
    vi.stubGlobal('fetch', async (url: string, o: RequestInit) => {
      const r = await pedir(url, url.endsWith('/salas') ? { ...o, body: '{}' } : o);
      if (r.status === 204 || !r.headers.get('content-type')?.includes('json')) return r;
      const { codigo, clave, iceServers } = (await r.json()) as Record<string, unknown>;
      return new Response(JSON.stringify({ codigo, clave, iceServers }), { status: r.status });
    });
    const [a, b] = [await abrirNavegador(), await abrirNavegador()];
    await e(a).crear();
    expect(e(a)).toMatchObject({ estado: 'libre' });
    expect(e(a).aviso).toMatch(/hay que actualizarlo/);
    await a.useOnline.getState().crear();
    await b.useOnline.getState().entrar(a.useOnline.getState().codigo!);
    await hasta(() => [a, b].every((x) => flujo(x).pantalla === 'seleccion'));
    a.useOnline.getState().salir();
  }, 20_000);
});
