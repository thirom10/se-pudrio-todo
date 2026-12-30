/** Estado del todos contra todos, compartido entre el loop, la escena 3D y las pantallas. */
import { create } from 'zustand';
import { obtenerPersonaje, personajesJugables } from '../characters/registro';
import { fichaAFighter } from '../characters/ficha';
import type { Ficha } from '../characters/ficha';
import { arena3dDe, propsParaMotor } from '../stages/fichaEscenario';
import { escenarios, obtenerEscenario } from '../stages/registro';
import { sortear } from '../carreras/motor/azar';
import { vestir } from '../ui/flujo';
import { MAX_PELEADORES, SEGUNDOS } from './motor/constantes';
import { crearPelea } from './motor/pelea';
import type { Pelea, Suceso } from './motor/tipos';
import type { Corrida } from './online/corrida';
import type { Persona, Puesto } from './online/mensajes';
import { rellenoDe, useLocal } from '../local/estado';
import type { Reglas } from '../local/estado';

/** `sala` es la del online, eligiendo con los demás; `final`, la tabla de puestos. */
export type Pantalla = 'entrada' | 'sala' | 'pelea' | 'final';

export interface SucesoVisto {
  /** Correlativo, para que cada uno sepa qué ya procesó. */
  id: number;
  s: Suceso;
}

/** Contra la CPU: con cuántos se pelea en total. */
export const CANTIDADES = [2, 3, 4, 6, 8] as const;
/** Lo que puede durar (s); 0, sin límite. */
export const TIEMPOS = [60, 120, 180, 300, 0] as const;
const MAX_SUCESOS = 80;
/** En estos escenarios el borde es la gente que mira, no una pared. */
const conGente = (escenario: string) => obtenerEscenario(escenario)?.pelea3d?.borde === 'el borde';

/** Lo que ve uno de los que juegan en esta compu. */
export interface VistaDePelea {
  /** Cuál es en `pelea.peleadores`. */
  yo: number;
  /** Ya sin vida, a quién está mirando. */
  mirando: number;
}
const vistaDe = (yo: number): VistaDePelea => ({ yo, mirando: yo });

interface EstadoDeBardo {
  pantalla: Pantalla;
  personaje: string;
  escenario: string;
  cuantos: number;
  /** Cuánto dura como mucho (s); 0, hasta que quede uno. */
  tiempo: number;
  /** El motor la cambia en el lugar: para enterarse, mirar `cuadro`. */
  pelea: Pelea | null;
  puestos: readonly Puesto[];
  /** La ficha de cada uno, con otra ropa si el personaje se repite. */
  fichas: readonly Ficha[];
  nombres: readonly string[];
  cuadro: number;
  /** Cuál soy en `pelea.peleadores`; de a varios en esta compu, el primero. */
  yo: number;
  /** Una por cada parte de la pantalla. */
  vistas: readonly VistaDePelea[];
  /** Online: de dónde sale la pelea. `null`, se juega acá contra la CPU. */
  enLinea: Corrida | null;
  pausado: boolean;
  /** Online no hay pausa: Esc abre un menú y la pelea sigue. */
  menu: boolean;
  sucesos: SucesoVisto[];
  /** Cambia con cada pelea: la escena arranca de cero. */
  numero: number;
  elegir: (
    que: Partial<Pick<EstadoDeBardo, 'personaje' | 'escenario' | 'cuantos' | 'tiempo'>>,
  ) => void;
  /** Contra la CPU, en esta compu. */
  pelearSolo: (semilla?: number) => void;
  /** Los que entraron en «Varios en esta compu», con la pantalla dividida. */
  pelearLocal: (semilla?: number) => void;
  /** Otra igual, con los mismos. */
  otraVez: () => void;
  arrancarOnline: (con: {
    escenario: string;
    puestos: readonly Puesto[];
    pelea: Pelea;
    yo: number;
    corrida: Corrida;
  }) => void;
  irALaSala: () => void;
  publicar: (nuevos: readonly Suceso[]) => void;
  mirarA: (cual: number, vista?: number) => void;
  terminar: () => void;
  alternarPausa: () => void;
  volver: () => void;
}

const DE_CERO = { pausado: false, menu: false, sucesos: [], cuadro: 0 };
const SIN_PELEA = { pelea: null, puestos: [], fichas: [], nombres: [], enLinea: null };
let correlativo = 0;

/** Arma la pelea de cero: con lo mismo da siempre la misma, en cualquier compu. */
export function armarPelea(
  puestos: readonly Puesto[],
  escenario: string,
  semilla: number,
  segundos: number = SEGUNDOS,
): Pelea | null {
  const ficha = obtenerEscenario(escenario);
  if (!ficha) return null;
  return crearPelea(
    puestos.map(({ id, lugar }) => ({
      id,
      def: fichaAFighter(obtenerPersonaje(id)!),
      humano: lugar !== null,
    })),
    {
      arena: arena3dDe(ficha),
      conGente: conGente(escenario),
      cosas: propsParaMotor(ficha, [], true),
      semilla,
      segundos,
    },
  );
}

/** Las personas y la CPU que falte hasta completar `hasta`, en ronda y mezclados. */
export function armarPuestos(
  gente: readonly Pick<Persona, 'lugar' | 'nombre' | 'personaje'>[],
  hasta: number,
  semilla: number,
): Puesto[] {
  const azar = { azar: semilla };
  const lista: Puesto[] = gente.map((p) => ({ id: p.personaje, nombre: p.nombre, lugar: p.lugar }));
  // Primero los personajes que nadie eligió.
  const faltan = () => {
    const usos = (id: string) => lista.filter((p) => p.id === id).length;
    const menos = Math.min(...personajesJugables.map((f) => usos(f.id)));
    return personajesJugables.filter((f) => usos(f.id) === menos);
  };
  while (lista.length < Math.min(hasta, MAX_PELEADORES)) {
    const opciones = faltan();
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

/** De a varios en esta compu. */
export const REGLAS: Reglas = {
  personajes: personajesJugables.map((f) => f.id),
  sinRepetir: false,
  relleno: [
    [0, 'solo ustedes'],
    ...[4, 6, MAX_PELEADORES].map((n) => [n, `hasta ser ${n}`] as const),
  ],
};

export const useBardo = create<EstadoDeBardo>((set, get) => ({
  pantalla: 'entrada',
  personaje: personajesJugables[0]!.id,
  escenario: escenarios[0]!.id,
  cuantos: 4,
  tiempo: SEGUNDOS,
  ...SIN_PELEA,
  cuadro: 0,
  yo: 0,
  vistas: [vistaDe(0)],
  pausado: false,
  menu: false,
  sucesos: [],
  numero: 0,
  elegir: (que) => ['entrada', 'sala'].includes(get().pantalla) && set(que),
  pelearSolo: (semilla = Math.floor(Math.random() * 2 ** 31)) => {
    const { personaje, escenario, cuantos, tiempo } = get();
    const puestos = armarPuestos([{ lugar: 1, nombre: '', personaje }], cuantos, semilla);
    const pelea = armarPelea(puestos, escenario, semilla, tiempo);
    if (!pelea) return;
    const yo = puestos.findIndex((p) => p.lugar !== null);
    set({
      ...DE_CERO,
      numero: get().numero + 1,
      pantalla: 'pelea',
      pelea,
      puestos,
      fichas: vestidos(puestos),
      nombres: nombresDe(puestos),
      yo,
      vistas: [vistaDe(yo)],
      enLinea: null,
    });
  },
  pelearLocal: (semilla = Math.floor(Math.random() * 2 ** 31)) => {
    const { escenario, tiempo, numero } = get();
    const { jugadores, hasta } = useLocal.getState();
    if (jugadores.length < 2) return;
    const gente = jugadores.map(({ personaje }, i) => ({
      ...{ lugar: i + 1, nombre: `J${i + 1}`, personaje },
    }));
    const puestos = armarPuestos(gente, rellenoDe(REGLAS, hasta), semilla);
    const pelea = armarPelea(puestos, escenario, semilla, tiempo);
    if (!pelea) return;
    const vistas = gente.map((g) => vistaDe(puestos.findIndex((p) => p.lugar === g.lugar)));
    set({
      ...DE_CERO,
      numero: numero + 1,
      pantalla: 'pelea',
      pelea,
      puestos,
      fichas: vestidos(puestos),
      nombres: nombresDe(puestos),
      yo: vistas[0]!.yo,
      vistas,
      enLinea: null,
    });
  },
  otraVez: () => (get().vistas.length > 1 ? get().pelearLocal() : get().pelearSolo()),
  arrancarOnline: ({ escenario, puestos, pelea, yo, corrida }) =>
    set({
      ...DE_CERO,
      numero: get().numero + 1,
      pantalla: 'pelea',
      escenario,
      pelea,
      puestos,
      fichas: vestidos(puestos),
      nombres: nombresDe(puestos),
      yo,
      vistas: [vistaDe(yo)],
      enLinea: corrida,
    }),
  irALaSala: () =>
    set((e) => ({ ...DE_CERO, ...SIN_PELEA, pantalla: 'sala', vistas: [vistaDe(e.yo)] })),
  publicar: (nuevos) =>
    set((e) => ({
      cuadro: e.cuadro + 1,
      sucesos:
        nuevos.length === 0
          ? e.sucesos
          : [...e.sucesos, ...nuevos.map((s) => ({ id: ++correlativo, s }))].slice(-MAX_SUCESOS),
    })),
  mirarA: (mirando, vista = 0) =>
    set((e) => ({ vistas: e.vistas.map((v, i) => (i === vista ? { ...v, mirando } : v)) })),
  terminar: () =>
    get().pantalla === 'pelea' && set({ pantalla: 'final', pausado: false, menu: false }),
  alternarPausa: () =>
    get().pantalla === 'pelea' &&
    set((e) => (e.enLinea ? { menu: !e.menu } : { pausado: !e.pausado })),
  volver: () =>
    set((e) => ({ ...DE_CERO, ...SIN_PELEA, pantalla: 'entrada', vistas: [vistaDe(e.yo)] })),
}));

/** Cómo se llama cada uno: el nombre que puso o, si no puso o es de la CPU, el del personaje. */
export function nombresDe(puestos: readonly Pick<Puesto, 'id' | 'nombre'>[]): string[] {
  const usados = new Map<string, number>();
  return puestos.map(({ id, nombre }) => {
    const n = nombre || (obtenerPersonaje(id)?.nombre ?? '');
    const veces = (usados.get(n) ?? 0) + 1;
    usados.set(n, veces);
    // Dos iguales no se distinguirían en la barra ni en los avisos.
    return veces === 1 ? n : `${n} ${veces}`;
  });
}
