/**
 * Jugar en la sala de otro desde esta compu: la conexión, y llenar el estado de los mini juegos con lo que llega. Las
 * pantallas y las escenas son las mismas que en la compu que arma la sala.
 */
import { create } from 'zustand';
import { obtenerPersonaje } from '../../characters/registro';
import { SERVIDOR, VERSION } from '../../online/config';
import { limpiarNombre } from '../conexion/mensajes';
import type { Pantalla } from '../conexion/mensajes';
import { entrarComoMando } from '../conexion/celular';
import type { Celular, EstadoDeCelular } from '../conexion/celular';
import { vestir } from '../../ui/flujo';
import { enchufar, sumarSucesos, useMinis } from '../estado';
import type { EstadoDeMinis } from '../estado';
import { QUIETO } from '../mando';
import type { Entrada } from '../mando';
import { patioVacio } from '../motor/patio';
import type { Patio } from '../motor/patio';
import type { Partida, Suceso } from '../motor/tipos';
import { teclado } from '../teclado';
import { crearEspejo } from './espejo';
import type { Espejo } from './espejo';
import { esDeEspejo, lugarDe } from './mensajes';

interface Invitado {
  /** `libre`: todavía no entró, o se terminó y `motivo` dice por qué. */
  estado: 'libre' | Exclude<EstadoDeCelular, 'afuera'>;
  motivo: string;
  codigo: string;
  nombre: string;
  /** Vacío, el que quede libre. */
  personaje: string;
  modo: Pantalla;
  /** Esc, en plena partida. */
  menu: boolean;
  elegir: (que: Partial<Pick<Invitado, 'nombre' | 'personaje' | 'modo'>>) => void;
  entrar: (codigo: string) => void;
  /** Se va, y queda en la puerta. */
  salir: (motivo?: string) => void;
}

/** El mismo que en los demás juegos online: se pone una vez. */
const CLAVE_NOMBRE = 'spt.nombre';
/** El de esta pestaña: si se recarga, vuelve a ser el mismo, y otra pestaña es otro. */
const CLAVE_ID = 'se-pudrio-todo:compu';

const guardado = (donde: () => Storage, clave: string): string => {
  try {
    return donde().getItem(clave) ?? '';
  } catch {
    return ''; // Sin permiso para guardar.
  }
};
const guardar = (donde: () => Storage, clave: string, valor: string): void => {
  try {
    donde().setItem(clave, valor);
  } catch {
    // Queda por esta vez.
  }
};
export const nombreGuardado = (): string =>
  limpiarNombre(guardado(() => localStorage, CLAVE_NOMBRE)).trimEnd();
export const guardarNombre = (nombre: string): void =>
  guardar(() => localStorage, CLAVE_NOMBRE, limpiarNombre(nombre).trimEnd());
const miId = (): string => {
  const ya = guardado(() => sessionStorage, CLAVE_ID);
  if (ya) return ya;
  const nuevo = `pc-${Array.from({ length: 3 }, () => Math.random().toString(36).slice(2, 8)).join('')}`;
  guardar(() => sessionStorage, CLAVE_ID, nuevo);
  return nuevo;
};

let celular: Celular | null = null;
let espejo: Espejo | null = null;
let id = '';

const MOTIVO_CHAU = 'Se cerró la sala: se fue el que la armó, o cambió de juego.';

export const useInvitado = create<Invitado>((set, get) => ({
  estado: 'libre',
  motivo: '',
  codigo: '',
  nombre: nombreGuardado(),
  personaje: '',
  modo: 'juega',
  menu: false,
  elegir: (que) => {
    set(que);
    if (que.nombre !== undefined) guardarNombre(que.nombre);
    const { nombre, personaje } = get();
    if (que.modo === undefined) celular?.enviar({ t: 'perfil', nombre, personaje });
  },
  entrar: (codigo) => {
    // Sale de la suya, si tenía.
    useMinis.getState().cerrar();
    const { modo } = get();
    id ||= miId();
    const yo = modo === 'juega' ? id : null;
    espejo = crearEspejo(yo);
    enchufar({ pasar, enviar: (m) => celular?.enviar(m), menu, dejar });
    useMinis.setState({ fase: 'puerta', invitado: true, yo, codigo, foto: null });
    set({ estado: 'entrando', motivo: '', codigo, menu: false });
    const mio: Celular = entrarComoMando(
      SERVIDOR,
      VERSION,
      codigo,
      // El que mira desde la misma pestaña en que antes jugaba es otro.
      () => ({
        id: modo === 'juega' ? id : `${id}-mira`,
        nombre: get().nombre,
        personaje: get().personaje,
        pantalla: modo,
      }),
      {
        alCambiar: (estado, motivo = '') => {
          if (celular !== mio) return;
          if (estado !== 'afuera') return set({ estado });
          get().salir(/Escaneá/.test(motivo) ? MOTIVO_CHAU : motivo);
        },
        alMensaje: (m) => {
          if (celular !== mio) return;
          if (esDeEspejo(m)) espejo?.oir(m);
          else if (m.t === 'codigo') set({ codigo: m.codigo });
        },
      },
    );
    celular = mio;
  },
  salir: (motivo = '') => {
    // Suelta todo y limpia lo que se veía.
    useMinis.getState().cerrar();
    useMinis.setState({ fase: 'puerta' });
    set({ motivo });
  },
}));

function dejar(): void {
  enchufar(null);
  const c = celular;
  celular = null;
  espejo = null;
  c?.cerrar();
  // Lo que se eligió allá no queda para la sala propia.
  useMinis.setState({
    invitado: false,
    patio: patioVacio(),
    numero: 0,
    cuadro: 0,
    conTeclado: null,
    compu: { nombre: nombreGuardado(), personaje: '' },
  });
  useInvitado.setState({ estado: 'libre', menu: false });
}

function menu(si?: boolean): void {
  useInvitado.setState((s) => ({ menu: si ?? !s.menu }));
}

/** Solo se camina o se juega si no está en el menú. */
const leer = (): Entrada => (useInvitado.getState().menu ? QUIETO : porByte(teclado.leer()));
/** Lo que se juega acá, igual a lo que va a llegar allá: la palanca viaja en un byte. */
const porByte = (e: Entrada): Entrada => ({
  ...e,
  x: Math.round(e.x * 127) / 127,
  y: Math.round(e.y * 127) / 127,
});

function pasar(ticks: number, dt: number): readonly Suceso[] {
  if (!espejo || !celular) return [];
  const [el, c] = [espejo, celular];
  const antes = useMinis.getState();
  const tocar = () => {
    const e = leer();
    const numero = c.pulso(e, el.acuse);
    return numero === null ? null : { numero, e };
  };
  const { reunion, otroLugar, dibujo, falta, va, sucesos } = el.pasar(
    ticks,
    dt,
    tocar,
    antes.foto !== null,
  );
  if (!el.listo) return [];
  const cambia: Partial<EstadoDeMinis> = {};
  if (reunion) {
    Object.assign(cambia, reunion);
    if (reunion.numero !== antes.numero || antes.fichas.length !== reunion.participantes.length)
      cambia.fichas = vestir([
        reunion.participantes.map((p) => obtenerPersonaje(p.personaje)!),
        [],
      ])[0];
    if (lugarDe(reunion) !== 'podio') cambia.foto = null;
    if (['juego', 'festejo'].includes(reunion.fase) && antes.fase !== reunion.fase)
      teclado.olvidarToques();
  }
  if (otroLugar) cambia.sucesos = [];
  const fase = reunion?.fase ?? antes.fase;
  if (lugarDe({ fase }) === 'mini') cambia.partida = dibujo as Partida;
  else if (dibujo && dibujo !== antes.patio) cambia.patio = dibujo as Patio;
  // En la sala, el menú no se vuelve a dibujar en cada cuadro porque alguien camine.
  if (fase !== 'sala') Object.assign(cambia, { falta, va, cuadro: antes.cuadro + 1 });
  if (Object.keys(cambia).length) useMinis.setState(cambia);
  if (sucesos.length) sumarSucesos(sucesos);
  return sucesos;
}
