/** Estado de los tanques, compartido entre el loop, la escena 3D y las pantallas. */
import { create } from 'zustand';
import type { Ficha } from '../characters/ficha';
import { obtenerPersonaje, personajesJugables } from '../characters/registro';
import { sortear } from '../carreras/motor/azar';
import { vestir } from '../ui/flujo';
import { MAX_TANQUES } from './motor/constantes';
import { crearPartida } from './motor/partida';
import type { Dificultad, Partida, Suceso } from './motor/tipos';
import { guardarVelocidad, velocidadGuardada } from './mirada';
import type { Velocidad } from './mirada';
import type { Corrida } from './online/corrida';
import type { Persona, Puesto } from './online/mensajes';
import { rellenoDe, useLocal } from '../local/estado';
import type { Reglas } from '../local/estado';

/** `sala` es la del online, eligiendo con los demás; `final`, la tabla. */
export type Pantalla = 'entrada' | 'sala' | 'partida' | 'final';

export interface SucesoVisto {
  /** Correlativo, para que cada uno sepa qué ya procesó. */
  id: number;
  s: Suceso;
}

/** Contra la CPU: cuántos tanques en total. */
export const CANTIDADES = [2, 3, 4, 6, 8] as const;
/** Con cuántas rondas ganadas se gana. */
export const METAS = [3, 5, 10] as const;
const MAX_SUCESOS = 120;

/** El color de cada tanque, por lugar: son los mismos en el radar, las balas y los nombres. */
export const COLORES = [
  '#e6483d',
  '#3d8be6',
  '#3fbf5a',
  '#f2c230',
  '#a35ae0',
  '#f28a30',
  '#30c9c9',
  '#e65aa8',
] as const;
export const colorDe = (n: number): string => COLORES[n % COLORES.length]!;

/** Lo que ve uno de los que juegan en esta compu. */
export interface VistaDeTanque {
  /** Cuál es en `partida.tanques`. */
  yo: number;
  /** Ya sin tanque, a quién está mirando. */
  mirando: number;
  /** Mirando para atrás, y con el mapa entero abierto. */
  atras: boolean;
  mapa: boolean;
}
const vistaDe = (yo: number): VistaDeTanque => ({ yo, mirando: yo, atras: false, mapa: false });

interface EstadoDeTanques {
  pantalla: Pantalla;
  personaje: string;
  cuantos: number;
  meta: number;
  dificultad: Dificultad;
  /** El motor la cambia en el lugar: para enterarse, mirar `cuadro`. */
  partida: Partida | null;
  puestos: readonly Puesto[];
  /** La ficha de cada uno, con otra ropa si el personaje se repite. */
  fichas: readonly Ficha[];
  nombres: readonly string[];
  cuadro: number;
  /** Cuánto falta para el próximo tick, de 0 a 1. */
  alfa: number;
  /** Cuál soy en `partida.tanques`; de a varios en esta compu, el primero. */
  yo: number;
  /** Una por cada parte de la pantalla. */
  vistas: readonly VistaDeTanque[];
  /** El navegador nos dio el mouse: mueve la cámara y dispara. */
  capturado: boolean;
  velocidad: Velocidad;
  /** Online: de dónde sale la partida. `null`, se juega acá contra la CPU. */
  enLinea: Corrida | null;
  pausado: boolean;
  /** Online no hay pausa: Esc abre un menú y la partida sigue. */
  menu: boolean;
  sucesos: SucesoVisto[];
  /** Cambia con cada partida: la escena arranca de cero. */
  numero: number;
  elegir: (
    que: Partial<Pick<EstadoDeTanques, 'personaje' | 'cuantos' | 'meta' | 'dificultad'>>,
  ) => void;
  /** Contra la CPU, en esta compu. */
  jugarSolo: (semilla?: number) => void;
  /** Los que entraron en «Varios en esta compu», con la pantalla dividida. */
  jugarLocal: (semilla?: number) => void;
  /** Otra igual, con los mismos. */
  otraVez: () => void;
  arrancarOnline: (con: {
    puestos: readonly Puesto[];
    partida: Partida;
    yo: number;
    corrida: Corrida;
  }) => void;
  irALaSala: () => void;
  publicar: (alfa: number, nuevos: readonly Suceso[]) => void;
  mirar: (que: Partial<Omit<VistaDeTanque, 'yo'>>, vista?: number) => void;
  /** El navegador nos dio el mouse, o se lo llevó. */
  capturar: (capturado: boolean) => void;
  ponerVelocidad: (v: Velocidad) => void;
  terminar: () => void;
  alternarPausa: () => void;
  volver: () => void;
}

const DE_CERO = { pausado: false, menu: false, sucesos: [], cuadro: 0, alfa: 0 };
const SIN_PARTIDA = { partida: null, puestos: [], fichas: [], nombres: [], enLinea: null };
let correlativo = 0;

/** Arma la partida de cero: con lo mismo da siempre la misma, en cualquier compu. */
export const armarPartida = (
  puestos: readonly Puesto[],
  semilla: number,
  meta: number,
  dificultad: Dificultad = 'normal',
): Partida =>
  crearPartida(
    puestos.map(({ id, lugar }) => ({ id, humano: lugar !== null })),
    { semilla, meta, dificultad },
  );

/** Las personas y la CPU que falte hasta completar `hasta`, mezclados. */
export function armarPuestos(
  gente: readonly Pick<Persona, 'lugar' | 'nombre' | 'personaje'>[],
  hasta: number,
  semilla: number,
): Puesto[] {
  const azar = { azar: semilla };
  const lista: Puesto[] = gente.map((p) => ({ id: p.personaje, nombre: p.nombre, lugar: p.lugar }));
  while (lista.length < Math.min(hasta, MAX_TANQUES)) {
    // Primero los personajes que nadie eligió.
    const usos = (id: string) => lista.filter((p) => p.id === id).length;
    const menos = Math.min(...personajesJugables.map((f) => usos(f.id)));
    const opciones = personajesJugables.filter((f) => usos(f.id) === menos);
    const f = opciones[Math.floor(sortear(azar) * opciones.length)]!;
    lista.push({ id: f.id, nombre: '', lugar: null });
  }
  for (let i = lista.length - 1; i > 0; i--) {
    const j = Math.floor(sortear(azar) * (i + 1));
    [lista[i], lista[j]] = [lista[j]!, lista[i]!];
  }
  return lista;
}

/** Las fichas en orden; el personaje repetido cambia de ropa. */
export const vestidos = (puestos: readonly Pick<Puesto, 'id'>[]): readonly Ficha[] =>
  vestir([puestos.map((p) => obtenerPersonaje(p.id)!), []])[0];

/** Cómo se llama cada uno: el nombre que puso o, si no puso o es de la CPU, el del personaje. */
export function nombresDe(puestos: readonly Pick<Puesto, 'id' | 'nombre'>[]): string[] {
  const usados = new Map<string, number>();
  return puestos.map(({ id, nombre }) => {
    const n = nombre || (obtenerPersonaje(id)?.nombre ?? '');
    const veces = (usados.get(n) ?? 0) + 1;
    usados.set(n, veces);
    // Dos iguales no se distinguirían en los carteles ni en los avisos.
    return veces === 1 ? n : `${n} ${veces}`;
  });
}

/** De a varios en esta compu. */
export const REGLAS: Reglas = {
  personajes: personajesJugables.map((f) => f.id),
  sinRepetir: false,
  relleno: [[0, 'solo ustedes'], ...[4, 6, MAX_TANQUES].map((n) => [n, `hasta ser ${n}`] as const)],
};

export const useTanques = create<EstadoDeTanques>((set, get) => ({
  pantalla: 'entrada',
  personaje: personajesJugables[0]!.id,
  cuantos: 4,
  meta: METAS[0],
  dificultad: 'normal',
  ...SIN_PARTIDA,
  ...DE_CERO,
  yo: 0,
  vistas: [vistaDe(0)],
  numero: 0,
  capturado: false,
  velocidad: velocidadGuardada(),
  elegir: (que) => ['entrada', 'sala'].includes(get().pantalla) && set(que),
  jugarSolo: (semilla = Math.floor(Math.random() * 2 ** 31)) => {
    const { personaje, cuantos, meta, dificultad, numero } = get();
    const puestos = armarPuestos([{ lugar: 1, nombre: '', personaje }], cuantos, semilla);
    const yo = puestos.findIndex((p) => p.lugar !== null);
    set({
      ...DE_CERO,
      numero: numero + 1,
      pantalla: 'partida',
      partida: armarPartida(puestos, semilla, meta, dificultad),
      puestos,
      fichas: vestidos(puestos),
      nombres: nombresDe(puestos),
      yo,
      vistas: [vistaDe(yo)],
      enLinea: null,
    });
  },
  jugarLocal: (semilla = Math.floor(Math.random() * 2 ** 31)) => {
    const { meta, dificultad, numero } = get();
    const { jugadores, hasta } = useLocal.getState();
    if (jugadores.length < 2) return;
    const gente = jugadores.map(({ personaje }, i) => ({
      ...{ lugar: i + 1, nombre: `J${i + 1}`, personaje },
    }));
    const puestos = armarPuestos(gente, rellenoDe(REGLAS, hasta), semilla);
    const vistas = gente.map((g) => vistaDe(puestos.findIndex((p) => p.lugar === g.lugar)));
    set({
      ...DE_CERO,
      numero: numero + 1,
      pantalla: 'partida',
      partida: armarPartida(puestos, semilla, meta, dificultad),
      puestos,
      fichas: vestidos(puestos),
      nombres: nombresDe(puestos),
      yo: vistas[0]!.yo,
      vistas,
      enLinea: null,
    });
  },
  otraVez: () => (get().vistas.length > 1 ? get().jugarLocal() : get().jugarSolo()),
  arrancarOnline: ({ puestos, partida, yo, corrida }) =>
    set({
      ...DE_CERO,
      numero: get().numero + 1,
      pantalla: 'partida',
      partida,
      puestos,
      fichas: vestidos(puestos),
      nombres: nombresDe(puestos),
      yo,
      vistas: [vistaDe(yo)],
      enLinea: corrida,
    }),
  irALaSala: () =>
    set((e) => ({ ...DE_CERO, ...SIN_PARTIDA, pantalla: 'sala', vistas: [vistaDe(e.yo)] })),
  publicar: (alfa, nuevos) =>
    set((e) => ({
      cuadro: e.cuadro + 1,
      alfa,
      sucesos:
        nuevos.length === 0
          ? e.sucesos
          : [...e.sucesos, ...nuevos.map((s) => ({ id: ++correlativo, s }))].slice(-MAX_SUCESOS),
    })),
  mirar: (que, vista = 0) =>
    set((e) => ({ vistas: e.vistas.map((v, i) => (i === vista ? { ...v, ...que } : v)) })),
  capturar: (capturado) => set({ capturado }),
  ponerVelocidad: (velocidad) => {
    guardarVelocidad(velocidad);
    set({ velocidad });
  },
  terminar: () =>
    get().pantalla === 'partida' && set({ pantalla: 'final', pausado: false, menu: false }),
  alternarPausa: () =>
    get().pantalla === 'partida' &&
    set((e) => (e.enLinea ? { menu: !e.menu } : { pausado: !e.pausado })),
  volver: () =>
    set((e) => ({ ...DE_CERO, ...SIN_PARTIDA, pantalla: 'entrada', vistas: [vistaDe(e.yo)] })),
}));

/** Para leer una sola vez cada suceso que se publicó. */
export function crearLector(): (atender: (s: Suceso) => void) => void {
  let leido = 0;
  return (atender) => {
    for (const { id, s } of useTanques.getState().sucesos) {
      if (id <= leido) continue;
      leido = id;
      atender(s);
    }
  };
}
