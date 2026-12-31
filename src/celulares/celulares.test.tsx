/**
 * Los celulares como joysticks en los demás juegos, contra el servidor de salas de verdad. Lo de mentira es el
 * WebRTC (`src/online/testing/red.ts`) y los dedos.
 */
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { bitsDeMando } from '../bardo/controles';
import { deBits } from '../online/entradas';
import { volanteDeMando } from '../carreras/controles';
import { useJuego } from '../juegos/estado';
import { entrarComoMando } from '../minis/conexion/celular';
import type { Celular, EstadoDeCelular } from '../minis/conexion/celular';
import type { Vista } from '../minis/conexion/mensajes';
import { useMinis, mandarVistas as mandarLasDeMinis } from '../minis/estado';
import { apagarRed, pasarHasta, prenderRed } from '../online/testing/red';
import { pedidoDeMando } from '../tanques/controles';
import { engancharControles } from '../ui/controlesDePelea';
import { claveDeMando, leerMando, leerMenu, mandosConectados, nombresDe } from '../ui/mandos';
import { fuentes, useLocal } from '../local/estado';
import { MenuDeJuegos } from '../ui/MenuDeJuegos';
import { useGameStore } from '../ui/store';
import { QUIETO } from '../minis/mando';
import { sincronizarMandos, useMandos } from '../ui/useMandos';
import { mandarVistas, recibirDeMinis, useCelulares } from './estado';
import { PADS, momentoDe } from './pads';
import type { Momento } from './pads';

// La dirección del servidor se sabe recién cuando se prende.
vi.mock('../online/config', () => ({
  get SERVIDOR() {
    return import.meta.env.VITE_SERVIDOR_ONLINE as string;
  },
  VERSION: 'local',
}));

interface Telefono {
  c: Celular;
  estado: EstadoDeCelular;
  motivo: string;
  vista: Vista | null;
}
let telefonos: Telefono[] = [];

function telefono(nombre: string, codigo = useCelulares.getState().codigo): Telefono {
  const t: Telefono = { estado: 'entrando', motivo: '', vista: null, c: null! };
  t.c = entrarComoMando(
    import.meta.env.VITE_SERVIDOR_ONLINE as string,
    'local',
    codigo,
    () => ({ id: `tel-${nombre}`, nombre, personaje: '' }),
    {
      alCambiar: (estado, motivo = '') => Object.assign(t, { estado, motivo }),
      alMensaje: (m) => {
        if (m.t === 'vista') t.vista = m.vista;
      },
    },
  );
  telefonos.push(t);
  return t;
}
const hasta = (que: () => boolean) =>
  pasarHasta(
    que,
    () => sincronizarMandos(),
    () => false,
    3_000_000,
  );
const conectados = () => useCelulares.getState().lista.filter((c) => c.conectado).length;
const pad = (t: Telefono) => t.vista?.pad?.id;
const flujo = (que: object) =>
  useGameStore.setState((s) => ({ flujo: { ...s.flujo, ...que }, pausado: false }));

beforeEach(async () => {
  telefonos = [];
  await prenderRed();
  vi.stubGlobal('window', {
    addEventListener: () => {},
    removeEventListener: () => {},
    location: { href: 'https://juego.test/se-pudrio-todo/', hostname: 'juego.test', search: '' },
  });
  vi.stubGlobal('document', { hidden: false });
  recibirDeMinis();
  useJuego.setState({ actual: null, enCurso: null });
  useGameStore.getState().reiniciar();
  useCelulares.getState().abrirPanel();
  await hasta(() => useCelulares.getState().sala === 'abierta');
});
afterEach(async () => {
  for (const t of telefonos) t.c.cerrar();
  await hasta(() => useCelulares.getState().lista.length === 0);
  useCelulares.getState().cerrarPanel();
  useMinis.getState().cerrar();
  await new Promise((listo) => setTimeout(listo, 300));
  await apagarRed();
});

describe('el celular de joystick en los demás juegos', () => {
  it('se ofrece en el primer menú', () => {
    expect(renderToStaticMarkup(<MenuDeJuegos />)).toContain('Conectar un celular');
  });

  it('de a dos en las peleas, cada uno maneja al suyo, y si uno se corta se pausa', async () => {
    const ana = telefono('Ana');
    await hasta(() => conectados() === 1);
    const beto = telefono('Beto');
    await hasta(() => conectados() === 2 && !!beto.vista && !!ana.vista);
    useCelulares.getState().cerrarPanel();
    expect(mandosConectados().map((m) => m.id)).toEqual(['Ana', 'Beto']);
    expect(pad(ana)).toBe('menu');
    // En los menús, las flechas y Elegir.
    ana.c.pad.boton(13, true);
    ana.c.pad.boton(0, true);
    await hasta(() => leerMenu(mandosConectados()[0]!).size === 2);
    expect([...leerMenu(mandosConectados()[0]!)].sort()).toEqual(['down', 'elegir']);
    ana.c.pad.soltar();

    useJuego.getState().abrir('peleas');
    flujo({ pantalla: 'pelea', modo: 'dos' });
    await hasta(() => pad(ana) === 'pelea' && pad(beto) === 'pelea');
    expect([ana.vista!.titulo, beto.vista!.titulo]).toEqual(['Sos J1', 'Sos J2']);
    await hasta(() => leerMenu(mandosConectados()[0]!).size === 0);

    const control = engancharControles('dos');
    control.leer();
    control.leer();
    ana.c.pad.palanca(0, 1, 0);
    beto.c.pad.boton(2, true);
    await hasta(() => leerMando(mandosConectados()[1]!).has('punchLight'));
    await hasta(() => leerMando(mandosConectados()[0]!).has('right'));
    control.leer();
    expect(control.teclado.input()).toMatchObject({ right: true, punchLight: false });
    expect(control.teclado2.input()).toMatchObject({ right: false, punchLight: true });
    control.soltar();

    // A Ana se le apaga la pantalla: se pausa, y Beto sigue siendo J2.
    vi.stubGlobal('document', { hidden: true });
    beto.c.mover({});
    await hasta(() => useGameStore.getState().pausado);
    vi.stubGlobal('document', { hidden: false });
    for (const t of telefonos) t.c.despertar();
    await hasta(() => conectados() === 2);
    expect(mandosConectados().map((m) => m.id)).toEqual(['Ana', 'Beto']);
    await hasta(() => pad(ana) === 'menu');
  });

  it('al salir de los mini juegos, la otra compu que los miraba se entera y no queda de joystick', async () => {
    await useMinis.getState().abrir();
    const { codigo } = useMinis.getState();
    telefono('Ana', codigo);
    const visto: string[] = [];
    const compu = entrarComoMando(
      import.meta.env.VITE_SERVIDOR_ONLINE as string,
      'local',
      codigo,
      () => ({ id: 'pc', nombre: 'Beto', personaje: '', pantalla: 'juega' }),
      { alCambiar: (estado, motivo = '') => visto.push(estado, motivo), alMensaje: () => {} },
    );
    const entradas = () => useMinis.getState().jugadores.filter((j) => j.conectado).length;
    await hasta(() => (compu.pulso(QUIETO, 0), entradas() === 2));
    useMinis.getState().cerrar();
    await hasta(() => visto.includes('afuera') && conectados() === 1);
    expect(useCelulares.getState().lista.map((c) => c.nombre)).toEqual(['Ana']);
    compu.cerrar();
  });

  it('al ir a los mini juegos y volver, los celulares siguen adentro', async () => {
    const ana = telefono('Ana');
    await hasta(() => conectados() === 1);
    useCelulares.getState().cerrarPanel();
    const { codigo } = useCelulares.getState();

    useJuego.getState().abrir('minis');
    await useMinis.getState().abrir();
    await hasta(() => useMinis.getState().jugadores.some((j) => j.conectado));
    expect(useMinis.getState()).toMatchObject({ codigo, fase: 'sala' });
    expect(useMinis.getState().jugadores[0]).toMatchObject({ nombre: 'Ana' });
    // Ahí no son joysticks: tienen su propio menú.
    expect(mandosConectados()).toEqual([]);
    mandarLasDeMinis();
    await hasta(() => ana.vista?.titulo === 'Estás adentro');
    expect(ana.vista!.pad).toBeUndefined();
    ana.c.mover({ x: 1 });

    useMinis.getState().cerrar();
    useJuego.getState().salir();
    await hasta(() => conectados() === 1 && pad(ana) === 'menu');
    expect(ana.estado).toBe('adentro');
    ana.c.pad.boton(0, true);
    await hasta(() => mandosConectados()[0]!.buttons[0]!.pressed);
  });

  it('el que toca Salir deja de ser un joystick, y sin nadie la sala se cierra', async () => {
    const ana = telefono('');
    await hasta(() => conectados() === 1);
    expect(mandosConectados()[0]!.id).toBe('Celular 1');
    useCelulares.getState().cerrarPanel();
    ana.c.cerrar();
    await hasta(() => useCelulares.getState().sala === 'cerrada');
    expect(mandosConectados()).toEqual([]);
  });

  it('si se cierra la hoja sin que entre nadie, el código deja de servir', async () => {
    const { codigo } = useCelulares.getState();
    useCelulares.getState().cerrarPanel();
    expect(useCelulares.getState().sala).toBe('cerrada');
    await new Promise((listo) => setTimeout(listo, 200));
    const tarde = telefono('Ana', codigo);
    await hasta(() => tarde.estado === 'afuera');
    expect(tarde.motivo).toContain('no existe');
  });

  it('el celular muestra el joystick de lo que se está jugando', async () => {
    const ana = telefono('Ana');
    await hasta(() => conectados() === 1);
    useCelulares.getState().cerrarPanel();
    for (const juego of ['bardo', 'carreras', 'tanques'] as const) {
      useJuego.getState().abrir(juego);
      await hasta(() => pad(ana) === 'menu');
      const pausar = vi.fn();
      useJuego.getState().ponerEnCurso({ pausar });
      await hasta(() => pad(ana) === juego);
      // Los carteles y la ayuda nombran los botones como se los ve en el celular.
      sincronizarMandos();
      expect(nombresDe(useMandos.getState().lista[0]).pausa).toBe('Pausa');
      expect(nombresDe(useMandos.getState().lista[0]).kickLight).toBe(
        { bardo: 'Patada', carreras: 'Acelerar', tanques: 'Disparar' }[juego],
      );
      useJuego.getState().ponerEnCurso(null);
    }
    mandarVistas();
  });

  it('de a varios en una compu dice qué jugador es, y el que se corta guarda el lugar', async () => {
    const ana = telefono('Ana');
    await hasta(() => conectados() === 1);
    const beto = telefono('Beto');
    await hasta(() => conectados() === 2 && !!beto.vista && !!ana.vista);
    useCelulares.getState().cerrarPanel();
    useJuego.getState().abrir('carreras');
    const [deAna, deBeto] = mandosConectados().map(claveDeMando);
    useLocal.setState({
      jugando: true,
      jugadores: [deBeto!, deAna!].map((control) => ({ control, personaje: 'juan', listo: true })),
    });
    useJuego.getState().ponerEnCurso({ pausar: vi.fn() });
    await hasta(() => ana.vista!.titulo === 'Sos J2' && beto.vista!.titulo === 'Sos J1');
    expect(fuentes(2).map((f) => f?.mandos[0]?.id)).toEqual(['Beto', 'Ana']);

    vi.stubGlobal('document', { hidden: true });
    ana.c.mover({});
    await hasta(() => conectados() < 2);
    expect(fuentes(2).filter((f) => f === null)).toHaveLength(2 - conectados());
    vi.stubGlobal('document', { hidden: false });
    for (const t of telefonos) t.c.despertar();
    await hasta(() => conectados() === 2);
    expect(fuentes(2).map((f) => f?.mandos[0]?.id)).toEqual(['Beto', 'Ana']);
    useLocal.setState({ jugando: false, jugadores: [] });
    useJuego.getState().ponerEnCurso(null);
  });
});

describe('cada botón hace lo que dice', () => {
  /** Un joystick con esos botones apretados. */
  const con = (momento: Momento, texto: string, ejes = [0, 0, 0, 0]) => {
    const { i } = PADS[momento].botones.find((b) => b.texto === texto)!;
    return {
      buttons: Array.from({ length: 16 }, (_, k) => ({ pressed: k === i })),
      axes: ejes,
      mapping: 'standard',
      celular: {},
    };
  };

  it('en las peleas', () => {
    const hace = (texto: string, momento: Momento = 'pelea') => [...leerMando(con(momento, texto))];
    expect(hace('Puño')).toEqual(['punchLight']);
    expect(hace('Puño fuerte')).toEqual(['punchHeavy']);
    expect(hace('Patada')).toEqual(['kickLight']);
    expect(hace('Patada fuerte')).toEqual(['kickHeavy']);
    expect(hace('Bloquear')).toEqual(['block']);
    expect(hace('Objeto')).toEqual(['grab']);
    expect(hace('X-ray')).toEqual(['punchHeavy', 'kickHeavy']);
    expect(hace('Relevo', 'equipos')).toEqual(['tag']);
    expect(leerMenu(con('pelea', 'Pausa'))).toContain('pausa');
    expect(leerMenu(con('practica', 'Movimientos'))).toContain('select');
  });

  it('en el todos contra todos', () => {
    const hace = (texto: string) => {
      const pide = deBits(bitsDeMando(con('bardo', texto), 0));
      return Object.entries(pide).flatMap(([k, v]) => (v ? [k] : []));
    };
    expect(hace('Saltar')).toEqual(['sideIn']);
    expect(hace('Correr')).toEqual(['sideOut']);
    expect(hace('Cubrirse')).toEqual(['block']);
    expect(hace('Agarrar')).toEqual(['grab']);
    expect(hace('Otro rival')).toEqual(['tag']);
    expect(hace('¡Se pudrió!').sort()).toEqual(['kickHeavy', 'punchHeavy']);
  });

  it('en las carreras', () => {
    const hace = (texto: string) =>
      Object.entries(volanteDeMando(con('carreras', texto))).flatMap(([k, v]) => (v ? [k] : []));
    expect(hace('Acelerar')).toEqual(['acelera']);
    expect(hace('Frenar')).toEqual(['frena']);
    expect(hace('Derrapar')).toEqual(['derrapa']);
    expect(hace('Turbo')).toEqual(['turbo']);
    expect(hace('Poder')).toEqual(['poder']);
    expect(hace('Poder atrás').sort()).toEqual(['atras', 'poder']);
  });

  it('en los tanques, con la segunda palanca para apuntar', () => {
    const hace = (texto: string) => pedidoDeMando(con('tanques', texto));
    expect(hace('Disparar').dispara).toBe(true);
    expect(hace('Mirar atrás').atras).toBe(true);
    expect(hace('Al frente').centra).toBe(true);
    expect(hace('Mirar a otro').cambia).toBe(true);
    expect(hace('Mapa').mapa).toBe(true);
    expect(pedidoDeMando(con('tanques', 'Mapa', [0, -1, 1, 0]))).toMatchObject({
      avanza: 1,
      ojeaX: -1,
    });
    expect(PADS.tanques.mira!.toque).toBe(0);
  });

  it('en la pausa, el final y los menús vuelve a las flechas', () => {
    const base = {
      actual: 'peleas' as const,
      enCurso: false,
      flujo: { pantalla: 'pelea' as const, modo: 'dos' as const },
      pausado: false,
      panel: false,
      probando: false,
    };
    expect(momentoDe(base)).toBe('pelea');
    expect(momentoDe({ ...base, pausado: true })).toBe('menu');
    expect(momentoDe({ ...base, panel: true })).toBe('menu');
    expect(momentoDe({ ...base, flujo: { pantalla: 'seleccion', modo: 'dos' } })).toBe('seleccion');
    expect(momentoDe({ ...base, flujo: { pantalla: 'mapa', modo: 'versus' } })).toBe('mapa');
    expect(momentoDe({ ...base, actual: 'tanques' })).toBe('menu');
    expect(momentoDe({ ...base, actual: 'tanques', enCurso: true })).toBe('tanques');
  });
});
