/**
 * Del lado de la compu que armó la sala, que es la única donde corre el juego: les manda a las otras cómo va todo.
 * De cada cuadro va solo lo que cambió desde el último que esa compu dijo que le llegó, así perder uno no atrasa
 * a nadie. Lo que se mueve de la gente de cada casa vuelve por donde siempre, como si fuera un celular.
 */
import type { EstadoDeMinis } from '../estado';
import type { Entrada } from '../mando';
import type { Suceso } from '../motor/tipos';
import { diferencia, fijar } from './cambios';
import type { Dato } from './cambios';
import { APARTE, DE_LA_REUNION, lugarDe } from './mensajes';
import type { DeEspejo, Instante, Reloj, Reunion } from './mensajes';

/** Una de las otras compus, según la mesa. */
export interface PantallaLejana {
  id: string;
  /** El último cuadro que le llegó; 0, ninguno. */
  acuse: number;
  /** El número del último paquete suyo que entró. */
  aplicado: number;
  /** Habla directo; si no, pasa por el servidor de salas. */
  directa: boolean;
  conectada: boolean;
}
export interface Salida {
  pantallas: () => readonly PantallaLejana[];
  enviar: (id: string, m: DeEspejo) => void;
  /** Puede no llegar. `false`, todavía está saliendo el anterior. */
  enviarRapido: (id: string, m: DeEspejo) => boolean;
}

/** Cada cuántos ticks sale un cuadro: directo, por el servidor de salas, y cuando no se mueve nada. */
const CADA = { directo: 2, porServidor: 9, quieto: 8 };
/** De cuántos cuadros se acuerda para calcular qué cambió. */
const HISTORIA = 120;
/** Más largo que esto no va por el canal rápido: si se pierde un pedazo se pierde todo. */
const LARGO = 6000;
/** Entre un estado entero y otro, por lo menos (ticks). */
const ENTRE_BASES = 20;
/** Los textos más largos que esto, que son las fotos, van aparte y una sola vez. */
const TEXTO_LARGO = 200;

interface Envio {
  clave: string;
  /** El primer cuadro que se le mandó de este lugar: de ahí para atrás no sirve ninguno. */
  desde: number;
  reunion: string;
  datos: Set<string>;
  /** Ticks desde el último cuadro y desde la última base. */
  hace: number;
  base: number;
}

export const aInstante = (entradas: readonly Entrada[]): Instante['e'] =>
  entradas.map(({ x, y, a, b }) => [x, y, (a ? 1 : 0) | (b ? 2 : 0)]);

export function crearEmisor() {
  const envios = new Map<string, Envio>();
  const historia = new Map<number, Dato>();
  /** Los textos largos del estado, por texto. */
  let aparte = new Map<string, string>();
  let n = 0;
  let correlativo = 0;
  let vistos: unknown[] = [];
  let reunion: { r: Reunion; texto: string } | null = null;

  /** Lo de la reunión, otra vez solo si algo cambió. */
  const mirarReunion = (s: EstadoDeMinis) => {
    const ahora = DE_LA_REUNION.map((k) => s[k]);
    if (reunion && ahora.every((v, i) => v === vistos[i])) return reunion;
    vistos = ahora;
    const r = Object.fromEntries(DE_LA_REUNION.map((k) => [k, s[k]])) as unknown as Reunion;
    return (reunion = { r, texto: JSON.stringify(r) });
  };
  const sacarCuadro = (s: EstadoDeMinis, entradas: readonly Entrada[]): Dato => {
    const quedan = new Map<string, string>();
    const instante: Instante = {
      e: aInstante(entradas),
      s: lugarDe(s) === 'mini' ? s.partida : s.patio,
    };
    const dato = fijar(instante, (t) => {
      if (t.length <= TEXTO_LARGO) return t;
      const id = aparte.get(t) ?? `t${++correlativo}`;
      quedan.set(t, id);
      return APARTE + id;
    });
    aparte = quedan;
    historia.set(++n, dato);
    historia.delete(n - HISTORIA);
    return dato;
  };

  return {
    /** Entró de nuevo: arranca de cero. */
    olvidar: (id: string) => void envios.delete(id),
    /** Después de cada cuadro de esta compu. `sucesos`, los de estos ticks. */
    pasar: (
      salida: Salida,
      s: EstadoDeMinis,
      ticks: number,
      sucesos: readonly (readonly [number, Suceso])[],
      entradas: readonly Entrada[],
    ): void => {
      const pantallas = salida.pantallas();
      if (pantallas.length === 0) return envios.clear();
      const lugar = lugarDe(s);
      const clave = `${lugar} ${s.numero}`;
      const { r, texto } = mirarReunion(s);
      const quieto = s.pausado || !['juego', 'sala', 'festejo'].includes(s.fase);
      // El estado se saca una vez para todas, y solo si a alguna le toca.
      let cuadro: Dato | undefined;
      const ahora = () => (cuadro ??= sacarCuadro(s, entradas));
      for (const p of pantallas) {
        if (!p.conectada) {
          envios.delete(p.id);
          continue;
        }
        let envio = envios.get(p.id);
        const reloj = (): Reloj => ({ n, a: p.aplicado, f: redondo(s.falta), v: redondo(s.va) });
        const mandarTextos = (e: Envio) => {
          for (const [largo, id] of aparte) {
            if (e.datos.has(id)) continue;
            e.datos.add(id);
            // Las fotos van solo directo: por el servidor de salas no pasan nunca.
            if (p.directa) salida.enviar(p.id, { t: 'dato', id, texto: largo });
          }
        };
        const mandarBase = (e: Envio, conReunion: boolean) => {
          const estado = ahora();
          mandarTextos(e);
          Object.assign(e, { base: 0, hace: 0, desde: n });
          salida.enviar(p.id, { t: 'base', ...reloj(), estado, ...(conReunion && { r }) });
        };
        if (envio?.clave !== clave) {
          envio = { clave, desde: n, reunion: texto, datos: new Set(), hace: 0, base: 0 };
          envios.set(p.id, envio);
          mandarBase(envio, true);
          continue;
        }
        envio.hace += ticks;
        envio.base += ticks;
        if (envio.reunion !== texto) {
          envio.reunion = texto;
          salida.enviar(p.id, { t: 'reunion', r });
        }
        if (sucesos.length) salida.enviar(p.id, { t: 'sucesos', l: sucesos });
        const cada = Math.max(
          p.directa ? CADA.directo : CADA.porServidor,
          quieto ? CADA.quieto : 0,
        );
        if (ticks === 0 || envio.hace < cada) continue;
        const b = Math.max(p.acuse, envio.desde);
        const estado = ahora();
        const anterior = historia.get(b);
        if (anterior === undefined) {
          if (envio.base >= ENTRE_BASES) mandarBase(envio, false);
          continue;
        }
        mandarTextos(envio);
        const d = diferencia(anterior, estado);
        const m: DeEspejo = { t: 'cuadro', ...reloj(), b, ...(d !== undefined && { d }) };
        if (d !== undefined && JSON.stringify(d).length > LARGO) {
          if (envio.base >= ENTRE_BASES) mandarBase(envio, false);
          continue;
        }
        if (salida.enviarRapido(p.id, m)) envio.hace = 0;
      }
    },
  };
}
export type Emisor = ReturnType<typeof crearEmisor>;

const redondo = (v: number): number => Math.round(v * 100) / 100;
