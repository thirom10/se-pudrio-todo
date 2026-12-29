/**
 * La reunión: quiénes están con su celular, a qué se juega y cómo van. Corre todo en la pantalla; los
 * celulares muestran la `Vista` que se les arma acá (`vistas.ts`).
 */
import { create } from 'zustand';
import { obtenerPersonaje, personajesJugables } from '../characters/registro';
import type { Ficha } from '../characters/ficha';
import { SERVIDOR, VERSION } from '../online/config';
import { ErrorDeSala } from '../online/sala';
import { vestir } from '../ui/flujo';
import { abrirMesa } from './conexion/mesa';
import type { Mesa } from './conexion/mesa';
import { MAX_JUGADORES } from './conexion/mensajes';
import type { DeCelular, Vista } from './conexion/mensajes';
import { TODOS, miniDe } from './juegos/registro';
import type { IdMini } from './juegos/registro';
import { QUIETO } from './mando';
import { puntosDe, sortear } from './motor/comun';
import type { Partida, Suceso } from './motor/tipos';
import { vistaDe } from './vistas';

export type Fase = 'abriendo' | 'sala' | 'previa' | 'juego' | 'puntos' | 'podio';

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
export type Cual = 'mezcla' | IdMini;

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
export const RONDAS = [3, 5, 8] as const;
export const CPU = [0, 4, 6, 8] as const;

/** Lo que se esperan como mucho las instrucciones y los puntos, y el festejo del final (s). */
export const ESPERAS = { previa: 25, puntos: 9, festejo: 2.6 };
/** En la sala, al que se cortó se lo espera esto antes de sacarlo (ms). */
const PACIENCIA = 20_000;

interface EstadoDeMinis {
  fase: Fase;
  /** Por qué no se pudo abrir la sala. */
  error: string | null;
  codigo: string;
  jugadores: readonly Jugador[];
  cual: Cual;
  rondas: number;
  /** Hasta cuántos se completa con la CPU. */
  cpu: number;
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
  elegir: (que: Partial<Pick<EstadoDeMinis, 'cual' | 'rondas' | 'cpu'>>) => void;
  empezar: () => void;
  /** Lo que sigue en las instrucciones, los puntos y el podio. */
  seguir: () => void;
  volverALaSala: () => void;
  pausar: (si?: boolean) => void;
  sacar: (id: string) => void;
  /** Pasa el tiempo: `ticks` del motor y `dt` segundos de reloj. */
  pasar: (ticks: number, dt: number) => readonly Suceso[];
}

let mesa: Mesa | null = null;
/** Si se cierra mientras se abre, la que llega tarde no se usa. */
let apertura = 0;
let correlativo = 0;
const MAX_SUCESOS = 60;

const DE_CERO = {
  lista: [] as readonly IdMini[],
  ronda: 0,
  mini: null,
  participantes: [] as readonly Participante[],
  fichas: [] as readonly Ficha[],
  partida: null,
  listos: [] as readonly string[],
  falta: 0,
  pausado: false,
  sumaron: [] as readonly number[],
  totales: {} as Readonly<Record<string, number>>,
  sucesos: [] as readonly { id: number; s: Suceso }[],
};

export const nombreDe = (j: Pick<Jugador, 'nombre' | 'personaje'>): string =>
  j.nombre || (obtenerPersonaje(j.personaje)?.nombre ?? 'Alguien');

/** El que maneja los menús desde su celular: el primero que entró y sigue conectado. */
export const jefeDe = (jugadores: readonly Jugador[]): string | null =>
  jugadores.find((j) => j.conectado && !j.seFue)?.id ?? null;

/** Por qué no se puede empezar, o `null`. */
export function impedimento(s: Pick<EstadoDeMinis, 'jugadores' | 'cual' | 'cpu'>): string | null {
  const gente = s.jugadores.filter((j) => j.conectado).length;
  if (gente === 0) return 'Escaneen el QR para entrar';
  if (s.cual !== 'mezcla' && !miniDe(s.cual).conCpu && gente < miniDe(s.cual).min)
    return `Para «${miniDe(s.cual).nombre}» hacen falta ${miniDe(s.cual).min} celulares`;
  if (gente < 2 && s.cpu < 2) return 'Falta uno más, o completen con la CPU';
  return null;
}

/** Los mini juegos que tocan: sin repetir hasta que salieron todos los que se pueden. */
export function armarLista(cual: Cual, rondas: number, gente: number, semilla: number): IdMini[] {
  if (cual !== 'mezcla') return Array.from({ length: rondas }, () => cual);
  const azar = { azar: semilla };
  const sirven = TODOS.filter((id) => miniDe(id).conCpu || gente >= miniDe(id).min);
  const lista: IdMini[] = [];
  while (lista.length < rondas) {
    const mazo = [...sirven];
    while (mazo.length > 0 && lista.length < rondas) {
      const [id] = mazo.splice(Math.floor(sortear(azar) * mazo.length), 1);
      // Al dar la vuelta, que no salga dos veces seguidas el mismo.
      if (id === lista.at(-1) && mazo.length > 0) mazo.push(id!);
      else lista.push(id!);
    }
  }
  return lista;
}

/** Los que juegan: los celulares conectados y, si se puede, la CPU hasta completar. */
export function armarParticipantes(
  jugadores: readonly Jugador[],
  cpu: number,
  id: IdMini,
): Participante[] {
  const lista: Participante[] = jugadores
    .filter((j) => j.conectado && !j.seFue)
    .map((j) => ({ ...elegirDe(j), nombre: nombreDe(j), cpu: false }));
  if (!miniDe(id).conCpu) return lista;
  const hasta = Math.min(Math.max(cpu, lista.length), miniDe(id).max);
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

  const alEntrar = (id: string, p: { nombre: string; personaje: string }): boolean => {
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
    if (jefeDe(s.jugadores) !== quien) return;
    const proximo = <T>(lista: readonly T[], actual: T): T =>
      lista[(lista.indexOf(actual) + 1) % lista.length]!;
    if (s.pausado) {
      if (que === 'seguir') s.pausar(false);
      else if (que === 'sala') s.volverALaSala();
    } else if (s.fase === 'sala') {
      if (que === 'empezar') s.empezar();
      else if (que === 'cual') s.elegir({ cual: proximo<Cual>(['mezcla', ...TODOS], s.cual) });
      else if (que === 'rondas') s.elegir({ rondas: proximo<number>(RONDAS, s.rondas) });
      else if (que === 'cpu') s.elegir({ cpu: proximo<number>(CPU, s.cpu) });
    } else if (que === 'seguir') s.seguir();
  };

  /** Arma el mini juego que toca y muestra las instrucciones; la escena ya se carga atrás. */
  const preparar = (ronda: number): void => {
    const s = get();
    const jugadores = s.jugadores.filter((j) => !j.seFue);
    let mini = s.lista[ronda]!;
    const gente = jugadores.filter((j) => j.conectado).length;
    // Se fueron varios y ese ya no se puede: va otro.
    if (!miniDe(mini).conCpu && gente < miniDe(mini).min)
      mini = armarLista('mezcla', 1, gente, azar())[0]!;
    const participantes = armarParticipantes(jugadores, s.cpu, mini);
    if (participantes.length < 2) return get().volverALaSala();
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
      falta: ESPERAS.previa,
      sumaron: [],
      sucesos: [],
      pausado: false,
    });
  };

  const puntuar = (): void => {
    const { partida, participantes, totales } = get();
    const sumaron = puntosDe(partida!.puestos!);
    const nuevos = { ...totales };
    participantes.forEach((p, i) => (nuevos[p.id] = (nuevos[p.id] ?? 0) + sumaron[i]!));
    set({ fase: 'puntos', sumaron, totales: nuevos, falta: ESPERAS.puntos });
  };

  return {
    fase: 'abriendo',
    error: null,
    codigo: '',
    jugadores: [],
    cual: 'mezcla',
    rondas: 5,
    cpu: 0,
    cuadro: 0,
    numero: 0,
    ...DE_CERO,

    abrir: async () => {
      const mia = ++apertura;
      set({ ...DE_CERO, fase: 'abriendo', error: null, codigo: '', jugadores: [] });
      try {
        const nueva = await abrirMesa(SERVIDOR, VERSION, {
          alEntrar,
          alMensaje,
          alCambiar: (id, conectado) => cambiarJugador(id, { conectado, desde: performance.now() }),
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
      mesa?.cerrar();
      mesa = null;
      enviadas.clear();
      set({ ...DE_CERO, fase: 'abriendo', codigo: '', jugadores: [], error: null });
    },
    renovar: async () => {
      try {
        await mesa?.renovar();
        if (mesa) set({ codigo: mesa.codigo, error: null });
      } catch (e) {
        set({ error: e instanceof ErrorDeSala ? e.message : 'No se pudo cambiar el código.' });
      }
    },
    elegir: (que) => get().fase === 'sala' && set(que),
    empezar: () => {
      const s = get();
      if (s.fase !== 'sala' || impedimento(s)) return;
      const gente = s.jugadores.filter((j) => j.conectado).length;
      set({ lista: armarLista(s.cual, s.rondas, gente, azar()), totales: {} });
      preparar(0);
    },
    seguir: () => {
      const s = get();
      if (s.fase === 'previa') {
        mesa?.olvidarToques();
        set({ fase: 'juego', falta: ESPERAS.festejo });
      } else if (s.fase === 'puntos') {
        if (s.ronda + 1 < s.lista.length) preparar(s.ronda + 1);
        else set({ fase: 'podio' });
      } else if (s.fase === 'podio') s.volverALaSala();
    },
    volverALaSala: () =>
      set((s) => ({
        ...DE_CERO,
        fase: 'sala',
        jugadores: s.jugadores.filter((j) => !j.seFue),
      })),
    pausar: (si) =>
      set((s) => ({
        pausado: ['previa', 'juego', 'puntos'].includes(s.fase) && (si ?? !s.pausado),
      })),
    sacar: (id) => {
      mesa?.echar(id);
      set((s) => ({ jugadores: s.jugadores.filter((j) => j.id !== id) }));
    },
    pasar: (ticks, dt) => {
      const s = get();
      const nuevos: Suceso[] = [];
      if (s.fase === 'sala' || s.fase === 'podio') {
        const ahora = performance.now();
        const quedan = s.jugadores.filter((j) => j.conectado || ahora - j.desde < PACIENCIA);
        if (quedan.length < s.jugadores.length) set({ jugadores: quedan });
      }
      if (s.pausado) return nuevos;
      if (s.fase === 'juego' && s.partida && s.mini) {
        const m = miniDe(s.mini);
        const p = s.partida;
        for (let k = 0; k < ticks; k++) {
          const entradas = s.participantes.map((x, i) =>
            x.cpu ? m.pilotear(p, i) : (mesa?.leer(x.id) ?? QUIETO),
          );
          m.avanzar(p, entradas);
          nuevos.push(...p.sucesos);
        }
        set((e) => ({
          cuadro: e.cuadro + 1,
          ...(nuevos.length
            ? {
                sucesos: [...e.sucesos, ...nuevos.map((x) => ({ id: ++correlativo, s: x }))].slice(
                  -MAX_SUCESOS,
                ),
              }
            : {}),
        }));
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
          (p) => !p.cpu && s.jugadores.find((j) => j.id === p.id)?.conectado,
        );
        const todos =
          s.fase === 'previa' &&
          conectados.length > 0 &&
          conectados.every((p) => s.listos.includes(p.id));
        if (falta <= 0 || todos) get().seguir();
        else set({ falta });
      }
      return nuevos;
    },
  };
});

const VIBRA: Partial<Record<Suceso['que'], number>> = {
  golpe: 90,
  cae: 260,
  explota: 400,
  atrapado: 260,
  pasa: 160,
  turno: 160,
  llega: 120,
  acierto: 40,
};
function vibrar(s: Suceso, participantes: readonly Participante[]): void {
  const ms = VIBRA[s.que];
  const p = s.quien === undefined ? undefined : participantes[s.quien];
  if (ms && p && !p.cpu) mesa?.enviar(p.id, { t: 'vibrar', ms });
}

// ---------- Lo que ve cada celular ----------

/** Lo último que se le mandó a cada uno, para no repetir. */
const enviadas = new Map<string, string>();

export function mandarVistas(): void {
  const s = useMinis.getState();
  for (const j of s.jugadores) {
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
