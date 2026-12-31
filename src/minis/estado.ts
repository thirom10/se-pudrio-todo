/**
 * La reunión: quiénes están con su celular, a qué se juega y cómo van. Corre todo en la pantalla; los
 * celulares muestran la `Vista` que se les arma acá (`vistas.ts`), y las otras compus, una copia de todo
 * (`online/emisor.ts`). En una compu invitada este mismo estado se llena con lo que llega (`online/invitado.ts`).
 */
import { create } from 'zustand';
import { obtenerPersonaje, personajesJugables } from '../characters/registro';
import type { Ficha } from '../characters/ficha';
import { SERVIDOR, VERSION } from '../online/config';
import { ErrorDeSala } from '../online/sala';
import { vestir } from '../ui/flujo';
import { tomarMesa } from './conexion/compartida';
import type { Mesa, PerfilDeMesa } from './conexion/mesa';
import { MAX_JUGADORES } from './conexion/mensajes';
import type { DeCelular, Vista } from './conexion/mensajes';
import { crearEmisor } from './online/emisor';
import { TODOS, miniDe } from './juegos/registro';
import type { IdMini } from './juegos/registro';
import { QUIETO } from './mando';
import type { DelCelular, Entrada } from './mando';
import { teclado } from './teclado';
import { puntosDe } from './motor/comun';
import type { Partida, Suceso } from './motor/tipos';
import {
  MAX_VECES,
  NINGUNA,
  OPCIONES,
  UNA_DE_CADA,
  alAzar,
  armarLista,
  dejarAlFinal,
  faltanPara,
  rondasDe,
} from './seleccion';
import type { Veces } from './seleccion';
import { emotesDe } from './emotes';
import {
  armarPodio,
  avanzarPatio,
  emoteDeCpu,
  patioVacio,
  pedirEmote,
  pedirEmpujon,
  pilotearPodio,
  sincronizar,
} from './motor/patio';
import type { Patio } from './motor/patio';
import { armarGuion, largoDe } from './guion';
import type { Toma } from './guion';
import { tablaGeneral, vistaDe } from './vistas';

/**
 * `puerta`: por entrar a la sala de otro. `previa`: la cinemática, con el relator explicando. `puntos`: la tabla entre un mini juego y otro. `festejo`: el
 * podio en 3D del final de todo, donde hacen lo que quieren hasta que se saca la foto. `podio`: la foto y la tabla.
 */
export type Fase =
  'puerta' | 'abriendo' | 'sala' | 'previa' | 'juego' | 'festejo' | 'puntos' | 'podio';

/** Uno con su celular. */
export interface Jugador {
  id: string;
  nombre: string;
  personaje: string;
  color: string;
  conectado: boolean;
  /** Cuándo se cortó (`performance.now()`). */
  desde: number;
  /** Tocó "Salir": se lo saca cuando termine el mini juego. */
  seFue: boolean;
  /** Juega desde otra compu, mirando su propia pantalla. */
  pantalla?: boolean;
}
/** Una compu que muestra el juego y no juega: ahí juegan con sus celulares. */
export interface Miron {
  id: string;
  nombre: string;
  conectado: boolean;
  desde: number;
}
/** Uno en el mini juego que se está jugando. */
export interface Participante {
  /** El `id` del jugador, o `cpu-1`, `cpu-2`… */
  id: string;
  cpu: boolean;
  nombre: string;
  personaje: string;
  color: string;
}

/** Se distinguen entre sí en la pantalla y en el celular. */
export const COLORES = [
  '#ff4d4d',
  '#4c9bff',
  '#46d369',
  '#ffd23f',
  '#b678ff',
  '#ff8c2b',
  '#2fe0e0',
  '#ff7ac8',
] as const;
export const CPU = [0, 4, 6, 8] as const;

/**
 * Lo que se espera (s): después de la cinemática, con el festejo del que ganó, con los puntos a la vista y en el
 * podio del final.
 */
export const ESPERAS = { previa: 4, ganador: 3.6, puntos: 8, festejo: 35 };
/** El que juega con el teclado de esta compu, como si fuera un jugador más. */
export const COMPU = 'compu';
/** Con uno solo hace falta la CPU: si no se eligió cuántos, se completa hasta estos. */
const SOLO = 4;
/** En la sala, al que se cortó se lo espera esto antes de sacarlo (ms). */
const PACIENCIA = 20_000;

export interface EstadoDeMinis {
  /** Con qué `id` se juega en esta compu: en la que armó la sala, `COMPU`. `null`, acá solo se mira. */
  yo: string | null;
  /** Esta compu entró a la sala de otro: acá no se decide nada. */
  invitado: boolean;
  fase: Fase;
  /** Por qué no se pudo abrir la sala. */
  error: string | null;
  codigo: string;
  jugadores: readonly Jugador[];
  /** Se están eligiendo los mini juegos: lo que sigue a tocar Empezar en la sala. */
  eligiendo: boolean;
  veces: Veces;
  /** Hasta cuántos se completa con la CPU. */
  cpu: number;
  /** Además de los celulares, juega uno con el teclado. `null`, si no hay celulares. Sin nadie más, juega siempre. */
  conTeclado: boolean | null;
  /** Online, el que juega con el teclado es el único que mira esta compu. `null`, si no hay celulares. */
  privada: boolean | null;
  /** Cómo le dicen al del teclado cuando hay otras compus, y con quién juega; vacío, el que quede libre. */
  compu: { nombre: string; personaje: string };
  miran: readonly Miron[];
  /** Los que tocan, y por cuál van. */
  lista: readonly IdMini[];
  ronda: number;
  mini: IdMini | null;
  participantes: readonly Participante[];
  /** La ficha de cada participante, con otra ropa si el personaje se repite. */
  fichas: readonly Ficha[];
  /** El motor la cambia en el lugar: para enterarse, mirar `cuadro`. */
  partida: Partida | null;
  cuadro: number;
  /** Cambia con cada mini juego: la escena arranca de cero. */
  numero: number;
  listos: readonly string[];
  /** La cinemática de este mini juego, y cuánto va (s). */
  guion: readonly Toma[];
  va: number;
  /** Donde se camina en la sala y en el podio. */
  patio: Patio;
  /** Los puestos con los que se armó el podio, en el orden de `participantes`. */
  puestos: readonly number[];
  /** La foto del podio, cuando se sacó. */
  foto: string | null;
  /** Cuando quedan pocas, el que va último elige cuál de las que faltan es la del final. */
  eleccion: { quien: string; opciones: readonly IdMini[] } | null;
  /** Lo que falta para seguir solo (s). */
  falta: number;
  pausado: boolean;
  /** Lo que sumó cada participante recién, y el total de todos por `id`. */
  sumaron: readonly number[];
  totales: Readonly<Record<string, number>>;
  /** Lo último que pasó, para la escena; `id` crece. */
  sucesos: readonly { id: number; s: Suceso }[];

  abrir: () => Promise<void>;
  cerrar: () => void;
  renovar: () => Promise<void>;
  elegir: (que: Partial<Pick<EstadoDeMinis, 'cpu' | 'conTeclado' | 'privada' | 'compu'>>) => void;
  /** Abre o cierra la pantalla donde se eligen los mini juegos. */
  elegirJuegos: (si: boolean) => void;
  /** Cuántas rondas de uno; con 0 se saca. */
  poner: (id: IdMini, veces: number) => void;
  /** Todos, ninguno o unos pocos sorteados. */
  ponerTodos: (cuales: 'todos' | 'ninguno' | 'sorteo') => void;
  empezar: () => void;
  /** Lo que sigue en las instrucciones, los puntos y el podio. */
  seguir: () => void;
  volverALaSala: () => void;
  /** La escena sacó la foto del podio. */
  guardarFoto: (url: string) => void;
  elegirUltima: (id: IdMini) => void;
  /** Un botón de la sala o del podio: `empujar`, o `emote:` y cuál de los suyos. */
  gesto: (quien: string, que: string) => void;
  /** Lo que en el celular se dibuja, se escribe o se vota, desde esta compu. */
  tocar: (m: DelCelular) => void;
  pausar: (si?: boolean) => void;
  /** Pasa el tiempo: `ticks` del motor y `dt` segundos de reloj. */
  pasar: (ticks: number, dt: number) => readonly Suceso[];
}

let mesa: Mesa | null = null;
const emisor = crearEmisor();
/** Lo que apretó cada uno en el último tick, y lo que pasó desde el último cuadro: para las otras compus. */
let entradas: readonly Entrada[] = [];
let pasados: [number, Suceso][] = [];

/** En una compu invitada, el tiempo y lo que se toca van por acá. */
export interface Remoto {
  pasar: (ticks: number, dt: number) => readonly Suceso[];
  enviar: (m: DelCelular) => void;
  /** Esc: allá no se pausa, se abre un menú acá. */
  menu: (si?: boolean) => void;
  dejar: () => void;
}
let remoto: Remoto | null = null;
export const enchufar = (r: Remoto | null): void => {
  remoto = r;
};
/** Si se cierra mientras se abre, la que llega tarde no se usa. */
let apertura = 0;
let correlativo = 0;
/** Los que ya se explicaron en esta sala: la segunda vez, la cinemática es corta. */
const explicados = new Set<IdMini>();
const MAX_SUCESOS = 60;

const DE_CERO = {
  eligiendo: false,
  lista: [] as readonly IdMini[],
  ronda: 0,
  mini: null,
  participantes: [] as readonly Participante[],
  fichas: [] as readonly Ficha[],
  partida: null,
  listos: [] as readonly string[],
  guion: [] as readonly Toma[],
  va: 0,
  puestos: [] as readonly number[],
  foto: null,
  eleccion: null,
  falta: 0,
  pausado: false,
  sumaron: [] as readonly number[],
  totales: {} as Readonly<Record<string, number>>,
  sucesos: [] as readonly { id: number; s: Suceso }[],
};

export const nombreDe = (j: Pick<Jugador, 'nombre' | 'personaje'>): string =>
  j.nombre || (obtenerPersonaje(j.personaje)?.nombre ?? 'Alguien');

/** El que maneja los menús desde su celular: el primero que entró y sigue conectado. Con otra compu, no. */
export const jefeDe = (jugadores: readonly Jugador[]): string | null =>
  jugadores.find((j) => estaConLoSuyo(j) && !j.pantalla)?.id ?? null;

/** Con su celular o con su compu: tiene dónde ver algo sin que lo vean los demás. */
const estaConLoSuyo = (j: Jugador): boolean => j.conectado && !j.seFue && j.id !== COMPU;

type Quienes = Pick<EstadoDeMinis, 'jugadores' | 'miran' | 'conTeclado' | 'privada'>;
/** Hay otras compus en la sala. */
export const enLinea = (s: Pick<Quienes, 'jugadores' | 'miran'>): boolean =>
  s.miran.length > 0 || s.jugadores.some((j) => j.pantalla);
/** En esta compu juega uno con el teclado. */
export const juegaElTeclado = (s: Pick<Quienes, 'jugadores' | 'conTeclado'>): boolean =>
  !s.jugadores.some(estaConLoSuyo) || (s.conTeclado ?? jefeDe(s.jugadores) === null);
/** Y a esta pantalla la mira solo él: puede ver acá lo que los demás ven en su celular. */
export const compuPrivada = (s: Quienes): boolean =>
  enLinea(s) && juegaElTeclado(s) && (s.privada ?? jefeDe(s.jugadores) === null);
/** Los que pueden dibujar y mentir. */
export const conSecreto = (s: Quienes): number =>
  s.jugadores.filter(estaConLoSuyo).length + (compuPrivada(s) ? 1 : 0);

/**
 * Por qué no se puede empezar, o `null`. Con uno solo, o sin celulares, se juega igual: con el teclado y contra
 * la CPU. Lo que no se puede es sacar todos, o dejar solo los que piden más celulares de los que hay.
 */
export function impedimento(s: Quienes & Pick<EstadoDeMinis, 'veces'>): string | null {
  const gente = conSecreto(s);
  if (rondasDe(s.veces, gente) > 0) return null;
  const pedido = TODOS.find((id) => s.veces[id] > 0);
  return pedido
    ? `Para «${miniDe(pedido).nombre}» hacen falta ${miniDe(pedido).min} celulares`
    : 'Dejá por lo menos un juego';
}

/** La última ronda vale doble: hasta el final cualquiera puede ganar. */
export const esLaUltima = (s: Pick<EstadoDeMinis, 'ronda' | 'lista'>): boolean =>
  s.lista.length > 1 && s.ronda === s.lista.length - 1;

/**
 * Los que juegan: los conectados y, si se puede, la CPU hasta completar. Sin CPU, solo celulares y compus; con
 * `privada`, también esta.
 */
export function armarParticipantes(
  jugadores: readonly Jugador[],
  cpu: number,
  id: IdMini,
  privada = false,
): Participante[] {
  const { conCpu, max } = miniDe(id);
  const lista: Participante[] = jugadores
    .filter((j) => estaConLoSuyo(j) || ((conCpu || privada) && j.id === COMPU))
    .map((j) => ({ ...elegirDe(j), nombre: nombreDe(j), cpu: false }));
  if (!conCpu) return lista;
  const pedidos = lista.length < 2 && cpu < 2 ? SOLO : cpu;
  const hasta = Math.min(Math.max(pedidos, lista.length), max);
  for (let k = 1; lista.length < hasta; k++) {
    const usos = (p: string) => lista.filter((x) => x.personaje === p).length;
    const menos = Math.min(...personajesJugables.map((f) => usos(f.id)));
    const ficha = personajesJugables.find((f) => usos(f.id) === menos)!;
    const color = COLORES.find((c) => !lista.some((x) => x.color === c)) ?? COLORES[0];
    lista.push({ id: `cpu-${k}`, cpu: true, nombre: `CPU ${k}`, personaje: ficha.id, color });
  }
  return lista;
}
const elegirDe = ({ id, personaje, color }: Jugador) => ({ id, personaje, color });

const azar = () => Math.floor(Math.random() * 2 ** 31);

export const useMinis = create<EstadoDeMinis>((set, get) => {
  const cambiarJugador = (id: string, que: Partial<Jugador>) =>
    set((s) => ({ jugadores: s.jugadores.map((j) => (j.id === id ? { ...j, ...que } : j)) }));

  /** Una compu que solo muestra. Son tantas como jugadores, para no ahogar a la que manda. */
  const alMirar = (id: string, nombre: string): boolean => {
    const { miran, jugadores } = get();
    const otros = miran.filter((m) => m.id !== id);
    if (otros.length + jugadores.filter((j) => j.pantalla).length >= MAX_JUGADORES) return false;
    set({ miran: [...otros, { id, nombre, conectado: false, desde: performance.now() }] });
    return true;
  };

  /** En la sala, y es la de esta compu. */
  const enSuSala = (): boolean => get().fase === 'sala' && !remoto;

  const alEntrar = (id: string, p: PerfilDeMesa): boolean => {
    emisor.olvidar(id);
    if (p.pantalla === 'mira') {
      if (!alMirar(id, p.nombre)) return false;
      queueMicrotask(() => mesa?.enviar(id, { t: 'bienvenida', personajes: [] }));
      return true;
    }
    const { jugadores } = get();
    const personaje = obtenerPersonaje(p.personaje)?.jugable === false ? '' : p.personaje;
    const valido = personajesJugables.some((f) => f.id === personaje);
    const ya = jugadores.find((j) => j.id === id);
    if (ya) cambiarJugador(id, { seFue: false });
    else {
      // Lleno, el lugar de uno que se cayó se puede usar mientras no se esté jugando.
      let quedan = jugadores;
      if (quedan.length >= MAX_JUGADORES && ['sala', 'podio'].includes(get().fase)) {
        const caido = quedan.find((j) => !j.conectado);
        quedan = quedan.filter((j) => j !== caido);
      }
      if (quedan.length >= MAX_JUGADORES) return false;
      const usos = (x: string) => quedan.filter((j) => j.personaje === x).length;
      const libre = [...personajesJugables].sort((a, b) => usos(a.id) - usos(b.id))[0]!.id;
      const nuevo: Jugador = {
        id,
        nombre: p.nombre,
        personaje: valido ? personaje : libre,
        color: COLORES.find((c) => !quedan.some((j) => j.color === c))!,
        conectado: false,
        desde: performance.now(),
        seFue: false,
        ...(p.pantalla && { pantalla: true }),
      };
      set({ jugadores: [...quedan, nuevo] });
    }
    // La mesa todavía no sabe quién es: se le habla recién cuando termina de anotarlo.
    queueMicrotask(() => {
      enviadas.delete(id);
      mesa?.enviar(id, {
        t: 'bienvenida',
        personajes: personajesJugables.map((f) => ({
          id: f.id,
          nombre: f.nombre,
          color: f.colores.acento ?? '#ffc83a',
        })),
      });
      mandarVistas();
    });
    return true;
  };

  const alMensaje = (id: string, m: DeCelular): void => {
    const s = get();
    if (m.t === 'chau') set({ miran: s.miran.filter((x) => x.id !== id) });
    const jugador = s.jugadores.find((j) => j.id === id);
    if (!jugador) return;
    if (m.t === 'chau') {
      if (s.fase === 'sala' || s.fase === 'podio')
        set({ jugadores: s.jugadores.filter((j) => j.id !== id) });
      else cambiarJugador(id, { seFue: true });
    } else if (m.t === 'perfil') {
      const vale = personajesJugables.some((f) => f.id === m.personaje);
      cambiarJugador(id, { nombre: m.nombre, ...(vale ? { personaje: m.personaje } : {}) });
    } else if (m.t !== 'hola') {
      if (s.fase === 'juego' && s.mini && s.partida && !s.pausado) {
        const i = s.participantes.findIndex((p) => p.id === id);
        if (i >= 0) miniDe(s.mini).alCelular?.(s.partida, i, m);
      } else if (m.t === 'accion') accion(id, m.id);
    }
  };

  /** Los botones de los menús, desde el celular. */
  const accion = (quien: string, que: string): void => {
    const s = get();
    if (que === 'listo' && s.fase === 'previa') {
      if (!s.listos.includes(quien)) set({ listos: [...s.listos, quien] });
      return;
    }
    if (que === 'empujar' || que.startsWith('emote:')) return s.gesto(quien, que);
    if (que.startsWith('elige:') && s.eleccion?.quien === quien)
      return s.elegirUltima(que.slice(6) as IdMini);
    if (jefeDe(s.jugadores) !== quien) return;
    const proximo = <T>(lista: readonly T[], actual: T): T =>
      lista[(lista.indexOf(actual) + 1) % lista.length]!;
    if (que.startsWith('elige:')) return;
    if (s.pausado) {
      if (que === 'seguir') s.pausar(false);
      else if (que === 'sala') s.volverALaSala();
    } else if (s.fase === 'sala') {
      const [orden, id] = que.split(':') as [string, IdMini | undefined];
      if (id && TODOS.includes(id)) {
        const n = s.veces[id];
        if (orden === 'mas') s.poner(id, n + 1);
        else if (orden === 'menos') s.poner(id, n - 1);
        else if (orden === 'sacar') s.poner(id, n > 0 ? 0 : 1);
      } else if (que === 'juegos' || que === 'volver') s.elegirJuegos(que === 'juegos');
      else if (que === 'empezar') s.empezar();
      else if (que === 'todos' || que === 'ninguno' || que === 'sorteo') s.ponerTodos(que);
      else if (que === 'cpu') s.elegir({ cpu: proximo<number>(CPU, s.cpu) });
    } else if (que === 'seguir') s.seguir();
  };

  /** Un cuadro más, con lo que pasó, para la escena. */
  const anotar = (nuevos: readonly Suceso[]): void => {
    set((e) => ({ cuadro: e.cuadro + 1 }));
    if (nuevos.length) sumarSucesos(nuevos);
  };

  /** Arma el mini juego que toca y muestra las instrucciones; la escena ya se carga atrás. */
  const preparar = (ronda: number): void => {
    const s = get();
    const jugadores = s.jugadores.filter((j) => !j.seFue);
    let mini = s.lista[ronda]!;
    const gente = conSecreto({ ...s, jugadores });
    // Se fueron varios y ese ya no se puede: va otro.
    if (faltanPara(mini, gente) > 0)
      mini = (armarLista(s.veces, gente, azar())[0] ?? armarLista(UNA_DE_CADA, gente, azar())[0])!;
    const participantes = armarParticipantes(jugadores, s.cpu, mini, compuPrivada(s));
    if (participantes.length < 2) return get().volverALaSala();
    const yaSalio = explicados.has(mini);
    explicados.add(mini);
    const aviso = ronda > 0 && ronda === s.lista.length - 1 ? '¡Última ronda, vale doble!' : '';
    const guion = armarGuion(miniDe(mini), participantes, yaSalio, aviso);
    set({
      jugadores,
      fase: 'previa',
      ronda,
      mini,
      participantes,
      fichas: vestir([participantes.map((p) => obtenerPersonaje(p.personaje)!), []])[0],
      partida: miniDe(mini).crear(participantes.length, azar()),
      numero: s.numero + 1,
      cuadro: 0,
      listos: [],
      guion,
      va: 0,
      falta: largoDe(guion) + ESPERAS.previa,
      puestos: [],
      eleccion: null,
      sumaron: [],
      sucesos: [],
      pausado: false,
    });
  };

  /** Suma al que juega con el teclado, si lo pidieron o si no hay nadie más. */
  const sentarALaCompu = (): void => {
    const { jugadores, compu: quiere } = get();
    if (jugadores.length >= MAX_JUGADORES || !juegaElTeclado(get())) return;
    const deOtraCompu = enLinea(get());
    const usos = (x: string) => jugadores.filter((j) => j.personaje === x).length;
    const libre = [...personajesJugables].sort((a, b) => usos(a.id) - usos(b.id))[0]!;
    const compu: Jugador = {
      id: COMPU,
      // Desde otra casa, «Teclado» no dice nada: va su nombre o, si no puso, el del personaje.
      nombre: deOtraCompu ? quiere.nombre : 'Teclado',
      personaje: personajesJugables.some((f) => f.id === quiere.personaje)
        ? quiere.personaje
        : libre.id,
      color: COLORES.find((c) => !jugadores.some((j) => j.color === c))!,
      conectado: true,
      desde: 0,
      seFue: false,
    };
    set({ jugadores: [...jugadores, compu] });
  };

  /** Suma los puntos y los muestra. Después de la última ronda, va el podio de toda la reunión. */
  const puntuar = (): void => {
    const s = get();
    const { partida, participantes, totales } = s;
    // Una sola ronda no vale doble, pero también es la última.
    const ultima = s.ronda >= s.lista.length - 1;
    const sumaron = puntosDe(partida!.puestos!).map((p) => p * (esLaUltima(s) ? 2 : 1));
    const nuevos = { ...totales };
    participantes.forEach((p, i) => (nuevos[p.id] = (nuevos[p.id] ?? 0) + sumaron[i]!));
    if (!ultima) {
      set({ sumaron, totales: nuevos, puestos: partida!.puestos! });
      return mostrarPuntos();
    }
    const ids = participantes.map((p) => p.id);
    const tabla = tablaGeneral(nuevos, ids);
    const puestos = ids.map((id) => tabla.find((r) => r.id === id)!.puesto);
    set({
      fase: 'festejo',
      sumaron,
      totales: nuevos,
      puestos,
      patio: armarPodio(ids, puestos, azar()),
      sucesos: [],
      falta: ESPERAS.festejo,
    });
    mesa?.olvidarToques();
    teclado.olvidarToques();
  };

  /** La tabla y, cuando quedan pocas, el que va último elige cuál es la del final, que vale doble. */
  const mostrarPuntos = (): void => {
    const s = get();
    set({ fase: 'puntos', falta: ESPERAS.puntos });
    const quedan = s.lista.slice(s.ronda + 1);
    if (quedan.length !== Math.min(OPCIONES, s.lista.length - 1)) return;
    const conectados = conSecreto(s);
    const opciones = [...new Set(quedan)].filter((id) => faltanPara(id, conectados) === 0);
    if (opciones.length < 2) return;
    const gente = s.participantes.filter(
      (p) =>
        p.id === COMPU ||
        (!p.cpu && s.jugadores.some((j) => j.id === p.id && j.conectado && !j.seFue)),
    );
    const tabla = tablaGeneral(
      s.totales,
      gente.map((p) => p.id),
    );
    const ultimo = tabla.at(-1);
    if (!ultimo || (gente.length > 1 && ultimo.puntos === tabla[0]!.puntos)) return;
    set({ eleccion: { quien: ultimo.id, opciones }, falta: ESPERAS.puntos + 6 });
  };

  const juntar = (p: { tick: number; sucesos: readonly Suceso[] }, nuevos: Suceso[]): void => {
    for (const x of p.sucesos) {
      nuevos.push(x);
      pasados.push([p.tick, x]);
    }
  };
  /** Pasa el tiempo en la compu que armó la sala. */
  const pasarAca = (ticks: number, dt: number): readonly Suceso[] => {
    const s = get();
    const nuevos: Suceso[] = [];
    if (s.fase === 'sala' || s.fase === 'podio') {
      const ahora = performance.now();
      const quedan = s.jugadores.filter((j) => j.conectado || ahora - j.desde < PACIENCIA);
      if (quedan.length < s.jugadores.length) set({ jugadores: quedan });
      const miran = s.miran.filter((m) => m.conectado || ahora - m.desde < PACIENCIA);
      if (miran.length < s.miran.length) set({ miran });
    }
    if (s.pausado) return nuevos;
    const enPatio = s.fase === 'sala' || s.fase === 'festejo';
    if (enPatio) {
      // El patio cambia en el lugar, como las partidas.
      const p = s.patio;
      if (s.fase === 'sala')
        sincronizar(
          p,
          s.jugadores.map((j) => j.id),
        );
      const ganador = Math.max(0, s.puestos.indexOf(1));
      for (let k = 0; k < ticks; k++) {
        entradas = p.gente.map((c, i) =>
          c.id.startsWith('cpu-')
            ? pilotearPodio(p, i, ganador)
            : c.id === COMPU
              ? teclado.leer()
              : (mesa?.leer(c.id) ?? QUIETO),
        );
        avanzarPatio(p, entradas);
        juntar(p, nuevos);
        s.participantes.forEach((x, i) => {
          const cual = x.cpu ? emoteDeCpu(p, i, emotesDe(x.personaje).length) : null;
          if (cual !== null) pedirEmote(p, x.id, cual);
        });
      }
      for (const x of nuevos) vibrar(x, s.fase === 'sala' ? s.jugadores : s.participantes);
      // En la sala, el menú no se vuelve a dibujar en cada cuadro porque alguien camine.
      if (s.fase === 'sala') {
        if (nuevos.length) anotar(nuevos);
        return nuevos;
      }
      anotar(nuevos);
      const falta = s.falta - dt;
      set({ falta });
      // La foto la saca la escena; si no puede (sin 3D), se sigue sin foto.
      if (falta < -1.2) set({ fase: 'podio', falta: 0 });
      return nuevos;
    }
    if (s.fase === 'juego' && s.partida && s.mini) {
      const m = miniDe(s.mini);
      const p = s.partida;
      for (let k = 0; k < ticks; k++) {
        entradas = s.participantes.map((x, i) =>
          x.cpu ? m.pilotear(p, i) : x.id === COMPU ? teclado.leer() : (mesa?.leer(x.id) ?? QUIETO),
        );
        m.avanzar(p, entradas);
        juntar(p, nuevos);
      }
      anotar(nuevos);
      for (const x of nuevos) vibrar(x, s.participantes);
      if (p.fase === 'fin') {
        const falta = s.falta - dt;
        if (falta <= 0) puntuar();
        else set({ falta });
      } else if (
        !s.jugadores.some((j) => j.conectado && s.participantes.some((x) => x.id === j.id))
      )
        // Se quedaron todos sin celular: se los espera.
        set({ pausado: true });
    } else if (s.fase === 'previa' || s.fase === 'puntos') {
      const falta = s.falta - dt;
      const conectados = s.participantes.filter(
        (p) => !p.cpu && p.id !== COMPU && s.jugadores.find((j) => j.id === p.id)?.conectado,
      );
      const todos =
        s.fase === 'previa' &&
        conectados.length > 0 &&
        conectados.every((p) => s.listos.includes(p.id));
      if (falta <= 0 || todos) get().seguir();
      else set({ falta, va: s.va + dt });
    }
    return nuevos;
  };

  return {
    yo: COMPU,
    invitado: false,
    fase: 'abriendo',
    error: null,
    codigo: '',
    jugadores: [],
    veces: UNA_DE_CADA,
    cpu: 0,
    conTeclado: null,
    privada: null,
    compu: { nombre: '', personaje: '' },
    miran: [],
    cuadro: 0,
    numero: 0,
    patio: patioVacio(),
    ...DE_CERO,

    abrir: async () => {
      const mia = ++apertura;
      explicados.clear();
      set({
        ...DE_CERO,
        patio: patioVacio(),
        yo: COMPU,
        invitado: false,
        fase: 'abriendo',
        error: null,
        codigo: '',
        jugadores: [],
        miran: [],
      });
      try {
        const nueva = await tomarMesa(SERVIDOR, VERSION, {
          alEntrar,
          alMensaje,
          alCambiar: (id, conectado) => {
            const desde = performance.now();
            cambiarJugador(id, { conectado, desde });
            const miran = get().miran.map((m) => (m.id === id ? { ...m, conectado, desde } : m));
            if (miran.length) set({ miran });
          },
          conPantallas: true,
        });
        if (mia !== apertura) return nueva.cerrar();
        mesa = nueva;
        set({ fase: 'sala', codigo: nueva.codigo });
      } catch (e) {
        if (mia !== apertura) return;
        set({ error: e instanceof ErrorDeSala ? e.message : 'No se pudo abrir la sala.' });
      }
    },
    cerrar: () => {
      apertura++;
      remoto?.dejar();
      mesa?.cerrar();
      mesa = null;
      enviadas.clear();
      set({ ...DE_CERO, fase: 'abriendo', codigo: '', jugadores: [], miran: [], error: null });
    },
    renovar: async () => {
      try {
        await mesa?.renovar();
        if (mesa) set({ codigo: mesa.codigo, error: null });
      } catch (e) {
        set({ error: e instanceof ErrorDeSala ? e.message : 'No se pudo cambiar el código.' });
      }
    },
    elegir: (que) => enSuSala() && set(que),
    elegirJuegos: (si) => enSuSala() && set({ eligiendo: si }),
    poner: (id, veces) =>
      enSuSala() &&
      set((s) => ({ veces: { ...s.veces, [id]: Math.min(MAX_VECES, Math.max(0, veces)) } })),
    ponerTodos: (cuales) => {
      if (!enSuSala()) return;
      const gente = conSecreto(get());
      set({
        veces:
          cuales === 'todos' ? UNA_DE_CADA : cuales === 'ninguno' ? NINGUNA : alAzar(gente, azar()),
      });
    },
    empezar: () => {
      const s = get();
      if (!enSuSala() || impedimento(s)) return;
      sentarALaCompu();
      const gente = conSecreto(s);
      set({
        eligiendo: false,
        lista: armarLista(s.veces, gente, azar()),
        totales: {},
        foto: null,
      });
      preparar(0);
    },
    seguir: () => {
      const s = get();
      // El invitado avisa que está listo; lo demás lo maneja el que armó la sala.
      if (remoto) return s.fase === 'previa' ? remoto.enviar({ t: 'accion', id: 'listo' }) : void 0;
      if (s.fase === 'previa') {
        mesa?.olvidarToques();
        teclado.olvidarToques();
        set({ fase: 'juego', falta: ESPERAS.ganador });
      } else if (s.fase === 'festejo') {
        // Apurado: la foto se saca ya.
        set({ falta: Math.min(s.falta, 0.05) });
      } else if (s.fase === 'puntos') {
        preparar(s.ronda + 1);
      } else if (s.fase === 'podio') s.volverALaSala();
    },
    volverALaSala: () =>
      !remoto &&
      set((s) => ({
        ...DE_CERO,
        patio: patioVacio(),
        fase: 'sala',
        // La próxima se vuelve a ver si hace falta el teclado.
        jugadores: s.jugadores.filter((j) => !j.seFue && j.id !== COMPU),
      })),
    guardarFoto: (url) => {
      const s = get();
      if (s.fase !== 'festejo') return;
      // Cada compu saca la suya. En la del invitado, la tabla llega cuando pasa el que manda.
      set(remoto ? { foto: url } : { foto: url, fase: 'podio', falta: 0 });
    },
    gesto: (quien, que) => {
      const s = get();
      if (remoto) return remoto.enviar({ t: 'accion', id: que });
      if (s.pausado || (s.fase !== 'sala' && s.fase !== 'festejo')) return;
      if (que === 'empujar') return pedirEmpujon(s.patio, quien);
      const cual = Number(que.slice('emote:'.length));
      const personaje =
        s.participantes.find((p) => p.id === quien)?.personaje ??
        s.jugadores.find((j) => j.id === quien)?.personaje;
      if (personaje && emotesDe(personaje)[cual]) pedirEmote(s.patio, quien, cual);
    },
    tocar: (m) => (remoto ? remoto.enviar(m) : alMensaje(COMPU, m)),
    elegirUltima: (id) => {
      const s = get();
      if (remoto) return remoto.enviar({ t: 'accion', id: `elige:${id}` });
      if (s.fase !== 'puntos' || !s.eleccion?.opciones.includes(id)) return;
      set({
        lista: dejarAlFinal(s.lista, s.ronda + 1, id),
        eleccion: null,
        falta: 1.2,
      });
    },
    pausar: (si) =>
      remoto
        ? remoto.menu(si)
        : set((s) => ({
            pausado:
              ['previa', 'juego', 'festejo', 'puntos'].includes(s.fase) && (si ?? !s.pausado),
          })),
    pasar: (ticks, dt) => {
      if (remoto) return remoto.pasar(ticks, dt);
      const nuevos = pasarAca(ticks, dt);
      if (mesa) emisor.pasar(mesa, get(), ticks, pasados, entradas);
      pasados = [];
      return nuevos;
    },
  };
});

export const sumarSucesos = (nuevos: readonly Suceso[]): void =>
  useMinis.setState((e) => ({
    sucesos: [...e.sucesos, ...nuevos.map((x) => ({ id: ++correlativo, s: x }))].slice(
      -MAX_SUCESOS,
    ),
  }));

const VIBRA: Partial<Record<Suceso['que'], number>> = {
  golpe: 90,
  cae: 260,
  explota: 400,
  atrapado: 260,
  pasa: 160,
  turno: 160,
  llega: 120,
  acierto: 40,
  vuelca: 30,
};
function vibrar(s: Suceso, participantes: readonly { id: string }[]): void {
  const ms = VIBRA[s.que];
  const p = s.quien === undefined ? undefined : participantes[s.quien];
  if (ms && p) mesa?.enviar(p.id, { t: 'vibrar', ms });
}

// ---------- Lo que ve cada celular ----------

/** Lo último que se le mandó a cada uno, para no repetir. */
const enviadas = new Map<string, string>();

export function mandarVistas(): void {
  if (!mesa) return;
  const s = useMinis.getState();
  for (const j of s.jugadores) {
    // A las otras compus les llega todo por otro lado.
    if (j.id === COMPU || j.pantalla) continue;
    if (!j.conectado) {
      enviadas.delete(j.id);
      continue;
    }
    const vista: Vista = vistaDe(s, j);
    const texto = JSON.stringify(vista);
    if (enviadas.get(j.id) === texto) continue;
    enviadas.set(j.id, texto);
    mesa?.enviar(j.id, { t: 'vista', vista });
  }
}
