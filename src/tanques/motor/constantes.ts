/**
 * Los números de los tanques. Son los del juego de tanques visto de arriba, con el laberinto agrandado una
 * vez y media para que entre una persona arriba del tanque: las proporciones y los tiempos son los mismos.
 */
export const TICKS = 60;
export const DT = 1 / TICKS;
/** Los que entran en una sala: es lo que aguanta el servidor. */
export const MAX_TANQUES = 8;

/* ---------- Laberinto (m) ---------- */

export const CELDA = 6;
export const GROSOR = 0.45;
/** Chance de dejar un callejón sin salida: ahí te acorralan. */
export const CALLEJON = 0.1;
/** Paredes que se sacan de más, en proporción a las celdas, para que haya rodeos. */
export const RODEOS = 0.15;

/* ---------- Tanques ---------- */

/** Radio con el que choca y con el que le pegan. */
export const RADIO = 1.05;
export const VEL = 6.3;
/** Marcha atrás va a esta parte de la velocidad. */
export const ATRAS = 0.7;
/** Cuánto tarda en agarrar velocidad (m/s²). */
export const ARRANQUE = 34;
export const GIRO = 2.7;
/** El giro arranca de a poco, así con un toquecito se apunta fino, y frena en seco (rad/s²). */
export const ARRANQUE_GIRO = 15;
export const FRENO_GIRO = 45;

/* ---------- Tiros ---------- */

export const BALA = { vel: 12.75, radio: 0.2, vida: 5 * TICKS } as const;
export const MAX_BALAS = 5;
export const ENTRE_BALAS = 17;
/** Del medio del tanque a la punta del cañón. */
export const CANON = 1.425;
/** Al salir, el tiro propio no pega por este rato. */
export const GRACIA = 7;

/* ---------- Poderes ---------- */

export const LASER = { largo: 105, rebotes: 8, espera: 24 } as const;
export const MISIL = {
  vel: 9,
  radio: 0.3,
  vida: 12 * TICKS,
  gracia: 72,
  /** Va derecho este rato y después busca. */
  derecho: 24,
  giro: 5,
} as const;
export const RAFAGA = { vel: 16.5, radio: 0.12, vida: 132, cada: 4, desvio: 0.09 } as const;
export const GRANADA = { vel: 9, radio: 0.33, vida: 210, minimo: 15 } as const;
export const ESQUIRLA = { cuantas: 18, vel: 15, radio: 0.1, vida: 48 } as const;
export const MINA = { arma: 72, pisa: 1.5, alcance: 2.7 } as const;
/** Lo que se puede guardar un poder sin usarlo. */
export const GUARDA_PODER = 20 * TICKS;

export const CAJA = { radio: 0.68, desde: 3 * TICKS, hasta: 6 * TICKS } as const;
export const maxCajas = (tanques: number): number => Math.min(4, 1 + Math.ceil(tanques / 3));

/* ---------- Partida ---------- */

/** Antes de cada ronda: se ve el laberinto de arriba y la cámara baja al tanque. */
export const TICKS_CUENTA = TICKS * 3;
/** Queda uno: se espera esto por si lo agarra algo que quedó dando vueltas. */
export const TICKS_DEFINIDA = TICKS * 3;
export const TICKS_FIN = TICKS * 4;
/** Después de esto el radar muestra a todos, para que nadie gane escondido. */
export const TICKS_SIN_ESCONDITE = TICKS * 60;
/** Y después de esto la ronda se corta sin ganador. */
export const TICKS_DE_RONDA = TICKS * 240;

/* ---------- Radar ---------- */

/** El que dispara queda marcado este rato. */
export const TICKS_DELATADO = 90;
/** Hasta dónde se escucha el motor de otro (m). */
export const SE_ESCUCHA = 9;
