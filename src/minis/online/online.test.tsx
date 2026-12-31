/**
 * Varias compus enteras jugando a los mini juegos, contra el servidor de salas de verdad: cada una con sus propios
 * módulos. Lo de mentira es el WebRTC, que entrega tarde y pierde paquetes (`src/online/testing/red.ts`), y que las
 * teclas las aprieta la CPU.
 */
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { apagarRed, pasarHasta, prenderRed } from '../../online/testing/red';
import type { Entrada } from '../mando';
import type { Dibujo } from '../juegos/dibujo/motor';
import type { Impostor } from '../juegos/impostor/motor';
import type { Veces } from '../seleccion';

vi.mock('../../online/config', () => ({
  get SERVIDOR() {
    return import.meta.env.VITE_SERVIDOR_ONLINE as string;
  },
  VERSION: 'local',
}));

async function prenderCompu(nombre: string) {
  vi.resetModules();
  const mod = await import('../estado');
  const { useInvitado } = await import('./invitado');
  const { teclado } = await import('../teclado');
  const { miniDe, TODOS } = await import('../juegos/registro');
  const ui = {
    ...(await import('../ui/Online')),
    ...(await import('../ui/Sala')),
    ...(await import('../ui/Tablero')),
    ...(await import('../ui/Avisos')),
  };
  // Al dibujar sin navegador, zustand usa el estado inicial: acá hace falta el de ahora.
  mod.useMinis.subscribe((s) => Object.assign(mod.useMinis.getInitialState(), s));
  useInvitado.subscribe((s) => Object.assign(useInvitado.getInitialState(), s));
  const e = mod.useMinis.getState;
  let ahora: Entrada | null = null;
  /** Las teclas las aprieta la CPU, mirando la pantalla de esta compu. */
  teclado.leer = () => {
    const { fase, mini, partida, participantes, yo } = e();
    const i = participantes.findIndex((p) => p.id === yo);
    const nada = { x: 0, y: 0, a: false, b: false, tocoA: false, tocoB: false };
    if (ahora) return ahora;
    if (fase !== 'juego' || !mini || !partida || i < 0 || partida.fase === 'fin') return nada;
    if (mini === 'impostor') return { ...nada, tocoA: partida.tick % 30 === 0 };
    return miniDe(mini).pilotear(partida, i);
  };
  return {
    nombre,
    e,
    mod,
    TODOS,
    miniDe,
    inv: useInvitado.getState,
    ui,
    /** Aprieta esto, en vez de lo que haría la CPU. */
    apretar: (x: Partial<Entrada> | null) =>
      (ahora = x && { x: 0, y: 0, a: false, b: false, tocoA: false, tocoB: false, ...x }),
    texto: (que: React.ReactElement) =>
      renderToStaticMarkup(que)
        .replace(/<[^>]+>/g, ' ')
        .replace(/\s+/g, ' '),
    cuadro: (dt: number) => {
      e().pasar(Math.round(dt * 60), dt);
      hacerLoDelSecreto(e);
    },
  };
}
type Compu = Awaited<ReturnType<typeof prenderCompu>>;

/** Dibujar, escribir y votar: cada uno desde su compu, con lo que ve ahí. */
function hacerLoDelSecreto(e: Compu['e']): void {
  const { fase, mini, partida, participantes, yo, tocar } = e();
  const i = participantes.findIndex((p) => p.id === yo);
  if (fase !== 'juego' || i < 0 || !partida || partida.tick % 40) return;
  if (mini === 'dibujo') {
    const s = partida as Dibujo;
    if (!s.palabra || s.mostrando > 0) return;
    if (s.orden[s.turno] === i)
      tocar({ t: 'trazo', puntos: [0.2, 0.2, 0.7, 0.6], color: 1, sigue: s.trazos.length > 0 });
    else if (s.trazos.length && !s.acertaron.includes(i)) tocar({ t: 'texto', texto: s.palabra });
  } else if (mini === 'impostor') {
    const s = partida as Impostor;
    if (s.momento === 'voto' && s.gente[i]!.voto === null)
      tocar({ t: 'accion', id: `voto:${(i + 1) % s.gente.length}` });
  }
}

let compus: Compu[] = [];
const hasta = (que: () => boolean, maximo = 4_000_000) =>
  pasarHasta(
    que,
    (dt) => compus.forEach((c) => c.cuadro(dt)),
    () => false,
    maximo,
  );
const cuadros = async (n: number) => {
  let van = 0;
  await hasta(() => ++van > n);
};

beforeEach(async () => {
  compus = [];
  await prenderRed();
  vi.stubGlobal('window', {
    addEventListener: () => {},
    removeEventListener: () => {},
    location: { href: 'https://juego.test/se-pudrio-todo/', hostname: 'juego.test', search: '' },
  });
  vi.stubGlobal('document', { hidden: false });
});
afterEach(async () => {
  for (const c of [...compus].reverse()) c.e().cerrar();
  await new Promise((listo) => setTimeout(listo, 300));
  await apagarRed();
});

const NOMBRES = ['Ana', 'Beto', 'Caro', 'Dani', 'Eli', 'Fede', 'Gabi', 'Hugo'];

async function sumar(nombre: string, modo: 'juega' | 'mira' = 'juega'): Promise<Compu> {
  const c = await prenderCompu(nombre);
  c.inv().elegir({ nombre, modo });
  c.inv().entrar(compus[0]!.e().codigo);
  compus.push(c);
  await hasta(() => c.e().fase !== 'puerta');
  return c;
}
/** `n` compus en la misma sala; la primera la armó y juega con su teclado. */
async function sala(n: number): Promise<Compu[]> {
  const jefe = await prenderCompu(NOMBRES[0]!);
  compus.push(jefe);
  await jefe.e().abrir();
  expect(jefe.e()).toMatchObject({ fase: 'sala', error: null });
  jefe.e().elegir({ compu: { nombre: 'Ana', personaje: 'juan' } });
  for (const nombre of NOMBRES.slice(1, n)) await sumar(nombre);
  await hasta(() => compus.every((c) => c.e().jugadores.length === n - 1));
  return compus;
}
const solo = (c: Compu, veces: Partial<Veces>) => {
  c.e().ponerTodos('ninguno');
  for (const id of c.TODOS) if (veces[id]) c.e().poner(id, veces[id]);
};
const enFase = (fase: string, cuales = compus) => cuales.every((c) => c.e().fase === fase);
const gente = (c: Compu) =>
  ((c.e().partida ?? c.e().patio) as unknown as { gente: { x: number; z: number }[] }).gente;

describe('los mini juegos, cada uno en su compu', () => {
  it('ocho compus juegan los catorce, todas ven lo mismo y llegan juntas al podio', async () => {
    const [ana, ...otros] = (await sala(8)) as [Compu, ...Compu[]];
    expect(ana.texto(<ana.ui.Sala />)).toMatch(/Ana En esta compu.*Beto .*en su compu.*Hugo/);
    const enLaSala = otros[2]!.texto(<OtraSala c={otros[2]!} />);
    expect(enLaSala).toMatch(/Estás adentro.*Ana Armó la sala.*Dani Vos/);

    ana.e().ponerTodos('todos');
    expect(ana.mod.impedimento(ana.e())).toBeNull();
    ana.e().empezar();
    const jugados = new Set<string>();
    for (let ronda = 0; ronda < 14; ronda++) {
      await hasta(() => enFase('previa') && compus.every((c) => c.e().ronda === ronda));
      const mini = ana.e().mini!;
      jugados.add(mini);
      for (const c of otros) {
        expect(c.e().mini).toBe(mini);
        expect(c.e().participantes).toEqual(ana.e().participantes);
        expect(c.e().participantes).toHaveLength(8);
        expect(c.e().fichas.map((f) => f.id)).toEqual(ana.e().fichas.map((f) => f.id));
        expect(c.texto(<Previa c={c} />)).toMatch(/Listo/);
        // Es lo que hace el botón «¡Listo!».
        c.e().seguir();
      }
      await hasta(() => enFase('juego'));
      await hasta(() => {
        const { fase, tick } = ana.e().partida!;
        return fase === 'fin' || (fase === 'juego' && tick > 260);
      });
      for (const c of compus) expect(c.texto(<Tablero c={c} />)).toContain('Hugo');
      if (ronda === 13) break;
      await hasta(() => enFase('puntos'));
      for (const c of otros) {
        expect(c.e().totales).toEqual(ana.e().totales);
        expect(c.e().partida!.puestos).toEqual(ana.e().partida!.puestos);
      }
      const { eleccion } = ana.e();
      if (!eleccion) {
        ana.e().seguir();
        continue;
      }
      // El que va último elige desde su compu; los demás esperan.
      const ultimo = compus.find((c) => c.e().yo === eleccion.quien)!;
      const otro = otros.find((c) => c !== ultimo)!;
      otro.e().elegirUltima(eleccion.opciones[1]!);
      ultimo.e().elegirUltima(eleccion.opciones[0]!);
      await hasta(() => ana.e().eleccion === null);
      expect(ana.e().lista.at(-1)).toBe(eleccion.opciones[0]);
    }
    expect(jugados.size).toBe(14);
    await hasta(() => enFase('festejo'));
    expect(otros[0]!.e().patio.gente.map((x) => x.id)).toEqual(
      ana.e().participantes.map((p) => p.id),
    );
    await hasta(() => ana.e().falta < 0.5);
    // Cada una saca su foto cuando el reloj llega a cero, como la escena.
    const sacar = () => {
      for (const c of compus)
        if (c.e().fase === 'festejo' && c.e().falta <= 0 && !c.e().foto)
          c.e().guardarFoto(`data:${c.nombre}`);
    };
    await hasta(() => (sacar(), enFase('podio')));
    expect(compus.map((c) => c.e().foto)).toEqual(NOMBRES.map((x) => `data:${x}`));
    for (const c of otros) expect(c.e().totales).toEqual(ana.e().totales);
    ana.e().seguir();
    await hasta(() => enFase('sala'));
  }, 300_000);
});

describe('una sala online', () => {
  it('lo que toca un invitado se ve ya en su compu y llega a las demás; si se le corta, vuelve al mismo lugar', async () => {
    const [ana, beto, caro] = (await sala(3)) as [Compu, Compu, Compu];
    // En la sala ya caminan.
    const enSala = (c: Compu, quien: Compu) =>
      c.e().patio.gente.find((x) => x.id === quien.e().yo)!;
    // Recién entrada tarda un ratito en acomodar el reloj con el de Ana.
    await cuadros(40);
    const antes = enSala(ana, caro).x;
    caro.apretar({ x: 1 });
    // Acá, antes de que allá se enteren.
    await hasta(() => enSala(caro, caro).x > antes + 0.02);
    expect(enSala(ana, caro).x).toBeLessThan(enSala(caro, caro).x);
    await hasta(() => enSala(ana, caro).x > antes + 1 && enSala(beto, caro).x > antes + 1);
    caro.apretar(null);

    solo(ana, { futbol: 2 });
    ana.e().elegir({ cpu: 4 });
    ana.e().empezar();
    await hasta(() => enFase('previa'));
    for (const c of [beto, caro]) c.e().seguir();
    await hasta(() => enFase('juego') && ana.e().partida!.fase === 'juego');
    expect(caro.e().participantes.map((p) => p.cpu)).toEqual([false, false, false, true]);

    // Se le corta: allá figura sin señal, y al volver es el mismo.
    const [yo, codigo] = [caro.e().yo, ana.e().codigo];
    caro.e().cerrar();
    await hasta(() => !ana.e().jugadores.find((j) => j.id === yo)!.conectado);
    expect(ana.texto(<Tablero c={ana} />)).toContain('Sin señal');
    caro.inv().entrar(codigo);
    await hasta(() => caro.e().fase === 'juego');
    expect(caro.e().yo).toBe(yo);
    await hasta(() => ana.e().jugadores.find((j) => j.id === yo)!.conectado);
    expect(ana.e().jugadores).toHaveLength(3);
    const i = ana.e().participantes.findIndex((p) => p.id === yo);
    const x = gente(ana)[i]!.x;
    caro.apretar({ x: x > 0 ? -1 : 1 });
    await hasta(() => Math.abs(gente(ana)[i]!.x - x) > 0.5);
    caro.apretar(null);
  }, 90_000);

  it('la pausa es del que armó la sala; Esc en otra compu abre un menú y no frena a nadie', async () => {
    const [ana, beto] = (await sala(2)) as [Compu, Compu];
    solo(ana, { sumo: 1 });
    ana.e().empezar();
    // Lo que decide la sala, un invitado no lo toca.
    beto.e().poner('bug', 3);
    beto.e().volverALaSala();
    await hasta(() => enFase('previa'));
    beto.e().seguir();
    await hasta(() => enFase('juego') && ana.e().partida!.fase === 'juego');
    beto.e().pausar();
    expect(beto.inv().menu).toBe(true);
    expect(beto.texto(<beto.ui.MenuDeInvitado />)).toContain('El juego sigue');
    await cuadros(20);
    expect(ana.e().pausado).toBe(false);
    beto.e().pausar();
    ana.e().pausar();
    await hasta(() => beto.e().pausado);
    expect(beto.texto(<beto.ui.Pausa />)).toContain('La puso el que armó la sala');
    await cuadros(30);
    const tick = beto.e().partida!.tick;
    await cuadros(30);
    expect(beto.e().partida!.tick).toBe(tick);
    ana.e().pausar();
    await hasta(() => beto.e().partida!.tick > tick + 20);

    // Se va el que la armó: los demás quedan en la puerta, sabiendo por qué.
    ana.e().cerrar();
    await hasta(() => beto.inv().estado === 'libre');
    expect(beto.e()).toMatchObject({ fase: 'puerta', invitado: false, jugadores: [] });
    expect(beto.texto(<beto.ui.Puerta />)).toContain('se fue el que la armó');
    // Y puede armar la suya.
    await beto.e().abrir();
    expect(beto.e()).toMatchObject({ fase: 'sala', yo: 'compu', conTeclado: null });
  }, 90_000);

  it('una compu que solo mira muestra lo mismo, sin secretos, y no ocupa lugar', async () => {
    const [ana, beto] = (await sala(2)) as [Compu, Compu];
    const tele = await sumar('La tele', 'mira');
    expect(tele.e().yo).toBeNull();
    expect(ana.e().jugadores).toHaveLength(1);
    expect(ana.texto(<ana.ui.Sala />)).toContain('La tele');
    solo(ana, { dibujo: 1 });
    // Si a la pantalla de Ana la miran varios, ella no puede ver una palabra ahí.
    ana.e().elegir({ privada: false });
    expect(ana.mod.impedimento(ana.e())).toContain('Dibujá');
    ana.e().elegir({ privada: true });
    expect(ana.mod.impedimento(ana.e())).toBeNull();
    ana.e().empezar();
    await hasta(() => enFase('previa'));
    expect(tele.texto(<Previa c={tele} />)).toContain('Arranca en');
    beto.e().seguir();
    await hasta(() => compus.every((c) => !!(c.e().partida as Dibujo | null)?.palabra));
    const s = ana.e().partida as Dibujo;
    const quien = ana.e().participantes[s.orden[s.turno]!]!.id;
    const [elQueDibuja, elQueAdivina] = quien === ana.e().yo ? [ana, beto] : [beto, ana];
    expect(elQueDibuja.texto(<Tablero c={elQueDibuja} />)).toContain(s.palabra);
    for (const c of [elQueAdivina, tele])
      expect(c.texto(<Tablero c={c} />)).not.toContain(s.palabra);
    await hasta(() => (tele.e().partida as Dibujo).trazos.length > 0);
    await hasta(() => tele.texto(<Tablero c={tele} />).includes('¡adivinó!'));
  }, 90_000);

  it('las fotos del color llegan derecho a cada pantalla, no pasan por el servidor y se borran', async () => {
    const [ana, beto] = (await sala(2)) as [Compu, Compu];
    const pedir = globalThis.fetch;
    const porElServidor: string[] = [];
    vi.stubGlobal('fetch', (url: string, o?: RequestInit) => {
      porElServidor.push(String(o?.body ?? ''));
      return pedir(url, o);
    });
    solo(ana, { color: 1 });
    ana.e().empezar();
    await hasta(() => enFase('previa'));
    beto.e().seguir();
    const color = (c: Compu) =>
      c.e().partida as unknown as {
        ronda: number;
        momento: string;
        gente: { foto: string; tardo: number | null }[];
      };
    await hasta(() => enFase('juego') && color(ana).momento === 'busca');
    const foto = `data:image/jpeg;base64,${'A'.repeat(9000)}`;
    const i = beto.e().participantes.findIndex((p) => p.id === beto.e().yo);
    beto.e().tocar({ t: 'accion', id: 'con-camara' });
    beto.e().tocar({ t: 'hallazgo', ronda: 0, foto });
    await hasta(() => color(beto).gente[i]!.foto === foto);
    expect(color(ana).gente[i]!.foto).toBe(foto);
    await hasta(() => color(beto).ronda === 1);
    expect(JSON.stringify(beto.e().partida)).not.toContain('AAAAAA');
    expect(porElServidor.join()).not.toContain('AAAAAA');
  }, 90_000);

  it('el que no puede hablar directo juega igual, por el servidor de salas', async () => {
    const jefe = await prenderCompu('Ana');
    compus.push(jefe);
    await jefe.e().abrir();
    // Una red que no deja: las conexiones no se arman nunca.
    const Pc = globalThis.RTCPeerConnection;
    class Sorda extends Pc {
      override setRemoteDescription = async () => {};
    }
    vi.stubGlobal('RTCPeerConnection', Sorda);
    const beto = await prenderCompu('Beto');
    beto.inv().elegir({ nombre: 'Beto' });
    beto.inv().entrar(jefe.e().codigo);
    compus.push(beto);
    await hasta(() => beto.e().fase === 'sala', 60_000_000);
    solo(jefe, { sumo: 1 });
    jefe.e().empezar();
    await hasta(() => beto.e().fase === 'previa');
    beto.e().seguir();
    // Un sumo puede terminar enseguida.
    await hasta(() => beto.e().fase === 'juego' && beto.e().partida!.tick > 0);
    await hasta(() => enFase('festejo'));
    expect(beto.e().totales).toEqual(jefe.e().totales);
  }, 120_000);
});

/* Cada compu tiene sus propios componentes: el de otra miraría otro estado. */
const OtraSala = ({ c }: { c: Compu }) => <c.ui.SalaDeInvitado />;
const Previa = ({ c }: { c: Compu }) => <c.ui.Previa />;
const Tablero = ({ c }: { c: Compu }) => <c.ui.Tablero />;
