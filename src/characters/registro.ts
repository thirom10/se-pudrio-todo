/**
 * Registro automático de personajes.
 *
 * Cada carpeta `src/characters/<id>/ficha.ts` exporta su ficha por defecto y acá aparece sola:
 * no hay que inscribir nada a mano. Valida todas las fichas al cargar y tira un error que
 * dice qué carpeta está rota, así el problema se ve antes de entrar a una pelea.
 */
import type { Ficha } from './ficha';
import { validarFicha } from './ficha';

/** Lo que devuelve `import.meta.glob`: clave del módulo → contenido del módulo. */
export type ModulosFichas = Record<string, unknown>;

export interface Registro {
  personajes: readonly Ficha[];
  personajesJugables: readonly Ficha[];
  obtenerPersonaje: (id: string) => Ficha | undefined;
}

/** `./thiago/ficha.ts` o `../src/characters/thiago/ficha.ts` → `thiago`. */
function carpetaDe(clave: string): string {
  const partes = clave.split('/').filter(Boolean);
  const i = partes.lastIndexOf('ficha.ts');
  const carpeta = i > 0 ? partes[i - 1] : partes[partes.length - 2];
  return carpeta ?? clave;
}

function fichaDelModulo(modulo: unknown, carpeta: string): Ficha {
  const porDefecto = (modulo as { default?: unknown } | null | undefined)?.default;
  if (!porDefecto || typeof porDefecto !== 'object') {
    throw new Error(
      `${carpeta}/ficha.ts tiene que exportar la ficha por defecto: ` +
        `export default definirFicha({ id: '${carpeta}', ... })`,
    );
  }
  return porDefecto as Ficha;
}

/**
 * Une las fichas de un conjunto de módulos. Función pura para poder probarla con módulos
 * falsos; la de abajo la usa con el resultado real de `import.meta.glob`.
 */
export function construirRegistro(modulos: ModulosFichas): Registro {
  const fichas: Ficha[] = [];
  const vistas = new Map<string, string>();

  for (const clave of Object.keys(modulos).sort()) {
    const carpeta = carpetaDe(clave);
    const ficha = fichaDelModulo(modulos[clave], carpeta);
    const errores = validarFicha(ficha, { carpeta });
    if (errores.length > 0) {
      throw new Error(`La ficha de «${carpeta}» no es válida:\n- ${errores.join('\n- ')}`);
    }
    const previa = vistas.get(ficha.id);
    if (previa) {
      throw new Error(
        `Dos personajes se llaman «${ficha.id}»: está en ${previa}/ficha.ts y en ${carpeta}/ficha.ts. ` +
          'Renombrá la carpeta o el id.',
      );
    }
    vistas.set(ficha.id, carpeta);
    fichas.push(ficha);
  }

  fichas.sort((a, b) => a.id.localeCompare(b.id, 'es'));
  const indice = new Map(fichas.map((f) => [f.id, f]));
  return {
    personajes: fichas,
    personajesJugables: fichas.filter((f) => f.jugable !== false),
    obtenerPersonaje: (id: string) => indice.get(id),
  };
}

const modulos = import.meta.glob('./*/ficha.ts', { eager: true }) as ModulosFichas;
const registro = construirRegistro(modulos);

/** Todos los personajes, ordenados por id. */
export const personajes = registro.personajes;
/** Los que se pueden elegir en la pantalla de selección. */
export const personajesJugables = registro.personajesJugables;

/** Busca una ficha por id; `undefined` si no hay ninguna carpeta con ese nombre. */
export function obtenerPersonaje(id: string): Ficha | undefined {
  return registro.obtenerPersonaje(id);
}
