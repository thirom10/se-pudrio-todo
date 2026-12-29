/**
 * Qué botones muestra el celular en cada momento. Llevan el número que tienen en un joystick estándar
 * (`ESTANDAR`, en `src/ui/mandos.ts`), así cada juego los lee como los de cualquier joystick.
 */
import type { IdJuego } from '../juegos/registro';
import type { BotonDePad, Pad } from '../minis/pad';
import type { EstadoFlujo } from '../ui/flujo';

const [A, B, X, Y, LB, RB, LT, RT, SELECT, START, L3, R3] = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11];

const cara = (i: number, texto: string, que: Partial<BotonDePad> = {}): BotonDePad => ({
  i,
  texto,
  zona: 'cara',
  ...que,
});
const izquierda = (i: number, texto: string, fuerte = false): BotonDePad => ({
  i,
  texto,
  zona: 'izquierda',
  fuerte,
});
const derecha = (i: number, texto: string, fuerte = false): BotonDePad => ({
  i,
  texto,
  zona: 'derecha',
  fuerte,
});
const chico = (i: number, texto: string): BotonDePad => ({ i, texto, zona: 'chico' });
const PAUSA = chico(START!, 'Pausa');

export type Momento =
  | 'menu'
  | 'seleccion'
  | 'mapa'
  | 'pelea'
  | 'practica'
  | 'equipos'
  | Exclude<IdJuego, 'peleas' | 'minis'>;

const MENU: Pad = {
  id: 'menu',
  mueve: 'flechas',
  botones: [cara(A!, 'Elegir', { fuerte: true }), cara(B!, 'Volver')],
};

const GOLPES = [
  cara(X!, 'Puño', { fuerte: true }),
  cara(Y!, 'Puño fuerte'),
  cara(A!, 'Patada', { fuerte: true }),
  cara(B!, 'Patada fuerte'),
];
const PELEA = [
  ...GOLPES,
  izquierda(LB!, 'Objeto'),
  izquierda(RT!, 'X-ray', true),
  derecha(RB!, 'Bloquear'),
];

export const PADS: Readonly<Record<Momento, Pad>> = {
  menu: MENU,
  seleccion: { ...MENU, id: 'seleccion', botones: [...MENU.botones, chico(SELECT!, 'Lado')] },
  mapa: { ...MENU, id: 'mapa', botones: [...MENU.botones, chico(SELECT!, 'Opciones')] },
  pelea: { id: 'pelea', mueve: 'palanca', botones: [...PELEA, PAUSA] },
  practica: {
    id: 'practica',
    mueve: 'palanca',
    botones: [...PELEA, chico(SELECT!, 'Movimientos'), PAUSA],
  },
  equipos: {
    id: 'equipos',
    mueve: 'palanca',
    botones: [...PELEA, derecha(LT!, 'Relevo'), PAUSA],
  },
  bardo: {
    id: 'bardo',
    mueve: 'palanca',
    botones: [
      ...GOLPES,
      izquierda(LB!, 'Agarrar'),
      izquierda(RT!, '¡Se pudrió!', true),
      derecha(R3!, 'Saltar'),
      derecha(RB!, 'Cubrirse'),
      chico(L3!, 'Correr'),
      chico(LT!, 'Otro rival'),
      PAUSA,
    ],
  },
  carreras: {
    id: 'carreras',
    mueve: 'palanca',
    botones: [
      cara(LB!, 'Turbo'),
      cara(X!, 'Poder'),
      cara(Y!, 'Poder atrás'),
      // Queda puesto: con el pulgar en el acelerador no se podría derrapar ni tirar nada.
      cara(A!, 'Acelerar', { queda: true }),
      cara(RB!, 'Derrapar', { fuerte: true }),
      cara(B!, 'Frenar', { suelta: A! }),
      PAUSA,
    ],
  },
  tanques: {
    id: 'tanques',
    mueve: 'palanca',
    mira: { texto: 'Apuntar', toque: A! },
    botones: [
      izquierda(RB!, 'Mirar atrás'),
      izquierda(R3!, 'Al frente'),
      derecha(A!, 'Disparar', true),
      chico(LT!, 'Mirar a otro'),
      chico(SELECT!, 'Mapa'),
      PAUSA,
    ],
  },
};

/** Lo que hace falta saber de la pantalla. */
export interface Situacion {
  actual: IdJuego | null;
  /** Se está jugando algo que no son las peleas, sin menú ni pausa. */
  enCurso: boolean;
  flujo: Pick<EstadoFlujo, 'pantalla' | 'modo'>;
  pausado: boolean;
  /** Está abierta la hoja del QR. */
  panel: boolean;
  /** Está abierta la prueba de botones de Controles. */
  probando: boolean;
}

const enPelea = (modo: EstadoFlujo['modo']): Momento =>
  modo === 'practica' || modo === 'equipos' ? modo : 'pelea';

export function momentoDe(s: Situacion): Momento {
  if (s.panel) return 'menu';
  if (s.actual !== null && s.actual !== 'peleas')
    return s.enCurso && s.actual !== 'minis' ? s.actual : 'menu';
  if (s.probando) return 'pelea';
  const { pantalla, modo } = s.flujo;
  if (pantalla === 'pelea') return s.pausado ? 'menu' : enPelea(modo);
  if (pantalla === 'seleccion' && modo === 'dos') return 'seleccion';
  if (pantalla === 'mapa' && modo !== 'practica') return 'mapa';
  return 'menu';
}

/** Cómo se llama en el celular cada botón del juego en el que se está, para las ayudas y los carteles. */
const nombres = new Map<Momento, Readonly<Record<number, string>>>();
export function nombresDePad(
  s: Pick<Situacion, 'actual' | 'flujo'>,
): Readonly<Record<number, string>> {
  const momento =
    s.actual === null || s.actual === 'peleas' || s.actual === 'minis'
      ? enPelea(s.flujo.modo)
      : s.actual;
  let n = nombres.get(momento);
  if (!n) {
    n = Object.fromEntries(PADS[momento].botones.map((b) => [b.i, b.texto]));
    nombres.set(momento, n);
  }
  return n;
}

export const DETALLE: Partial<Record<Momento, string>> = {
  carreras: 'El acelerador queda puesto; Frenar lo suelta',
  tanques: 'Un toque en Apuntar también dispara',
};
