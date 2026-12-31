/**
 * La pantalla y ocho celulares contra el servidor de salas de verdad. Lo de mentira es el WebRTC, que
 * entrega tarde y pierde paquetes (`src/online/testing/red.ts`).
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { apagarRed, pasarHasta, prenderRed } from '../../online/testing/red';
import { entrarComoMando } from './celular';
import type { Celular, EstadoDeCelular } from './celular';
import { abrirMesa } from './mesa';
import type { Mesa } from './mesa';
import { MAX_JUGADORES } from './mensajes';
import type { DePantalla } from './mensajes';

const servidor = () => import.meta.env.VITE_SERVIDOR_ONLINE as string;
const hasta = (que: () => boolean) =>
  pasarHasta(
    que,
    () => {},
    () => false,
    3_000_000,
  );
/** Deja pasar un rato de verdad. */
const pasar = (ms: number) => {
  const fin = performance.now() + ms;
  return hasta(() => performance.now() > fin);
};

interface Visto {
  estado: EstadoDeCelular;
  motivo: string;
  recibidos: DePantalla[];
}
let mesa: Mesa;
let gente: Map<string, { nombre: string; conectado: boolean; mensajes: string[] }>;
let celulares: { id: string; c: Celular; visto: Visto }[] = [];

async function pantalla() {
  gente = new Map();
  mesa = await abrirMesa(servidor(), 'v1', {
    alEntrar: (id, { nombre }) => {
      if (!gente.has(id) && gente.size >= MAX_JUGADORES) return false;
      if (!gente.has(id)) gente.set(id, { nombre, conectado: false, mensajes: [] });
      // Se la llama antes de que la mesa sepa quién es: lo que se le diga va después.
      setTimeout(() => mesa.enviar(id, { t: 'bienvenida', personajes: [] }));
      return true;
    },
    alMensaje: (id, m) =>
      gente
        .get(id)!
        .mensajes.push(
          m.t === 'accion' ? m.id : m.t === 'hallazgo' ? (m.foto ? 'con foto' : 'sin foto') : m.t,
        ),
    alCambiar: (id, conectado) => {
      gente.get(id)!.conectado = conectado;
    },
  });
}

function celular(id: string, codigo = mesa.codigo, version = 'v1', directo?: number) {
  const visto: Visto = { estado: 'entrando', motivo: '', recibidos: [] };
  const c: Celular = entrarComoMando(
    servidor(),
    version,
    codigo,
    () => ({ id, nombre: id, personaje: 'juan' }),
    {
      alCambiar: (estado, motivo = '') => Object.assign(visto, { estado, motivo }),
      alMensaje: (m) => visto.recibidos.push(m),
    },
    directo,
  );
  const todo = { id, c, visto };
  celulares.push(todo);
  return todo;
}
const conectados = () => [...gente.values()].filter((g) => g.conectado).length;

beforeEach(async () => {
  celulares = [];
  await prenderRed();
  vi.stubGlobal('window', { addEventListener: () => {}, removeEventListener: () => {} });
  vi.stubGlobal('document', { hidden: false });
});
afterEach(async () => {
  for (const { c } of celulares) c.cerrar();
  mesa.cerrar();
  await pasar(400);
  await apagarRed();
});

describe('la sala de los celulares', () => {
  it('entran ocho, aunque el servidor tenga siete lugares libres, y cada uno maneja lo suyo', async () => {
    await pantalla();
    for (let i = 0; i < 8; i++) celular(`p${i}`);
    await hasta(() => conectados() === 8);
    celulares.forEach(({ c }, i) => c.mover({ x: i / 10, y: -1, a: true }));
    await hasta(() => celulares.every(({ id }, i) => Math.abs(mesa.leer(id).x - i / 10) < 0.01));
    for (const { id } of celulares) expect(mesa.leer(id)).toMatchObject({ y: -1, a: true });
    // Directo, la foto llega.
    celulares[0]!.c.enviar({ t: 'hallazgo', ronda: 0, foto: 'data:image/jpeg;base64,AAAA' });
    await hasta(() => gente.get('p0')!.mensajes.includes('con foto'));

    // El noveno no entra, y se le dice por qué.
    const noveno = celular('p8');
    await hasta(() => noveno.visto.estado === 'afuera');
    expect(noveno.visto.motivo).toContain('Ya son ocho');
    expect(conectados()).toBe(8);
  }, 30_000);

  it('al que se le apaga la pantalla se le sueltan los botones, y vuelve siendo el mismo', async () => {
    await pantalla();
    const { c, id } = celular('p0');
    celular('p1');
    await hasta(() => conectados() === 2);
    c.mover({ x: 1 });
    await hasta(() => mesa.leer(id).x === 1);
    // Congelado: no manda nada.
    vi.stubGlobal('document', { hidden: true });
    await hasta(() => conectados() === 0);
    expect(mesa.leer(id).x).toBe(0);
    vi.stubGlobal('document', { hidden: false });
    c.despertar();
    await hasta(() => conectados() === 2);
    c.mover({ x: -1 });
    await hasta(() => mesa.leer(id).x === -1);
    expect(gente.size).toBe(2);
  }, 30_000);

  it('recargar la página en el celular lo deja donde estaba, y la pestaña vieja se entera', async () => {
    await pantalla();
    const vieja = celular('p0');
    await hasta(() => conectados() === 1);
    const nueva = celular('p0');
    await hasta(() => vieja.visto.estado === 'afuera' && nueva.visto.estado === 'adentro');
    expect(vieja.visto.motivo).toContain('otra pestaña');
    nueva.c.mover({ y: 1 });
    await hasta(() => mesa.leer('p0').y === 1);
    expect(gente.size).toBe(1);
  }, 30_000);

  it('si no se puede hablar directo, juega por el servidor', async () => {
    const Pc = globalThis.RTCPeerConnection;
    class SinCamino extends Pc {
      override createOffer = () => new Promise<never>(() => {});
    }
    vi.stubGlobal('RTCPeerConnection', SinCamino);
    await pantalla();
    const { c, id, visto } = celular('p0', mesa.codigo, 'v1', 300);
    await hasta(() => conectados() === 1 && visto.estado === 'adentro');
    c.mover({ x: 0.5, a: true });
    await hasta(() => mesa.leer(id).x > 0.4);
    c.mover({ a: false });
    c.mover({ a: true });
    let toques = 0;
    await hasta(() => (toques += mesa.leer(id).tocoA ? 1 : 0) > 0);
    c.enviar({ t: 'accion', id: 'empezar' });
    await hasta(() => gente.get(id)!.mensajes.includes('empezar'));
    // Una foto no pasa nunca por el servidor: llega que lo encontró, y nada más.
    c.enviar({ t: 'hallazgo', ronda: 0, foto: 'data:image/jpeg;base64,AAAA' });
    await hasta(() => gente.get(id)!.mensajes.includes('sin foto'));
    // Y no se lo da por caído mientras no toca nada.
    c.soltarTodo();
    await pasar(3000);
    expect(conectados()).toBe(1);
  }, 30_000);

  it('otra versión, otro juego y una sala que no existe se explican', async () => {
    await pantalla();
    const otra = celular('p0', mesa.codigo, 'v2');
    await hasta(() => otra.visto.estado === 'afuera');
    expect(otra.visto.motivo).toContain('otra versión');

    const { crearGrupo } = await import('../../online/sala');
    const carrera = await crearGrupo(servidor(), 6, 'carreras');
    const perdido = celular('p1', carrera.codigo);
    await hasta(() => perdido.visto.estado === 'afuera');
    expect(perdido.visto.motivo).toContain('otro juego');

    const nada = celular('p2', 'ZZZZZ');
    await hasta(() => nada.visto.estado === 'afuera');
    expect(nada.visto.motivo).toContain('no existe');
  }, 30_000);

  it('una compu que quiere mirar no entra si no son los mini juegos', async () => {
    await pantalla();
    const visto: string[] = [];
    const c = entrarComoMando(
      servidor(),
      'v1',
      mesa.codigo,
      () => ({ id: 'pc', nombre: '', personaje: '', pantalla: 'juega' }),
      { alCambiar: (estado, motivo = '') => visto.push(estado, motivo), alMensaje: () => {} },
    );
    await hasta(() => visto.includes('afuera'));
    expect(visto.join()).toContain('no están jugando a los mini juegos');
    expect(gente.size).toBe(0);
    c.cerrar();
  }, 30_000);

  it('con un código nuevo siguen los que estaban, y entran otros', async () => {
    await pantalla();
    celular('p0');
    await hasta(() => conectados() === 1);
    const viejo = mesa.codigo;
    await mesa.renovar();
    expect(mesa.codigo).not.toBe(viejo);
    celular('p1');
    await hasta(() => conectados() === 2);
    celulares[0]!.c.mover({ x: 1 });
    await hasta(() => mesa.leer('p0').x === 1);
  }, 30_000);

  it('cuando se cierra la pantalla, el celular lo dice', async () => {
    await pantalla();
    const { visto } = celular('p0');
    await hasta(() => conectados() === 1);
    mesa.cerrar();
    await hasta(() => visto.estado === 'afuera');
    expect(visto.motivo).toContain('Se cerró la sala');
  }, 30_000);
});
