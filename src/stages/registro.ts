/**
 * Registro automático de escenarios, igual que el de personajes: una carpeta por escenario con
 * su `ficha.ts` y aparece sola. No hay que inscribir nada a mano.
 */
import type { FichaEscenario } from './fichaEscenario';
import { validarFichaEscenario } from './fichaEscenario';

export type ModulosEscenarios = Record<string, unknown>;

export interface RegistroEscenarios {
  escenarios: readonly FichaEscenario[];
  obtenerEscenario: (id: string) => FichaEscenario | undefined;
}

/** `./oficina/ficha.ts` o `../src/stages/oficina/ficha.ts` → `oficina`. */
function carpetaDe(clave: string): string {
  const partes = clave.split('/').filter(Boolean);
  const i = partes.lastIndexOf('ficha.ts');
  const carpeta = i > 0 ? partes[i - 1] : partes[partes.length - 2];
  return carpeta ?? clave;
}

function fichaDelModulo(modulo: unknown, carpeta: string): FichaEscenario {
  const porDefecto = (modulo as { default?: unknown } | null | undefined)?.default;
  if (!porDefecto || typeof porDefecto !== 'object') {
    throw new Error(
      `${carpeta}/ficha.ts tiene que exportar la ficha del escenario por defecto: ` +
        `export default definirEscenario({ id: '${carpeta}', ... })`,
    );
  }
  return porDefecto as FichaEscenario;
}

/** Función pura: se prueba con módulos falsos, sin depender del glob de Vite. */
export function construirRegistroEscenarios(modulos: ModulosEscenarios): RegistroEscenarios {
  const fichas: FichaEscenario[] = [];
  const vistas = new Map<string, string>();

  for (const clave of Object.keys(modulos).sort()) {
    const carpeta = carpetaDe(clave);
    const ficha = fichaDelModulo(modulos[clave], carpeta);
    const errores = validarFichaEscenario(ficha, { carpeta });
    if (errores.length > 0) {
      throw new Error(
        `La ficha del escenario «${carpeta}» no es válida:\n- ${errores.join('\n- ')}`,
      );
    }
    const previa = vistas.get(ficha.id);
    if (previa) {
      throw new Error(
        `Dos escenarios se llaman «${ficha.id}»: está en ${previa}/ficha.ts y en ${carpeta}/ficha.ts. ` +
          'Renombrá la carpeta o el id.',
      );
    }
    vistas.set(ficha.id, carpeta);
    fichas.push(ficha);
  }

  fichas.sort((a, b) => a.id.localeCompare(b.id, 'es'));
  const indice = new Map(fichas.map((e) => [e.id, e]));
  return {
    escenarios: fichas,
    obtenerEscenario: (id: string) => indice.get(id),
  };
}

const modulos = import.meta.glob('./*/ficha.ts', { eager: true }) as ModulosEscenarios;
const registro = construirRegistroEscenarios(modulos);

/** Todos los escenarios, ordenados por id. */
export const escenarios = registro.escenarios;

/** Busca un escenario por id; `undefined` si no hay carpeta con ese nombre. */
export function obtenerEscenario(id: string): FichaEscenario | undefined {
  return registro.obtenerEscenario(id);
}

/** Escenario pedido en la dirección (`?escenario=escuela`), si existe. */
export function escenarioDeUrl(busqueda: string): string | null {
  const id = new URLSearchParams(busqueda).get('escenario');
  return id && registro.obtenerEscenario(id) ? id : null;
}
