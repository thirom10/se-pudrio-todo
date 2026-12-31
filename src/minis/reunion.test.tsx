/**
 * Una reunión entera: la pantalla y ocho celulares, contra el servidor de salas de verdad, desde el QR hasta
 * el podio. Lo de mentira es el WebRTC (`src/online/testing/red.ts`) y que los dedos los mueve la CPU.
 */
import { renderToStaticMarkup } from 'react-dom/server';
import type { ReactElement } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { MenuDeJuegos } from '../ui/MenuDeJuegos';
import { apagarRed, pasarHasta, prenderRed } from '../online/testing/red';
import * as mod from './estado';
import { entrarComoMando } from './conexion/celular';
import type { Celular, EstadoDeCelular } from './conexion/celular';
import type { Vista } from './conexion/mensajes';
import { Festejo, Pausa, Podio, Previa, Puntos } from './ui/Avisos';
import { Sala } from './ui/Sala';
import { Tablero } from './ui/Tablero';
import { TODOS, miniDe } from './juegos/registro';
import type { Dibujo } from './juegos/dibujo/motor';
import type { Impostor } from './juegos/impostor/motor';
import { dibujante } from './juegos/dibujo/motor';
import { teclado } from './teclado';
import { ESPERAS } from './estado';
import { largoDe } from './guion';
import type { Veces } from './seleccion';
import { Juegos } from './celular/Juegos';

// La dirección del servidor se sabe recién cuando se prende.
vi.mock('../online/config', () => ({
  get SERVIDOR() {
    return import.meta.env.VITE_SERVIDOR_ONLINE as string;
  },
  VERSION: 'local',
}));
interface Telefono {
  id: string;
  c: Celular;
  estado: EstadoDeCelular;
  vista: Vista | null;
  vibro: number;
}
let telefonos: Telefono[] = [];

// Al dibujar sin navegador, zustand usa el estado inicial: acá hace falta el de ahora.
mod.useMinis.subscribe((s) => Object.assign(mod.useMinis.getInitialState(), s));

const e = () => mod.useMinis.getState();
const texto = (que: ReactElement) =>
  renderToStaticMarkup(que)
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ');

function telefono(nombre: string, id = `tel-${nombre}`): Telefono {
  const t: Telefono = { id, estado: 'entrando', vista: null, vibro: 0, c: null! };
  t.c = entrarComoMando(
    import.meta.env.VITE_SERVIDOR_ONLINE as string,
    'local',
    e().codigo,
    () => ({ id, nombre, personaje: '' }),
    {
      alCambiar: (estado) => (t.estado = estado),
      alMensaje: (m) => {
        if (m.t === 'vista') t.vista = m.vista;
        else if (m.t === 'vibrar') t.vibro++;
      },
    },
  );
  telefonos.push(t);
  return t;
}

/** Cada celular aprieta lo que apretaría la CPU en su lugar, pero por la red. */
function dedos(): void {
  const { fase, mini, partida, participantes } = e();
  if (fase !== 'juego' || !mini || !partida) return;
  participantes.forEach((p, i) => {
    const t = telefonos.find((x) => x.id === p.id);
    if (!t) return;
    if (mini === 'dibujo') return void dibujar(partida as Dibujo, i, t);
    if (mini === 'impostor') return void sospechar(partida as Impostor, i, t);
    const que = miniDe(mini).pilotear(partida, i);
    t.c.mover({ x: que.x, y: que.y, a: que.tocoA || que.a, b: que.tocoB || que.b });
  });
}
/** Todos tocan enseguida y votan al de al lado. */
function sospechar(s: Impostor, i: number, t: Telefono): void {
  t.c.mover({ a: s.tick % 20 < 10 });
  if (s.momento === 'voto' && s.gente[i]!.voto === null && s.tick % 20 === 0)
    t.c.enviar({ t: 'accion', id: `voto:${(i + 1) % s.gente.length}` });
}
function dibujar(s: Dibujo, i: number, t: Telefono): void {
  if (s.mostrando > 0 || !s.palabra || s.tick % 40) return;
  if (i === dibujante(s))
    t.c.enviar({ t: 'trazo', puntos: [0.2, 0.2, 0.7, 0.6], color: 1, sigue: s.trazos.length > 0 });
  else if (s.trazos.length && !s.acertaron.includes(i))
    t.c.enviar({ t: 'texto', texto: s.tick % 80 ? 'ni idea' : s.palabra });
}

let mandado = 0;
const hasta = (que: () => boolean, maximo = 4_000_000) =>
  pasarHasta(
    que,
    () => {
      dedos();
      e().pasar(1, 1 / 60);
      if (++mandado % 5 === 0) mod.mandarVistas();
    },
    () => false,
    maximo,
  );
/** Deja solo esos, con esas rondas. */
const solo = (veces: Partial<Veces>) => {
  e().ponerTodos('ninguno');
  for (const id of TODOS) if (veces[id]) e().poner(id, veces[id]);
};
const vista = (t: Telefono) => t.vista!;
const tocar = (t: Telefono, id: string) => {
  expect(vista(t).acciones.map((a) => a.id)).toContain(id);
  t.c.enviar({ t: 'accion', id });
};

beforeEach(async () => {
  telefonos = [];
  await prenderRed();
  vi.stubGlobal('window', {
    addEventListener: () => {},
    removeEventListener: () => {},
    location: { href: 'https://juego.test/se-pudrio-todo/', hostname: 'juego.test', search: '' },
  });
  vi.stubGlobal('document', { hidden: false });
  await e().abrir();
  expect(e()).toMatchObject({ fase: 'sala', error: null });
  e().ponerTodos('todos');
});
afterEach(async () => {
  for (const t of telefonos) t.c.cerrar();
  e().cerrar();
  await new Promise((listo) => setTimeout(listo, 300));
  await apagarRed();
});

const NOMBRES = ['Ana', 'Beto', 'Caro', 'Dani', 'Eli', 'Fede', 'Gabi', 'Hugo'];

describe('los mini juegos con celulares', () => {
  it('está en la primera pregunta', () => {
    expect(texto(<MenuDeJuegos />)).toContain('Mini juegos');
  });

  it('entran ocho, el primero maneja el menú y juegan los ocho mini juegos hasta el podio', async () => {
    const html = texto(<Sala />);
    for (const x of ['Escaneá con el celular', e().codigo, '0 de 8']) expect(html).toContain(x);

    const primero = telefono(NOMBRES[0]!);
    await hasta(() => !!primero.vista);
    // Uno solo ya puede empezar: se completa con la CPU.
    expect(vista(primero).acciones[0]).toMatchObject({ id: 'juegos', fuerte: true });
    for (const n of NOMBRES.slice(1)) telefono(n);
    await hasta(() => telefonos.every((t) => t.vista) && e().jugadores.length === 8);
    expect(new Set(e().jugadores.map((j) => j.color)).size).toBe(8);
    for (const n of NOMBRES) expect(texto(<Sala />)).toContain(n);
    expect(vista(telefonos[3]!)).toMatchObject({ acciones: [], detalle: 'Maneja Ana' });

    // Antes de empezar elige los juegos desde su celular: están todos, con una ronda cada uno.
    tocar(primero, 'juegos');
    await hasta(() => !!vista(primero).juegos);
    expect(vista(primero).juegos).toHaveLength(TODOS.length);
    expect(vista(primero).juegos!.every((x) => x.veces === 1 && !x.falta)).toBe(true);
    await hasta(() => vista(telefonos[3]!).detalle === 'Ana está eligiendo los juegos');
    const { juegos, acciones } = vista(primero);
    const enSuCelular = texto(<Juegos juegos={juegos!} acciones={acciones} />);
    for (const id of TODOS) expect(enSuCelular).toContain(miniDe(id).nombre);
    expect(enSuCelular).toContain('¡Empezar!');
    expect(vista(telefonos[3]!).juegos).toBeUndefined();
    expect(texto(<Sala />)).toContain(`${TODOS.length} rondas`);
    // Saca los que sobran para que queden ocho, y uno lo pone dos veces.
    const sacados = TODOS.slice(7);
    for (const id of sacados) primero.c.enviar({ t: 'accion', id: `sacar:${id}` });
    primero.c.enviar({ t: 'accion', id: 'mas:sumo' });
    // El que no maneja el menú no cambia nada.
    telefonos[3]!.c.enviar({ t: 'accion', id: 'mas:bug' });
    await hasta(() => vista(primero).detalle.startsWith('8 rondas'));
    expect(e().veces).toMatchObject({ sumo: 2, bug: 1, [sacados[0]!]: 0 });
    tocar(primero, 'empezar');
    const jugados: string[] = [];
    for (let ronda = 0; ronda < 8; ronda++) {
      await hasta(() => e().fase === 'previa' && e().ronda === ronda);
      const mini = miniDe(e().mini!);
      jugados.push(mini.id);
      expect(e().participantes).toHaveLength(8);
      expect(texto(<Previa />)).toContain(mini.nombre);
      await hasta(() => telefonos.every((t) => vista(t).acciones.some((a) => a.id === 'listo')));
      for (const t of telefonos) tocar(t, 'listo');
      await hasta(() => e().fase === 'juego');
      await hasta(() => e().partida!.fase === 'juego');
      await hasta(() => telefonos.some((t) => vista(t).mando || vista(t).extra));
      expect(texto(<Tablero />)).toContain('Hugo');
      if (ronda === 7) break;
      await hasta(() => e().fase === 'puntos');
      expect(e().sumaron.reduce((a, b) => a + b, 0)).toBeGreaterThan(0);
      expect(texto(<Puntos />)).toContain(mini.nombre);
      if (e().eleccion) {
        // Con tres por jugar, el que va último elige cuál es la del final desde su celular.
        expect(ronda).toBe(4);
        const { quien, opciones } = e().eleccion!;
        const ultimo = telefonos.find((t) => t.id === quien)!;
        expect(texto(<Puntos />)).toContain('vale doble');
        await hasta(() => vista(ultimo).acciones.some((a) => a.id === `elige:${opciones[0]}`));
        tocar(ultimo, `elige:${opciones[0]}`);
        await hasta(() => e().ronda === 5);
        expect(e().lista.at(-1)).toBe(opciones[0]);
        continue;
      }
      await hasta(() => vista(primero).acciones.some((a) => a.id === 'seguir'));
      tocar(primero, 'seguir');
    }
    // Los que dejó, las veces que pidió, haya elegido o no el que iba último.
    expect([...jugados].sort()).toEqual(['sumo', ...TODOS.slice(0, 7)].sort());
    // El podio, una sola vez y al final: todos arriba, con la palanca y sus botones en el celular.
    await hasta(() => e().fase === 'festejo');
    expect(e().patio.gente.map((c) => c.id)).toEqual(e().participantes.map((p) => p.id));
    expect(texto(<Festejo />)).toContain('La foto');
    await hasta(() => telefonos.every((t) => vista(t).mando?.b === 'Agarrar'));
    expect(vista(primero).emotes.length).toBeGreaterThan(4);
    // Al cambiar de pantalla el celular suelta la palanca.
    for (const t of telefonos) t.c.mover({ x: 0, y: 0, a: false, b: false });
    await hasta(() => e().patio.gente.every((c) => c.quieto > 5));
    primero.c.enviar({ t: 'accion', id: 'emote:1' });
    const yo = () => e().patio.gente.find((c) => c.id === primero.id)!;
    await hasta(() => yo().emote?.cual === 1);
    // Con otro adelante, B lo agarra y pasa a decir Lanzar; al otro le avisa.
    const otro = e().patio.gente.find((c) => c.id !== primero.id)!;
    Object.assign(yo(), { x: 0, z: 2.3, y: 0, rumbo: Math.PI / 2 });
    Object.assign(otro, { x: 0.8, z: 2.3, y: 0 });
    primero.c.mover({ x: 0, y: 0, a: false, b: true });
    await hasta(() => vista(primero).mando?.b === 'Lanzar');
    primero.c.mover({ x: 0, y: 0, a: false, b: false });
    await hasta(() => vista(telefonos.find((t) => t.id === otro.id)!).titulo === '¡Te agarraron!');
    await hasta(() => e().fase === 'podio');
    expect(texto(<Podio />)).toMatch(/Ganó|Empataron/);
    expect(telefonos.some((t) => t.vibro > 0)).toBe(true);
    await hasta(() => vista(primero).acciones.some((a) => a.texto === 'Volver a la sala'));
    tocar(primero, 'seguir');
    await hasta(() => e().fase === 'sala');
    expect(e().jugadores).toHaveLength(8);
  }, 120_000);

  it('uno solo juega contra la CPU; el que llega tarde entra en el próximo, y si se van todos se pausa', async () => {
    const ana = telefono('Ana');
    await hasta(() => !!ana.vista);
    e().elegir({ cpu: 4 });
    solo({ sumo: 3 });
    e().empezar();
    expect(e().participantes.map((p) => p.cpu)).toEqual([false, true, true, true]);
    e().seguir();
    const beto = telefono('Beto');
    await hasta(() => vista(beto)?.titulo === 'Entrás en el próximo');
    expect(e().participantes).toHaveLength(4);
    await hasta(() => e().fase === 'puntos');
    e().seguir();
    expect(e().participantes.filter((p) => !p.cpu)).toHaveLength(2);
    e().seguir();
    ana.c.cerrar();
    beto.c.cerrar();
    await hasta(() => e().pausado);
    expect(texto(<Pausa />)).toContain('No quedó ningún celular');
    // Vuelve el que tocó salir: sigue siendo la misma.
    const otraVez = telefono('Ana', ana.id);
    await hasta(() => otraVez.vista?.titulo === 'Pausa');
    tocar(otraVez, 'seguir');
    await hasta(() => !e().pausado);
    expect(e().jugadores.filter((j) => j.id === ana.id)).toHaveLength(1);
  }, 60_000);

  it('sin ningún celular se empieza igual: con el teclado y contra la CPU, hasta el podio', async () => {
    expect(texto(<Sala />)).toContain('Con el teclado, contra la CPU');
    e().elegir({ cpu: 0 });
    solo({ dibujo: 1, sumo: 1, piso: 1, futbol: 1 });
    e().empezar();
    expect(e()).toMatchObject({ fase: 'previa', pausado: false });
    expect(e().participantes.map((p) => p.id)).toEqual([mod.COMPU, 'cpu-1', 'cpu-2', 'cpu-3']);
    expect(texto(<Previa />)).toMatch(/Teclado/);
    for (let ronda = 0; ronda < 3; ronda++) {
      expect(e().mini).not.toBe('dibujo');
      // Nadie lo espera: "Empezar ya".
      e().seguir();
      expect(e().fase).toBe('juego');
      expect(texto(<Tablero />)).toMatch(/Espacio|WASD/);
      if (ronda === 2) break;
      await hasta(() => e().fase === 'puntos');
      if (e().eleccion) e().elegirUltima(e().eleccion!.opciones[0]!);
      await hasta(() => e().fase === 'previa');
    }
    await hasta(() => e().fase === 'festejo');
    expect(e().pausado).toBe(false);
    expect(texto(<Festejo />)).toMatch(/Agarrar.*Empujar/);
    // Apurar el podio saca la foto ya, sin saltearla.
    e().seguir();
    expect(e().fase).toBe('festejo');
    await hasta(() => e().fase === 'podio');
    expect(texto(<Podio />)).toContain('Teclado');
    e().seguir();
    // En la sala, solo los celulares.
    expect(e()).toMatchObject({ fase: 'sala', jugadores: [] });
  }, 60_000);

  it('el teclado mueve al de esta compu, solo y junto con un celular', async () => {
    e().elegir({ cpu: 0 });
    solo({ jefe: 3 });
    e().empezar();
    e().seguir();
    await hasta(() => e().partida!.fase === 'juego');
    const x = () => (e().partida as unknown as { gente: { x: number }[] }).gente[0]!.x;
    const antes = x();
    teclado.apretar('KeyD');
    for (let k = 0; k < 40; k++) e().pasar(1, 1 / 60);
    teclado.soltar('KeyD');
    expect(x()).toBeGreaterThan(antes + 0.3);
    e().volverALaSala();

    const ana = telefono('Ana');
    await hasta(() => !!ana.vista);
    e().elegir({ conTeclado: false });
    solo({ sumo: 3 });
    e().empezar();
    expect(e().participantes.map((p) => p.id)).toEqual([ana.id, 'cpu-1', 'cpu-2', 'cpu-3']);
    e().volverALaSala();
    e().elegir({ conTeclado: true });
    e().empezar();
    expect(e().participantes.map((p) => p.id)).toEqual([ana.id, mod.COMPU]);
    // El menú lo sigue manejando el celular.
    expect(mod.jefeDe(e().jugadores)).toBe(ana.id);
    e().volverALaSala();
    e().elegir({ conTeclado: false });
  }, 30_000);

  it('dibujar sin un celular para cada uno no se puede, y dice por qué', async () => {
    solo({ dibujo: 1 });
    e().elegirJuegos(true);
    e().empezar();
    expect(e().fase).toBe('sala');
    expect(texto(<Sala />)).toContain('hacen falta 2 celulares');
    const ana = telefono('Ana');
    await hasta(() => !!ana.vista);
    e().elegir({ cpu: 8 });
    e().empezar();
    expect(e().fase).toBe('sala');
    expect(mod.impedimento(e())).toContain('Dibujá');
    expect(texto(<Sala />)).toContain('Falta 1 celular');
    // Con otros, se juega sin el dibujo; y sin ninguno, no se empieza.
    e().poner('sumo', 2);
    expect(mod.impedimento(e())).toBeNull();
    e().ponerTodos('ninguno');
    expect(mod.impedimento(e())).toContain('por lo menos un juego');
    e().elegirJuegos(false);
  }, 30_000);

  it('la cinemática termina sola y arranca; la última ronda vale doble y su foto queda en el podio', async () => {
    e().elegir({ cpu: 4 });
    solo({ sumo: 3 });
    e().empezar();
    const espera = largoDe(e().guion) + ESPERAS.previa;
    expect(espera).toBeGreaterThan(12);
    const cuadros = (s: number) => {
      for (let k = 0; k < s * 60; k++) e().pasar(1, 1 / 60);
    };
    cuadros(espera - 1);
    expect(e().fase).toBe('previa');
    cuadros(1.5);
    expect(e().fase).toBe('juego');
    const suma: number[] = [];
    for (let ronda = 0; ronda < 3; ronda++) {
      await hasta(() => e().fase === (ronda === 2 ? 'festejo' : 'puntos'));
      suma.push(Math.max(...e().sumaron));
      if (ronda === 2) break;
      // El mismo juego siempre: no hay nada para elegir, y ya se explicó.
      expect(e()).toMatchObject({ eleccion: null, foto: null });
      e().seguir();
      expect(largoDe(e().guion)).toBeLessThan(8);
      expect(texto(<Previa />).includes('vale doble')).toBe(ronda === 1);
      e().seguir();
    }
    expect(suma).toEqual([4, 4, 8]);
    // El podio es el de toda la reunión, no el de la última ronda.
    const { participantes, totales, puestos } = e();
    const mejor = Math.max(...Object.values(totales));
    expect(puestos.map((p) => p === 1)).toEqual(participantes.map((p) => totales[p.id] === mejor));
    // El reloj de a un cuadro: si nadie saca la foto, sigue solo.
    while (e().falta >= 0) e().pasar(1, 1 / 60);
    e().guardarFoto('data:foto');
    // Con una sola foto alcanza.
    e().guardarFoto('data:otra');
    expect(e()).toMatchObject({ fase: 'podio', foto: 'data:foto' });
    const html = renderToStaticMarkup(<Podio />);
    expect(html).toContain('data:foto');
    expect(html).toContain('Guardar la foto');
  }, 60_000);

  it('con un solo juego y una sola ronda también se llega al podio', async () => {
    solo({ sumo: 1 });
    e().empezar();
    e().seguir();
    await hasta(() => e().fase === 'festejo');
    // Hay una sola: no vale doble.
    expect(Math.max(...e().sumaron)).toBe(e().participantes.length);
  }, 30_000);

  it('en la sala se camina y se empuja con el celular mientras se espera', async () => {
    const ana = telefono('Ana');
    const beto = telefono('Beto');
    await hasta(() => !!ana.vista?.paseo && !!beto.vista?.paseo && e().patio.gente.length === 2);
    const yo = () => e().patio.gente.find((c) => c.id === ana.id)!;
    const antes = yo().x;
    ana.c.mover({ x: 1, y: 0, a: false, b: false });
    await hasta(() => yo().x > antes + 1);
    ana.c.mover({ x: 0, y: 0, a: false, b: false });
    expect(e().fase).toBe('sala');
  }, 30_000);
});
