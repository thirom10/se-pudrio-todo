/**
 * La sala de las carreras: conectarse, elegir, largar, y volver a correr. El que la creó (el jefe, lugar 1)
 * manda en lo que es de todos: quién se queda con cada corredor, la pista, la CPU y cuándo se larga. La
 * carrera en sí está en `corrida.ts`, y la mueve `useLoop.ts`.
 */
import { create } from 'zustand';
import { personajes } from '../../characters/registro';
import { SERVIDOR, VERSION } from '../../online/config';
import { JEFE, crearGrupo as abrirRed } from '../../online/grupo';
import type { Grupo } from '../../online/grupo';
import { ErrorDeSala, codigoDe, crearGrupo, entrarASala, salaDeUrl } from '../../online/sala';
import type { Entrada } from '../../online/sala';
import { VUELTAS, mezclar, useCarreras } from '../estado';
import { crearCarrera } from '../motor/carrera';
import { avisoDeOtroJuego } from '../../juegos/registro';
import { obtenerPista, trazadoDe } from '../pistas/registro';
import { crearInvitado, crearJefe } from './corrida';
import type { Huella, Invitado, Jefe } from './corrida';
import { MAX_PERSONAS, leerMensaje } from './mensajes';
import type { Cpu, Mensaje, ModoOnline, Persona, Puesto } from './mensajes';

export type EstadoDeSala = 'libre' | 'creando' | 'conectando' | 'adentro';

interface Sala {
  estado: EstadoDeSala;
  codigo: string;
  /** Mi lugar; el 1 es el jefe. */
  yo: number;
  pista: string;
  cpu: Cpu;
  modo: ModoOnline;
  gente: readonly Persona[];
  /** Hay una carrera en curso (aunque yo haya llegado tarde y no la corra). */
  corriendo: boolean;
  /** Ida y vuelta con cada lugar (ms); un invitado solo sabe la del jefe. */
  pings: Readonly<Record<number, number>>;
  /** Se cortó con el jefe y se está reconectando. */
  cortado: boolean;
  /** El jefe se fue y la carrera sigue acá, contra la CPU. */
  solo: boolean;
  /** Por qué no se pudo o se terminó. */
  aviso: string | null;
  crear: () => Promise<void>;
  entrar: (codigo: string) => Promise<void>;
  salir: (aviso?: string) => void;
  elegir: (que: { corredor?: string; pista?: string; cpu?: Cpu; modo?: ModoOnline }) => void;
  /** Jefe: arranca una carrera, o la revancha. */
  largar: (semilla?: number) => void;
  /** Jefe: todos de vuelta a la sala, para cambiar algo. */
  volverALaSala: () => void;
}

const JUEGO = 'carreras';
/** Si alguien no termina de cargar, se larga igual (ms): lo maneja la CPU hasta que aparezca. */
const ESPERA_CARGA = 12_000;
/** Cada cuánto se le puede mandar la carrera entera a un desfasado (ms). */
const ENTRE_ESTADOS = 3000;

let red: Grupo | null = null;
let numero = 0;
let jefe: Jefe | null = null;
let invitado: Invitado | null = null;
/** El lugar en la sala de cada persona de la carrera: la 0 es el jefe. */
let corren: readonly number[] = [];
let listos = new Set<number>();
let largada: ReturnType<typeof setTimeout> | undefined;
let misHuellas = new Map<number, number>();
let estados = new Map<number, number>();

const LIBRE = {
  estado: 'libre',
  codigo: '',
  yo: JEFE,
  cpu: 'normal',
  modo: 'carrera',
  gente: [],
  corriendo: false,
  pings: {},
  cortado: false,
  solo: false,
} as const satisfies Partial<Sala>;

export const useSala = create<Sala>((set, get) => ({
  ...LIBRE,
  pista: '',
  aviso: null,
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
    cortarCarrera();
    red?.cerrar();
    red = null;
    set({ ...LIBRE, aviso: aviso ?? null });
    if (useCarreras.getState().pantalla !== 'garage') useCarreras.getState().volver();
  },
  elegir: ({ corredor, pista, cpu, modo }) => {
    const { estado, yo, corriendo } = get();
    if (estado !== 'adentro' || corriendo) return;
    if (yo !== JEFE) {
      if (corredor) enviar(JEFE, { t: 'elijo', corredor });
      return;
    }
    if (pista && obtenerPista(pista)) set({ pista });
    if (cpu) set({ cpu });
    if (modo) set({ modo });
    if (corredor) asignar(yo, corredor);
    contar();
  },
  largar: (semilla = Math.floor(Math.random() * 2 ** 31)) => {
    const { estado, yo, gente, pista, cpu, modo } = get();
    if (estado !== 'adentro' || yo !== JEFE || gente.length < 2) return;
    const m = {
      t: 'largan',
      n: ++numero,
      pista,
      cpu,
      modo,
      semilla,
      grilla: armarGrillaOnline(gente, cpu, semilla),
    } as const;
    set({ corriendo: true });
    contar();
    aTodos(m);
    empezar(m);
  },
  volverALaSala: () => {
    if (get().estado !== 'adentro' || get().yo !== JEFE) return;
    cortarCarrera();
    set({ corriendo: false });
    contar();
    useCarreras.getState().irALaSala();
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
    const { corredor, pista } = useCarreras.getState();
    poner({ codigo: entrada.codigo, yo: entrada.yo, pista });
    if (entrada.yo === JEFE) {
      poner({ estado: 'adentro', gente: [{ lugar: JEFE, corredor }] });
      useCarreras.getState().irALaSala();
    }
    red = abrirRed(SERVIDOR, entrada, {
      alConectar: (lugar) =>
        enviar(lugar, {
          t: 'hola',
          version: VERSION,
          corredor: useCarreras.getState().corredor,
        }),
      alCambiar: (_, estado) => ahora().yo !== JEFE && poner({ cortado: estado === 'cortada' }),
      alMensaje: (lugar, texto) => {
        const m = leerMensaje(texto);
        if (m) (ahora().yo === JEFE ? atenderJefe : atenderInvitado)(m, lugar);
      },
      alPaquete: (lugar, datos) => (jefe ?? invitado)?.recibir(datos, corren.indexOf(lugar)),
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
            ? 'Falta actualizar el servidor de salas para poder correr online.'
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
  const { pista, cpu, modo, corriendo, gente } = ahora();
  aTodos({ t: 'sala', pista, cpu, modo, corriendo, gente });
}

/** Jefe: le da ese corredor si está libre; si entra recién, uno cualquiera de los que quedan. */
function asignar(lugar: number, corredor: string): void {
  const { gente } = ahora();
  const otros = gente.filter((p) => p.lugar !== lugar);
  const libre = (id: string) => !otros.some((p) => p.corredor === id);
  const suyo = gente.find((p) => p.lugar === lugar)?.corredor;
  const cual = libre(corredor)
    ? corredor
    : (suyo ?? personajes.find((p) => p.jugable !== false && libre(p.id))?.id);
  const elegido = cual ?? personajes.find((p) => libre(p.id))!.id;
  poner({
    gente: [...otros, { lugar, corredor: elegido }].sort((a, b) => a.lugar - b.lugar),
  });
  if (lugar === JEFE) useCarreras.getState().elegir({ corredor: elegido });
}

function atenderJefe(m: Mensaje, lugar: number): void {
  const adentro = ahora().gente.some((p) => p.lugar === lugar);
  switch (m.t) {
    case 'hola':
      // Con otra versión no entra: se da cuenta solo, por mi saludo.
      if (m.version !== VERSION || adentro) return;
      asignar(lugar, m.corredor);
      return contar();
    case 'elijo':
      if (!adentro || ahora().corriendo) return;
      asignar(lugar, m.corredor);
      return contar();
    case 'listo':
      if (m.n === numero && adentro) alListo(lugar);
      return;
    case 'huella': {
      const mia = misHuellas.get(m.tick);
      if (m.n !== numero || !jefe || mia === undefined || mia === m.valor) return;
      if (performance.now() - (estados.get(lugar) ?? -Infinity) < ENTRE_ESTADOS) return;
      console.warn(`Se desfasó el lugar ${lugar} en el tick ${m.tick}: le paso mi carrera`);
      estados.set(lugar, performance.now());
      return enviar(lugar, { t: 'estado', n: numero, texto: jefe.estado() });
    }
  }
}

function atenderInvitado(m: Mensaje): void {
  const carreras = useCarreras.getState();
  switch (m.t) {
    case 'hola':
      if (m.version !== VERSION)
        ahora().salir('Tienen versiones distintas del juego: recarguen la página todos.');
      return;
    case 'sala': {
      const mio = m.gente.find((p) => p.lugar === ahora().yo);
      if (!mio) return;
      const { pista, cpu, modo, corriendo, gente } = m;
      const recien = ahora().estado !== 'adentro';
      poner({ estado: 'adentro', pista, cpu, modo, corriendo, gente });
      if (!corriendo && (recien || carreras.pantalla !== 'sala')) {
        cortarCarrera();
        carreras.irALaSala();
      } else if (recien) carreras.irALaSala();
      return useCarreras.getState().elegir({ corredor: mio.corredor });
    }
    case 'largan':
      numero = m.n;
      return empezar(m);
    case 'estado':
      if (m.n === numero && invitado && !invitado.ponerEstado(m.texto))
        console.warn('No se entendió la carrera que mandó el jefe');
      return;
  }
}

/** Las personas y, si se quiere, la CPU con los que sobran: todos mezclados. */
export function armarGrillaOnline(gente: readonly Persona[], cpu: Cpu, semilla: number): Puesto[] {
  const libres = personajes.filter((f) => !gente.some((p) => p.corredor === f.id));
  return mezclar(
    [
      ...gente.map((p) => ({ id: p.corredor, lugar: p.lugar })),
      ...(cpu === 'sin' ? [] : libres.map((f) => ({ id: f.id, lugar: null }))),
    ],
    semilla,
  );
}

function empezar({
  n,
  pista,
  cpu,
  modo,
  semilla,
  grilla,
}: Extract<Mensaje, { t: 'largan' }>): void {
  cortarCarrera();
  const ficha = obtenerPista(pista);
  const lugares = grilla
    .map((p) => p.lugar)
    .filter((l) => l !== null)
    .sort((a, b) => a - b);
  const persona = lugares.indexOf(ahora().yo);
  // Entró con la carrera por largar: espera a la próxima.
  if (!ficha || persona < 0) return;
  corren = lugares;
  const nueva = () =>
    crearCarrera(
      trazadoDe(ficha),
      grilla.map(({ id, lugar }) => ({
        id,
        stats: personajes.find((f) => f.id === id)!.stats,
        humano: lugar !== null,
      })),
      { vueltas: VUELTAS, dificultad: cpu === 'sin' ? 'normal' : cpu, semilla, modo },
    );
  const kartDe = (lugar: number) => grilla.findIndex((p) => p.lugar === lugar);
  const datos = {
    vista: nueva(),
    firme: nueva(),
    personas: corren.map(kartDe),
    numero: n,
  };
  if (persona === 0) {
    jefe = crearJefe(datos, (p, d) => red?.enviarRapido(corren[p]!, d));
    largada = setTimeout(() => jefe?.arrancar(), ESPERA_CARGA);
  } else invitado = crearInvitado({ ...datos, yo: persona }, (d) => red?.enviarRapido(JEFE, d));
  poner({ corriendo: true, solo: false });
  useCarreras.getState().largarOnline({
    pista,
    carrera: datos.vista,
    yo: datos.personas[persona]!,
    corrida: (jefe ?? invitado)!,
  });
}

function cortarCarrera(): void {
  clearTimeout(largada);
  jefe = null;
  invitado = null;
  corren = [];
  listos = new Set();
  misHuellas = new Map();
  estados = new Map();
}

/** Esta compu ya tiene la carrera en pantalla. */
export function yaCargue(): void {
  if (jefe) alListo(JEFE);
  else if (invitado) enviar(JEFE, { t: 'listo', n: numero });
}

/** Jefe: cuando están todos los que quedan, se larga. */
function alListo(lugar?: number): void {
  if (lugar !== undefined) listos.add(lugar);
  const { gente } = ahora();
  const falta = corren.some((l) => !listos.has(l) && gente.some((p) => p.lugar === l));
  if (jefe && !falta) jefe.arrancar();
}

export function anotarHuellas(huellas: readonly Huella[]): void {
  for (const { tick, valor } of huellas) {
    if (jefe) misHuellas.set(tick, valor);
    else if (invitado) enviar(JEFE, { t: 'huella', n: numero, tick, valor });
  }
}

/** Jefe: se fue uno. En la carrera, sigue la CPU por él. */
function seFue(lugar: number): void {
  const { gente, pings } = ahora();
  const quedan = Object.entries(pings).filter(([l]) => Number(l) !== lugar);
  poner({ gente: gente.filter((p) => p.lugar !== lugar), pings: Object.fromEntries(quedan) });
  const persona = corren.indexOf(lugar);
  if (persona > 0) jefe?.darDeBaja(persona);
  alListo();
  contar();
}

function seFueElJefe(hablamos: boolean): void {
  const enCarrera = ['carrera', 'resultados'].includes(useCarreras.getState().pantalla);
  if (!enCarrera || !invitado || invitado.quieta)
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

/** Con un link de invitación, o si se cortó una sala, el garage se abre directo en Online. */
export const vaDirectoAOnline = (): boolean =>
  !!ahora().aviso || (typeof window !== 'undefined' && !!salaDeUrl(window.location?.search ?? ''));

if (typeof window !== 'undefined') window.addEventListener?.('pagehide', () => ahora().salir());
