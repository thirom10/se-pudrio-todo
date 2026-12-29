import { beforeEach, describe, expect, it, vi } from 'vitest';
import { useGameStore } from '../ui/store';
import { OPCIONES_DE_SIEMPRE as SIEMPRE } from '../ui/opciones';
import { useSeleccion } from '../ui/useSeleccion';
import { VERSION } from './config';
import type { OidoDeConexion } from './conexion';
import { leerMensaje } from './mensajes';
import type { Mensaje } from './mensajes';
import type { OidoDeSala } from './sala';
import { codigoDe, ErrorDeSala, salaDeUrl } from './sala';
import { anotarHuellas, escucharPelea, useOnline } from './useOnline';
import { reproducir } from './registro';

/** La sala y la conexión, de mentira: lo que se manda queda anotado y lo que llega lo escribe la prueba. */
const falso = vi.hoisted(() => ({
  mandados: [] as unknown[],
  oido: null as OidoDeConexion | null,
  sala: null as OidoDeSala | null,
  error: null as Error | null,
}));
vi.mock('./conexion', () => ({
  crearConexion: (_: unknown, oido: OidoDeConexion) => {
    falso.oido = oido;
    return {
      enviar: (texto: string) => falso.mandados.push(JSON.parse(texto)),
      enviarRapido: () => undefined,
      atender: () => undefined,
      llamar: () => undefined,
      cerrar: () => undefined,
    };
  },
}));
vi.mock('./sala', async (original) => {
  const abrir = (yo: 1 | 2) => async (_: string, a: unknown, b?: unknown) => {
    if (falso.error) throw falso.error;
    falso.sala = (yo === 1 ? a : b) as OidoDeSala;
    return { codigo: 'BCDFG', yo, iceServers: [], mandar: () => {}, salir: () => {} };
  };
  return { ...(await original<object>()), crearSala: abrir(1), entrarASala: abrir(2) };
});

const llega = (m: Mensaje) => falso.oido!.alMensaje(JSON.stringify(m));
const flujo = () => useGameStore.getState().flujo;
const { despachar } = useGameStore.getState();
const sacar = () => falso.mandados.splice(0);

async function conectar(yo: 1 | 2) {
  if (yo === 1) {
    await useOnline.getState().crear();
    expect(useOnline.getState()).toMatchObject({ estado: 'esperando', codigo: 'BCDFG' });
    falso.sala!.alEntrar();
  } else await useOnline.getState().entrar('bcdfg');
  expect(useOnline.getState().estado).toBe('conectando');
  falso.oido!.alCambiar('conectada');
  expect(sacar()).toEqual([{ t: 'hola', version: VERSION }]);
  llega({ t: 'hola', version: VERSION });
  expect(flujo()).toMatchObject({ pantalla: 'seleccion', modo: 'online', yo });
  // Al entrar al selector cada uno cuenta dónde arranca.
  expect(sacar()).toMatchObject([{ t: 'lado', elegido: null }]);
}

/** Hasta la pelea, del lado que sea. */
async function pelear(yo: 1 | 2) {
  await conectar(yo);
  if (yo === 1) {
    despachar({ tipo: 'verMapas', p1: 'juan', p2: 'mateo' });
    despachar({ tipo: 'elegir', p1: 'juan', p2: 'mateo' });
  } else {
    llega({
      t: 'mapas',
      p1: 'juan',
      p2: 'mateo',
      escenario: 'oficina',
      estilo: 'clasica',
      opciones: SIEMPRE,
    });
    llega({ t: 'pelea', n: 1, escenario: 'escuela', estilo: 'clasica', opciones: SIEMPRE });
  }
  despachar({ tipo: 'introTerminada' });
  sacar();
}

beforeEach(() => {
  useOnline.getState().salir();
  useOnline.setState({ aviso: null });
  useGameStore.getState().reiniciar();
  falso.error = null;
  sacar();
});

describe('sala online', () => {
  it('J1 decide el mapa y la pelea, y se lo cuenta a J2', async () => {
    await conectar(1);
    despachar({ tipo: 'verMapas', p1: 'juan', p2: 'mateo' });
    despachar({ tipo: 'escenario', id: 'escuela' });
    despachar({ tipo: 'escenario', id: 'escuela' });
    despachar({ tipo: 'elegir', p1: 'juan', p2: 'mateo' });
    expect(sacar()).toEqual([
      {
        t: 'mapas',
        p1: 'juan',
        p2: 'mateo',
        escenario: 'oficina',
        estilo: 'clasica',
        opciones: SIEMPRE,
      },
      { t: 'mapa', escenario: 'escuela', estilo: 'clasica', opciones: SIEMPRE },
      { t: 'pelea', n: 1, escenario: 'escuela', estilo: 'clasica', opciones: SIEMPRE },
    ]);
    expect(flujo().pantalla).toBe('intro');
  });

  it('J2 no pasa de pantalla por su cuenta: sigue lo que manda J1', async () => {
    await conectar(2);
    despachar({ tipo: 'verMapas', p1: 'juan', p2: 'mateo' });
    expect(flujo().pantalla).toBe('seleccion');
    llega({
      t: 'mapas',
      p1: 'juan',
      p2: 'mateo',
      escenario: 'escuela',
      estilo: 'clasica',
      opciones: SIEMPRE,
    });
    expect(flujo()).toMatchObject({ pantalla: 'mapa', p2: 'mateo', escenario: 'escuela' });
    despachar({ tipo: 'escenario', id: 'oficina' });
    despachar({ tipo: 'elegir', p1: 'juan', p2: 'mateo' });
    expect(flujo()).toMatchObject({ pantalla: 'mapa', escenario: 'escuela' });
    llega({ t: 'personajes' });
    expect(flujo()).toMatchObject({ pantalla: 'seleccion', yo: 2 });
  });

  it('la modalidad la elige J1 y J2 la ve antes de pelear', async () => {
    await conectar(1);
    despachar({ tipo: 'verMapas', p1: 'juan', p2: 'mateo' });
    despachar({ tipo: 'estilo', valor: '3d' });
    despachar({ tipo: 'elegir', p1: 'juan', p2: 'mateo' });
    expect(sacar()).toMatchObject([
      { t: 'mapas', estilo: 'clasica' },
      { t: 'mapa', escenario: 'oficina', estilo: '3d' },
      { t: 'pelea', n: 1, escenario: 'oficina', estilo: '3d' },
    ]);
    useOnline.getState().salir();
    useGameStore.getState().reiniciar();
    sacar();
    await conectar(2);
    llega({
      t: 'mapas',
      p1: 'juan',
      p2: 'mateo',
      escenario: 'oficina',
      estilo: 'clasica',
      opciones: SIEMPRE,
    });
    llega({ t: 'mapa', escenario: 'oficina', estilo: '3d', opciones: SIEMPRE });
    expect(flujo()).toMatchObject({ pantalla: 'mapa', estilo: '3d' });
    // J2 no la puede cambiar, y un mensaje raro no cuenta.
    despachar({ tipo: 'estilo', valor: 'clasica' });
    llega({
      t: 'mapa',
      escenario: 'escuela',
      estilo: '4d',
      opciones: SIEMPRE,
    } as unknown as Mensaje);
    expect(flujo()).toMatchObject({ escenario: 'oficina', estilo: '3d' });
    llega({ t: 'pelea', n: 1, escenario: 'oficina', estilo: '3d', opciones: SIEMPRE });
    expect(flujo()).toMatchObject({ pantalla: 'intro', estilo: '3d' });
  });

  it('los rounds y el tiempo los elige J1, y J2 pelea con esos', async () => {
    const mias = { rounds: 'cinco', tiempo: 'libre' } as const;
    await conectar(1);
    // Antes del mapa no hace falta avisar: van con `mapas`.
    despachar({ tipo: 'opciones', valor: { ...SIEMPRE, rounds: 'cinco' } });
    despachar({ tipo: 'verMapas', p1: 'juan', p2: 'mateo' });
    despachar({ tipo: 'opciones', valor: mias });
    despachar({ tipo: 'elegir', p1: 'juan', p2: 'mateo' });
    expect(sacar()).toMatchObject([
      { t: 'mapas', opciones: { rounds: 'cinco', tiempo: 'normal' } },
      { t: 'mapa', escenario: 'oficina', opciones: mias },
      { t: 'pelea', n: 1, opciones: mias },
    ]);
    useOnline.getState().salir();
    useGameStore.getState().reiniciar();
    sacar();
    await conectar(2);
    llega({
      t: 'mapas',
      p1: 'juan',
      p2: 'mateo',
      escenario: 'oficina',
      estilo: 'clasica',
      opciones: SIEMPRE,
    });
    llega({ t: 'mapa', escenario: 'oficina', estilo: 'clasica', opciones: mias });
    expect(flujo().opciones).toEqual(mias);
    // J2 no las puede cambiar, y algo que no existe no cuenta.
    despachar({ tipo: 'opciones', valor: SIEMPRE });
    llega({
      t: 'mapa',
      escenario: 'escuela',
      estilo: 'clasica',
      opciones: { rounds: 'mil', tiempo: 'libre' },
    } as unknown as Mensaje);
    expect(flujo()).toMatchObject({ escenario: 'oficina', opciones: mias });
    // Y aunque se pierda de vista el último cambio, vale lo que dice la orden de pelear.
    llega({
      t: 'pelea',
      n: 1,
      escenario: 'oficina',
      estilo: 'clasica',
      opciones: { rounds: 'uno', tiempo: 'libre' },
    });
    expect(flujo()).toMatchObject({
      pantalla: 'intro',
      opciones: { rounds: 'uno', tiempo: 'libre' },
    });
  });

  it('cada uno mueve lo suyo en el selector y ve lo del otro', async () => {
    await conectar(2);
    const sel = useSeleccion.getState();
    sel.mover(1, 'izquierda');
    expect(sacar()).toEqual([{ t: 'lado', lugar: [1, 1], elegido: null, girando: false }]);
    llega({ t: 'lado', lugar: [0, 1], elegido: 'mateo', girando: false });
    expect(useSeleccion.getState().s).toMatchObject({
      cursor: [
        [0, 1],
        [1, 1],
      ],
      elegido: ['mateo', null],
    });
    // Lo del otro no se le devuelve ni se puede deshacer desde acá.
    expect(sacar()).toEqual([]);
    expect(useSeleccion.getState().deshacer(1)).toBe(false);
  });

  it('si uno saltea la entrada, se saltea para los dos', async () => {
    await conectar(2);
    llega({
      t: 'mapas',
      p1: 'juan',
      p2: 'mateo',
      escenario: 'oficina',
      estilo: 'clasica',
      opciones: SIEMPRE,
    });
    llega({ t: 'pelea', n: 1, escenario: 'oficina', estilo: 'clasica', opciones: SIEMPRE });
    expect(flujo().pantalla).toBe('intro');
    llega({ t: 'listo', n: 1 });
    expect(flujo().pantalla).toBe('pelea');
    expect(useOnline.getState()).toMatchObject({ pelea: 1, rivalListo: 1 });
  });

  it.each([
    ['revancha', 'revancha', 'pelea', 2],
    ['revancha', 'personajes', 'seleccion', 1],
    ['personajes', 'revancha', 'seleccion', 1],
  ] as const)('votan %s y %s: van a %s', async (mio, suyo, pantalla, pelea) => {
    await pelear(1);
    despachar({ tipo: 'finPartida', ganador: 1 });
    despachar({ tipo: 'victoriaTerminada' });
    despachar({ tipo: mio === 'revancha' ? 'revancha' : 'elegirPersonaje' });
    // El segundo clic no cambia lo votado.
    despachar({ tipo: 'elegirPersonaje' });
    expect(sacar()).toEqual([{ t: 'voto', voto: mio }]);
    expect(flujo().pantalla).toBe('victoria');
    llega({ t: 'voto', voto: suyo });
    expect(flujo()).toMatchObject({ pantalla, modo: 'online' });
    expect(useOnline.getState()).toMatchObject({ pelea, miVoto: null, suVoto: null });
  });

  it('cuando el rival se va, vuelve al menú y dice por qué', async () => {
    await pelear(2);
    llega({ t: 'chau' });
    expect(flujo()).toMatchObject({ pantalla: 'menu', modo: 'versus', yo: 1 });
    expect(useOnline.getState()).toMatchObject({ estado: 'libre', aviso: 'Tu rival se fue.' });
  });

  it('un corte avisa y, si vuelve, sigue la misma pelea', async () => {
    await pelear(1);
    falso.oido!.alCambiar('cortada');
    expect(useOnline.getState().estado).toBe('cortado');
    falso.oido!.alCambiar('conectada');
    expect(useOnline.getState().estado).toBe('conectado');
    expect(flujo().pantalla).toBe('pelea');
    expect(sacar()).toEqual([]);
    falso.oido!.alCambiar('perdida');
    expect(useOnline.getState().aviso).toMatch(/cortó la conexión/);
    expect(flujo().pantalla).toBe('menu');
  });

  it('con otra versión del juego no arranca', async () => {
    await useOnline.getState().entrar('BCDFG');
    falso.oido!.alCambiar('conectada');
    llega({ t: 'hola', version: 'vieja' });
    expect(useOnline.getState()).toMatchObject({ estado: 'libre' });
    expect(useOnline.getState().aviso).toMatch(/recarguen/);
    expect(flujo().pantalla).toBe('menu');
  });

  it('si la sala no existe, lo dice y se puede probar de nuevo', async () => {
    falso.error = new ErrorDeSala('Esa sala no existe.');
    await useOnline.getState().entrar('BCDFG');
    expect(useOnline.getState()).toMatchObject({ estado: 'libre', aviso: 'Esa sala no existe.' });
  });

  it('si las huellas no coinciden, corta la pelea con un registro que se puede repetir', async () => {
    await pelear(1);
    const botones = [Array.from({ length: 200 }, () => 2), Array.from({ length: 200 }, () => 1)];
    const soltar = escucharPelea({
      alPaquete: () => {},
      alFin: () => {},
      botones: () => botones as [number[], number[]],
    });
    anotarHuellas([{ tick: 60, valor: 7 }]);
    llega({ t: 'huella', n: 1, tick: 60, valor: 7 });
    expect(useOnline.getState().desfase).toBeNull();
    llega({ t: 'huella', n: 1, tick: 120, valor: 8 });
    anotarHuellas([{ tick: 120, valor: 9 }]);
    const r = useOnline.getState().desfase!;
    expect(r).toMatchObject({ p1: 'juan', p2: 'mateo', desfase: { tick: 120, mia: 9, suya: 8 } });
    expect(r).toMatchObject({ estilo: 'clasica', opciones: SIEMPRE });
    const una = reproducir(r, [120, 180]);
    expect(una.huellas).toHaveLength(2);
    expect(reproducir(r, [120, 180]).huellas).toEqual(una.huellas);
    soltar();
  });

  it('la prueba de lag juega contra la CPU y se apaga al volver al menú', () => {
    useOnline.getState().probarLag(90);
    expect(flujo()).toMatchObject({ pantalla: 'seleccion', modo: 'versus' });
    expect(useOnline.getState().lag).toBe(90);
    despachar({ tipo: 'volver' });
    expect(useOnline.getState().lag).toBeNull();
  });
});

describe('lo que llega del otro', () => {
  it.each([
    'hola',
    '[]',
    'null',
    '{"t":"otra"}',
    '{"t":"mapas","p1":"juan","p2":"nadie","escenario":"oficina"}',
    '{"t":"mapa","escenario":"../../x"}',
    '{"t":"pelea","n":-1,"escenario":"oficina"}',
    '{"t":"lado","lugar":[1],"elegido":null,"girando":false}',
    '{"t":"fin","n":1,"desde":0,"bits":[99999]}',
    '{"t":"voto","voto":"empate"}',
  ])('descarta %s', (texto) => expect(leerMensaje(texto)).toBeNull());
});

describe('código de la sala', () => {
  it('sirve como lo escriban', () => {
    expect(codigoDe(' bcd-fg ')).toBe('BCDFG');
    expect(codigoDe('https://thirom10.github.io/se-pudrio-todo/?sala=bcdfg')).toBe('BCDFG');
    expect(salaDeUrl('?escenario=escuela&sala=BCDFG')).toBe('BCDFG');
    expect(salaDeUrl('?escenario=escuela')).toBe('');
  });
});
