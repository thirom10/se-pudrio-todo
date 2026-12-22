/** Qué tiene sintonizado la radio. Se recuerda en el navegador. */
import { create } from 'zustand';
import { ESTACIONES } from './estaciones';
import { agregarPropia, borrarPropia, listarPropias, problemaDe } from './propias';

export const AZAR = 'azar';
export const APAGADA = 'apagada';
const CLAVE = 'se-pudrio-todo:radio';

export interface Sintonia {
  id: string;
  nombre: string;
  detalle: string;
  dial: string;
}

export interface Propia {
  id: string;
  nombre: string;
}

/** Todo lo que se puede poner, en el orden del dial: estaciones, lo del jugador y al azar. */
export function dialDe(propias: readonly Propia[]): Sintonia[] {
  return [
    ...ESTACIONES.map((e) => ({ id: e.id, nombre: e.nombre, detalle: e.genero, dial: e.dial })),
    ...propias.map((p) => ({ id: p.id, nombre: p.nombre, detalle: 'Tu música', dial: 'AUX' })),
    { id: AZAR, nombre: 'Al azar', detalle: 'Otra en cada pelea', dial: '??.?' },
  ];
}

/** El siguiente (o anterior) del dial, dando la vuelta. Apagada, vuelve por la primera punta. */
export function mover(dial: readonly Sintonia[], id: string, paso: 1 | -1): string {
  const i = dial.findIndex((s) => s.id === id);
  const desde = i === -1 ? (paso === 1 ? -1 : 0) : i;
  return dial[(desde + paso + dial.length) % dial.length]!.id;
}

/** Lo que suena de verdad: resuelve "al azar" con `vuelta` y evita temas que ya no están. */
export function resolver(id: string, propias: readonly Propia[], vuelta: number): string | null {
  if (id === APAGADA) return null;
  const temas = dialDe(propias).filter((s) => s.id !== AZAR);
  if (id === AZAR) return temas[vuelta % temas.length]!.id;
  // Un archivo propio que todavía no se leyó del navegador: mejor silencio que otro tema.
  if (temas.some((s) => s.id === id)) return id;
  return id.startsWith('propia-') ? null : temas[0]!.id;
}

interface Radio {
  id: string;
  /** Lo último que sonó, para volver al prender. */
  ultima: string;
  propias: Propia[];
  /** Número que decide qué toca "al azar"; cambia en cada pelea. */
  vuelta: number;
  aviso: string | null;
  sintonizar: (id: string) => void;
  mover: (paso: 1 | -1) => void;
  prender: () => void;
  otraVuelta: () => void;
  cargar: () => Promise<void>;
  agregar: (archivos: readonly File[]) => Promise<void>;
  borrar: (id: string) => Promise<void>;
}

function guardada(): string {
  try {
    return localStorage.getItem(CLAVE) ?? ESTACIONES[0]!.id;
  } catch {
    return ESTACIONES[0]!.id;
  }
}

const sorteo = () => Math.floor(Math.random() * 1000);
const inicial = guardada();
const resumir = (lista: readonly Propia[]): Propia[] =>
  lista.map(({ id, nombre }) => ({ id, nombre }));

export const useRadio = create<Radio>((set, get) => ({
  id: inicial,
  ultima: inicial === APAGADA ? ESTACIONES[0]!.id : inicial,
  propias: [],
  vuelta: sorteo(),
  aviso: null,
  sintonizar: (id) => {
    set({ id, aviso: null, ...(id === APAGADA ? {} : { ultima: id }) });
    try {
      localStorage.setItem(CLAVE, id);
    } catch {
      // Sin almacenamiento: dura lo que dura la pestaña.
    }
  },
  mover: (paso) => get().sintonizar(mover(dialDe(get().propias), get().id, paso)),
  prender: () => get().sintonizar(get().id === APAGADA ? get().ultima : APAGADA),
  otraVuelta: () => set((s) => ({ vuelta: s.vuelta + 1 + (sorteo() % 3) })),
  cargar: async () => {
    const propias = resumir(await listarPropias());
    set({ propias });
    // El archivo sintonizado ya no existe (se borraron los datos del navegador).
    const { id } = get();
    if (id.startsWith('propia-') && !propias.some((p) => p.id === id))
      get().sintonizar(ESTACIONES[0]!.id);
  },
  agregar: async (archivos) => {
    let aviso: string | null = null;
    let nueva: string | null = null;
    for (const f of archivos) {
      const problema = problemaDe(f);
      if (problema) aviso = problema;
      else nueva = (await agregarPropia(f)).id;
    }
    set({ propias: resumir(await listarPropias()) });
    if (nueva) get().sintonizar(nueva);
    set({ aviso });
  },
  borrar: async (id) => {
    if (get().id === id) get().sintonizar(ESTACIONES[0]!.id);
    await borrarPropia(id);
    set({ propias: resumir(await listarPropias()) });
  },
}));
