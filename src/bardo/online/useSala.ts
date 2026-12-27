/**
 * La sala del todos contra todos: conectarse, elegir, empezar y la revancha. El que la creó (el jefe, lugar
 * 1) manda en lo que es de todos: el escenario, la CPU y cuándo se empieza. La pelea en sí está en
 * `online/enVivo/corrida.ts`, y la mueve `useLoop.ts`.
 */
import { create } from 'zustand';
import { avisoDeOtroJuego } from '../../juegos/registro';
import { SERVIDOR, VERSION } from '../../online/config';
import { crearInvitado, crearJefe } from '../../online/enVivo/corrida';
import type { Huella } from '../../online/enVivo/corrida';
import { JEFE, crearGrupo as abrirRed } from '../../online/grupo';
import type { Grupo } from '../../online/grupo';
import { limpiarNombre } from '../../online/mensajesDeGrupo';
import { ErrorDeSala, codigoDe, crearGrupo, entrarASala, salaDeUrl } from '../../online/sala';
import type { Entrada } from '../../online/sala';
import { obtenerEscenario } from '../../stages/registro';
import { armarPelea, armarPuestos, useBardo } from '../estado';
import { SEGUNDOS } from '../motor/constantes';
import { PELEA } from './corrida';
import type { Invitado, Jefe } from './corrida';
import { MAX_PERSONAS, leerMensaje } from './mensajes';
import type { Mensaje, Persona } from './mensajes';

export type EstadoDeSala = 'libre' | 'creando' | 'conectando' | 'adentro';

interface Sala {
  estado: EstadoDeSala;
  codigo: string;
  /** Mi lugar; el 1 es el jefe. */
  yo: number;
  nombre: string;
  escenario: string;
  /** Con cuántos se completa con la CPU; 0, sin CPU. */
  hasta: number;
  /** Cuánto dura como mucho (s); 0, sin límite. */
  tiempo: number;
  gente: readonly Persona[];
  /** Hay una pelea en curso (aunque yo haya llegado tarde y no esté). */
  peleando: boolean;
  /** Ida y vuelta con cada lugar (ms); un invitado solo sabe la del jefe. */
  pings: Readonly<Record<number, number>>;
  /** Se cortó con el jefe y se está reconectando. */
  cortado: boolean;
  /** El jefe se fue y la pelea sigue acá, contra la CPU. */
  solo: boolean;
  /** Por qué no se pudo o se terminó. */
  aviso: string | null;
  ponerNombre: (nombre: string) => void;
  crear: () => Promise<void>;
  entrar: (codigo: string) => Promise<void>;
  salir: (aviso?: string) => void;
  elegir: (que: {
    personaje?: string;
    escenario?: string;
    hasta?: number;
    tiempo?: number;
  }) => void;
  /** Jefe: arranca una pelea, o la revancha. */
  empezar: (semilla?: number) => void;
  /** Jefe: todos de vuelta a la sala, para cambiar algo. */
  volverALaSala: () => void;
}

const JUEGO = 'bardo';
/** El mismo que en las peleas por equipos: se pone una vez. */
const CLAVE_NOMBRE = 'spt.nombre';
/** Si alguien no termina de cargar, se empieza igual (ms): lo maneja la CPU hasta que aparezca. */
const ESPERA_CARGA = 12_000;
/** Cada cuánto se le puede mandar la pelea entera a un desfasado (ms). */
const ENTRE_ESTADOS = 3000;

let red: Grupo | null = null;
let numero = 0;
let jefe: Jefe | null = null;
let invitado: Invitado | null = null;
/** El lugar en la sala de cada persona de la pelea: la 0 es el jefe. */
let pelean: readonly number[] = [];
let listos = new Set<number>();
let largada: ReturnType<typeof setTimeout> | undefined;
let misHuellas = new Map<number, number>();
let estados = new Map<number, number>();

const LIBRE = {
  estado: 'libre',
  codigo: '',
  yo: JEFE,
  hasta: 0,
  tiempo: SEGUNDOS,
  gente: [],
  peleando: false,
  pings: {},
  cortado: false,
  solo: false,
} as const satisfies Partial<Sala>;

const nombreGuardado = (): string => {
  try {
    return limpiarNombre(localStorage.getItem(CLAVE_NOMBRE));
  } catch {
    return ''; // Sin permiso para guardar.
  }
};

export const useSala = create<Sala>((set, get) => ({
  ...LIBRE,
  nombre: nombreGuardado(),
  escenario: '',
  aviso: null,
  ponerNombre: (nombre) => {
    set({ nombre });
    try {
      localStorage.setItem(CLAVE_NOMBRE, limpiarNombre(nombre));
    } catch {
      // Sin permiso para guardar: queda por esta vez.
    }
  },
  crear: async () => {
    if (get().estado !== 'libre') return;
    set({ ...LIBRE, estado: 'creando', aviso: null });
    await abrir('creando', () => crearGrupo(SERVIDOR, MAX_PERSONAS, JUEGO));
  },
  entrar: async (texto) => {
    if (get().estado !== 'libre') return;
    const codigo = codigoDe(texto);
    if (codigo.length < 5) return set({ aviso: 'El código tiene 5 letras o números.' });
    set({ ...LIBRE, estado: 'conectando', aviso: null });
    await abrir('conectando', async () => {
      const nueva = await entrarASala(SERVIDOR, codigo, NADIE);
      if (!('lugares' in nueva)) nueva.salir(true);
      else if (nueva.juego === JUEGO) return nueva;
      else dejar(nueva);
      throw new ErrorDeSala(avisoDeOtroJuego('juego' in nueva ? nueva.juego : undefined));
    });
  },
  salir: (aviso) => {
    const { estado, solo } = get();
    if (estado === 'libre' && !solo) return;
    cortarPelea();
    red?.cerrar();
    red = null;
    set({ ...LIBRE, aviso: aviso ?? null });
    if (useBardo.getState().pantalla !== 'entrada') useBardo.getState().volver();
  },
  elegir: ({ personaje, escenario, hasta, tiempo }) => {
    const { estado, yo, peleando } = get();
    if (estado !== 'adentro' || peleando) return;
    if (yo !== JEFE) {
      if (personaje) enviar(JEFE, { t: 'elijo', personaje });
      return;
    }
    if (escenario && obtenerEscenario(escenario)) set({ escenario });
    if (hasta !== undefined) set({ hasta });
    if (tiempo !== undefined) set({ tiempo });
    if (personaje) asignar(yo, personaje);
    contar();
  },
  empezar: (semilla = Math.floor(Math.random() * 2 ** 31)) => {
    const { estado, yo, gente, escenario, hasta, tiempo } = get();
    if (estado !== 'adentro' || yo !== JEFE) return;
    const puestos = armarPuestos(gente, hasta, semilla);
    if (puestos.length < 2) return;
    const m = { t: 'arranca', n: ++numero, escenario, tiempo, semilla, puestos } as const;
    set({ peleando: true });
    contar();
    aTodos(m);
    arrancar(m);
  },
  volverALaSala: () => {
    if (get().estado !== 'adentro' || get().yo !== JEFE) return;
    cortarPelea();
    set({ peleando: false });
    contar();
    useBardo.getState().irALaSala();
  },
}));

const { getState: ahora, setState: poner } = useSala;

/** Para probar un código que resulta ser de otro juego: no se le hace caso a nadie. */
const NADIE = { alEntrar: () => {}, alMensaje: () => {}, alSalir: () => {} };

/** Deja libre un lugar que no se va a usar. */
const dejar = ({ codigo, clave }: Entrada) =>
  void navigator.sendBeacon(`${SERVIDOR}/salas/${codigo}/salir`, JSON.stringify({ clave }));

async function abrir(antes: EstadoDeSala, pedir: () => Promise<Entrada>): Promise<void> {
  try {
    const entrada = await pedir();
    // Se arrepintió mientras tanto.
    if (ahora().estado !== antes) return dejar(entrada);
    const { personaje, escenario, tiempo } = useBardo.getState();
    poner({ codigo: entrada.codigo, yo: entrada.yo, escenario, tiempo });
    if (entrada.yo === JEFE) {
      const nombre = limpiarNombre(ahora().nombre);
      poner({ estado: 'adentro', gente: [{ lugar: JEFE, nombre, personaje }] });
      useBardo.getState().irALaSala();
    }
    red = abrirRed(SERVIDOR, entrada, {
      alConectar: (lugar) =>
        enviar(lugar, {
          t: 'hola',
          version: VERSION,
          nombre: limpiarNombre(ahora().nombre),
          personaje: useBardo.getState().personaje,
        }),
      alCambiar: (_, estado) => ahora().yo !== JEFE && poner({ cortado: estado === 'cortada' }),
      alMensaje: (lugar, texto) => {
        const m = leerMensaje(texto);
        if (m) (ahora().yo === JEFE ? atenderJefe : atenderInvitado)(m, lugar);
      },
      alPaquete: (lugar, datos) => (jefe ?? invitado)?.recibir(datos, pelean.indexOf(lugar)),
      alMedir: (lugar, ping) => {
        const { pings } = ahora();
        const previo = pings[lugar];
        // Promediado, para que el número no baile.
        const nuevo = previo === undefined ? ping : previo * 0.7 + ping * 0.3;
        poner({ pings: { ...pings, [lugar]: Math.round(nuevo) } });
      },
      alIrse: (lugar, hablamos) => (ahora().yo === JEFE ? seFue(lugar) : seFueElJefe(hablamos)),
    });
  } catch (e) {
    if (!(e instanceof ErrorDeSala)) console.error(e);
    if (ahora().estado === antes)
      poner({
        ...LIBRE,
        aviso: !(e instanceof ErrorDeSala)
          ? 'Algo falló al abrir la sala.'
          : /actualizar/.test(e.message)
            ? 'Falta actualizar el servidor de salas para poder pelear todos contra todos.'
            : e.message,
      });
  }
}

const enviar = (lugar: number, m: Mensaje): void => red?.enviar(lugar, JSON.stringify(m));
const aTodos = (m: Mensaje): void => {
  for (const { lugar } of ahora().gente) if (lugar !== JEFE) enviar(lugar, m);
};

/** Jefe: les cuenta a todos cómo quedó la sala. */
function contar(): void {
  const { escenario, hasta, tiempo, peleando, gente } = ahora();
  aTodos({ t: 'sala', escenario, hasta, tiempo, peleando, gente });
}

/** Jefe: anota qué personaje quiere cada uno. Se pueden repetir: cambian de ropa. */
function asignar(lugar: number, personaje: string, nombre?: string): void {
  const { gente } = ahora();
  const suyo = gente.find((p) => p.lugar === lugar);
  poner({
    gente: [
      ...gente.filter((p) => p.lugar !== lugar),
      { lugar, personaje, nombre: nombre ?? suyo?.nombre ?? '' },
    ].sort((a, b) => a.lugar - b.lugar),
  });
  if (lugar === JEFE) useBardo.getState().elegir({ personaje });
}

function atenderJefe(m: Mensaje, lugar: number): void {
  const adentro = ahora().gente.some((p) => p.lugar === lugar);
  switch (m.t) {
    case 'hola':
      // Con otra versión no entra: se da cuenta solo, por mi saludo.
      if (m.version !== VERSION || adentro) return;
      asignar(lugar, m.personaje, m.nombre);
      return contar();
    case 'elijo':
      if (!adentro || ahora().peleando) return;
      asignar(lugar, m.personaje);
      return contar();
    case 'listo':
      if (m.n === numero && adentro) alListo(lugar);
      return;
    case 'huella': {
      const mia = misHuellas.get(m.tick);
      if (m.n !== numero || !jefe || mia === undefined || mia === m.valor) return;
      if (performance.now() - (estados.get(lugar) ?? -Infinity) < ENTRE_ESTADOS) return;
      console.warn(`Se desfasó el lugar ${lugar} en el tick ${m.tick}: le paso mi pelea`);
      estados.set(lugar, performance.now());
      return enviar(lugar, { t: 'estado', n: numero, texto: jefe.estado() });
    }
  }
}

function atenderInvitado(m: Mensaje): void {
  const bardo = useBardo.getState();
  switch (m.t) {
    case 'hola':
      if (m.version !== VERSION)
        ahora().salir('Tienen versiones distintas del juego: recarguen la página todos.');
      return;
    case 'sala': {
      const mio = m.gente.find((p) => p.lugar === ahora().yo);
      if (!mio) return;
      const { escenario, hasta, tiempo, peleando, gente } = m;
      const recien = ahora().estado !== 'adentro';
      poner({ estado: 'adentro', escenario, hasta, tiempo, peleando, gente });
      if (!peleando && (recien || bardo.pantalla !== 'sala')) {
        cortarPelea();
        bardo.irALaSala();
      } else if (recien) bardo.irALaSala();
      return useBardo.getState().elegir({ personaje: mio.personaje });
    }
    case 'arranca':
      numero = m.n;
      return arrancar(m);
    case 'estado':
      if (m.n === numero && invitado && !invitado.ponerEstado(m.texto))
        console.warn('No se entendió la pelea que mandó el jefe');
      return;
  }
}

function arrancar({
  n,
  escenario,
  tiempo,
  semilla,
  puestos,
}: Extract<Mensaje, { t: 'arranca' }>): void {
  cortarPelea();
  const lugares = puestos
    .map((p) => p.lugar)
    .filter((l) => l !== null)
    .sort((a, b) => a - b);
  const persona = lugares.indexOf(ahora().yo);
  // Entró con la pelea por empezar: espera a la próxima.
  if (persona < 0) return;
  const [vista, firme] = [0, 1].map(() => armarPelea(puestos, escenario, semilla, tiempo)!) as [
    NonNullable<ReturnType<typeof armarPelea>>,
    NonNullable<ReturnType<typeof armarPelea>>,
  ];
  pelean = lugares;
  const personas = lugares.map((lugar) => puestos.findIndex((p) => p.lugar === lugar));
  const datos = { vista, firme, personas, numero: n };
  if (persona === 0) {
    jefe = crearJefe(PELEA, datos, (p, d) => red?.enviarRapido(pelean[p]!, d));
    largada = setTimeout(() => jefe?.arrancar(), ESPERA_CARGA);
  } else
    invitado = crearInvitado(PELEA, { ...datos, yo: persona }, (d) => red?.enviarRapido(JEFE, d));
  poner({ peleando: true, solo: false });
  useBardo.getState().arrancarOnline({
    escenario,
    puestos,
    pelea: vista,
    yo: personas[persona]!,
    corrida: (jefe ?? invitado)!,
  });
}

function cortarPelea(): void {
  clearTimeout(largada);
  jefe = null;
  invitado = null;
  pelean = [];
  listos = new Set();
  misHuellas = new Map();
  estados = new Map();
}

/** Esta compu ya tiene la pelea en pantalla. */
export function yaCargue(): void {
  if (jefe) alListo(JEFE);
  else if (invitado) enviar(JEFE, { t: 'listo', n: numero });
}

/** Jefe: cuando están todos los que quedan, empieza la cuenta. */
function alListo(lugar?: number): void {
  if (lugar !== undefined) listos.add(lugar);
  const { gente } = ahora();
  const falta = pelean.some((l) => !listos.has(l) && gente.some((p) => p.lugar === l));
  if (jefe && !falta) jefe.arrancar();
}

export function anotarHuellas(huellas: readonly Huella[]): void {
  for (const { tick, valor } of huellas) {
    if (jefe) misHuellas.set(tick, valor);
    else if (invitado) enviar(JEFE, { t: 'huella', n: numero, tick, valor });
  }
}

/** Jefe: se fue uno. En la pelea, sigue la CPU por él. */
function seFue(lugar: number): void {
  const { gente, pings } = ahora();
  const quedan = Object.entries(pings).filter(([l]) => Number(l) !== lugar);
  poner({ gente: gente.filter((p) => p.lugar !== lugar), pings: Object.fromEntries(quedan) });
  const persona = pelean.indexOf(lugar);
  if (persona > 0) jefe?.darDeBaja(persona);
  alListo();
  contar();
}

function seFueElJefe(hablamos: boolean): void {
  const enPelea = ['pelea', 'final'].includes(useBardo.getState().pantalla);
  if (!enPelea || !invitado || invitado.quieta)
    return ahora().salir(
      hablamos
        ? 'Se fue el que armó la sala.'
        : 'No se pudieron conectar: puede que alguna de las dos redes lo bloquee.',
    );
  invitado.seguirSolo();
  red?.cerrar();
  red = null;
  poner({ ...LIBRE, solo: true });
}

/** Con un link de invitación, o si se cortó una sala, se abre directo en Online. */
export const vaDirectoAOnline = (): boolean =>
  !!ahora().aviso || (typeof window !== 'undefined' && !!salaDeUrl(window.location?.search ?? ''));

if (typeof window !== 'undefined') window.addEventListener?.('pagehide', () => ahora().salir());
