/** Lo que se dicen la pantalla y los celulares, y la revisión de lo que llega de afuera. */
import type { DelCelular, Extra, Mando, Sensor } from '../mando';
import type { Pad } from '../pad';
import type { DeEspejo } from '../online/mensajes';

/** Cómo se etiqueta la sala en el servidor, para no mezclarla con las de otro juego. */
export const ETIQUETA = 'minis';
export const MAX_JUGADORES = 8;
export const MAX_NOMBRE = 12;

/** Un botón que la pantalla le pone al celular (empezar, cambiar de juego, listo). */
export interface Accion {
  id: string;
  texto: string;
  /** El que se destaca. */
  fuerte?: boolean;
}

/** Un mini juego en la lista del que maneja el menú. */
export interface JuegoParaElegir {
  id: string;
  nombre: string;
  /** Las rondas que se juega; 0, sacado. */
  veces: number;
  /** Por qué no se puede con los que hay, o vacío. */
  falta: string;
}

export interface PersonajeParaElegir {
  id: string;
  nombre: string;
  color: string;
}

/** Todo lo que muestra un celular. Lo decide la pantalla y se manda entero cuando cambia. */
export interface Vista {
  titulo: string;
  detalle: string;
  nombre: string;
  personaje: string;
  /** El color con que se lo ve en la pantalla. */
  color: string;
  /** Si está, se juega: aparece el joystick en vez de los botones. */
  mando: Mando | null;
  /** Para dibujar o escribir, en los mini juegos que lo usan. */
  extra: Extra | null;
  /** Lo que usa este mini juego: se pide el permiso antes de empezar y se apaga al terminar. */
  sensor: Sensor | null;
  acciones: readonly Accion[];
  /** El aire que le queda, de 0 a 10; `null`, no se usa. */
  aire: number | null;
  /** Los botones de más que van con el joystick, en la sala y en el podio. */
  emotes: readonly Accion[];
  /** Mientras espera puede caminar por la sala con esto, en vez de ver el menú. */
  paseo: Mando | null;
  /** Está eligiendo a qué se juega: la lista va en vez del menú, con `acciones` abajo. */
  juegos?: readonly JuegoParaElegir[];
  /** Puede cambiar de nombre y de personaje. */
  elegir: boolean;
  /** Fuera de los mini juegos: el joystick entero (`src/celulares`). */
  pad?: Pad;
}

export type DePantalla =
  | { t: 'bienvenida'; personajes: readonly PersonajeParaElegir[] }
  | { t: 'vista'; vista: Vista }
  | { t: 'vibrar'; ms: number }
  /** El código cambió: con este se vuelve a entrar si se corta. */
  | { t: 'codigo'; codigo: string }
  /** Ya son ocho. */
  | { t: 'llena' }
  /** El mismo celular entró desde otra pestaña. */
  | { t: 'otra' }
  | { t: 'version' }
  /** Es una compu, y en esa sala no se está jugando a los mini juegos. */
  | { t: 'sinPantallas' }
  | { t: 'chau' }
  /** Para las otras compus: el juego entero (`src/minis/online`). */
  | DeEspejo;

/** Otra compu que ve el juego en su pantalla: `juega` con su teclado, o solo lo muestra. */
export type Pantalla = 'juega' | 'mira';

export type DeCelular =
  | {
      t: 'hola';
      version: string;
      id: string;
      nombre: string;
      personaje: string;
      /** Si está, no es un celular. */
      pantalla?: Pantalla;
    }
  | { t: 'perfil'; nombre: string; personaje: string }
  | DelCelular
  | { t: 'chau' };

/** Lo más largo que puede ser un tramo de trazo: x e y de 64 puntos. */
export const MAX_TRAMO = 128;
export const MAX_TEXTO = 30;
/** Una foto de las que manda un celular: un JPEG chico, escrito como `data:`. */
export const MAX_FOTO = 24_000;
export const esFoto = (v: unknown): v is string =>
  typeof v === 'string' &&
  v.length <= MAX_FOTO &&
  /^data:image\/jpeg;base64,[A-Za-z0-9+/]+={0,2}$/.test(v);

const texto = (v: unknown, largo: number): string =>
  typeof v === 'string' ? v.slice(0, largo) : '';

/** Sin saltos ni dobles espacios. */
export const limpiarNombre = (v: unknown): string =>
  texto(v, 60).replace(/\s+/g, ' ').trimStart().slice(0, MAX_NOMBRE);

/** Lo que llega de un celular; `null` si no se entiende. Puede venir de cualquiera, así que se revisa. */
export function leerDeCelular(crudo: unknown): DeCelular | null {
  let m: Record<string, unknown>;
  try {
    m = JSON.parse(String(crudo)) as Record<string, unknown>;
  } catch {
    return null;
  }
  if (!m || typeof m !== 'object') return null;
  const perfil = () => ({
    nombre: limpiarNombre(m.nombre).trimEnd(),
    personaje: texto(m.personaje, 40),
  });
  switch (m.t) {
    case 'hola': {
      const id = texto(m.id, 40);
      const pantalla = m.pantalla === 'juega' || m.pantalla === 'mira' ? m.pantalla : undefined;
      return id
        ? {
            t: 'hola',
            version: texto(m.version, 20),
            id,
            ...perfil(),
            ...(pantalla && { pantalla }),
          }
        : null;
    }
    case 'perfil':
      return { t: 'perfil', ...perfil() };
    case 'accion':
      return { t: 'accion', id: texto(m.id, 40) };
    case 'trazo': {
      const puntos = Array.isArray(m.puntos) ? m.puntos.slice(0, MAX_TRAMO).map(Number) : [];
      if (puntos.length < 2 || puntos.length % 2 || !puntos.every((v) => v >= 0 && v <= 1))
        return null;
      const color = Number(m.color);
      if (!Number.isInteger(color) || color < 0 || color > 20) return null;
      return { t: 'trazo', puntos, color, sigue: m.sigue === true };
    }
    case 'borrar':
      return { t: 'borrar' };
    case 'texto':
      return { t: 'texto', texto: texto(m.texto, MAX_TEXTO).trim() };
    case 'hallazgo': {
      const ronda = Number(m.ronda);
      if (!Number.isInteger(ronda)) return null;
      // Sin foto, o con una que no es, vale igual.
      return { t: 'hallazgo', ronda, foto: esFoto(m.foto) ? m.foto : '' };
    }
    case 'chau':
      return { t: 'chau' };
    default:
      return null;
  }
}

/** Lo que llega de la pantalla: es la misma página publicada, alcanza con que tenga forma de mensaje. */
export function leerDePantalla(crudo: unknown): DePantalla | null {
  try {
    const m = JSON.parse(String(crudo)) as DePantalla;
    return m && typeof m === 'object' && typeof m.t === 'string' ? m : null;
  } catch {
    return null;
  }
}

/** El link del QR. Solo lleva el código: el celular no sabe nada más hasta que entra. */
export function linkDeMando(pagina: string, codigo: string): string {
  const url = new URL(pagina);
  url.search = `?mando=${codigo}`;
  url.hash = '';
  return url.href;
}

/** El link para jugar desde otra compu, viendo todo en su pantalla. */
export function linkDeSala(pagina: string, codigo: string): string {
  const url = new URL(pagina);
  url.search = `?juego=minis&sala=${codigo}`;
  url.hash = '';
  return url.href;
}

/** El código que trae un QR leído con la cámara; `null` si no es el de una sala de celulares. */
export function codigoDeUnQr(leido: string): string | null {
  try {
    const codigo = mandoDeUrl(new URL(leido).search);
    return codigo?.length === 5 ? codigo : null;
  } catch {
    return null;
  }
}

/** El código si la página se abrió desde el QR; `''` si se abrió como mando sin código, `null` si no es. */
export function mandoDeUrl(busqueda: string): string | null {
  const v = new URLSearchParams(busqueda).get('mando');
  return v === null
    ? null
    : v
        .toUpperCase()
        .replace(/[^A-Z0-9]/g, '')
        .slice(0, 5);
}
