/** Los números del todos contra todos. Los de los golpes salen de cada ficha. */
import type { AttackSlot } from '../../engine/types';

export const TICKS = 60;
export const MAX_PELEADORES = 8;

/** Acá pegan de varios lados: con la vida de siempre se terminaba en veinte segundos. */
export const VIDA_DE_MAS = 1.6;
/** "3, 2, 1" antes de empezar, y cuánto se ve el final. */
export const TICKS_CUENTA = TICKS * 3;
export const TICKS_FIN = TICKS * 3.5;
/** Después de esto gana el que quedó más entero. */
export const SEGUNDOS = 180;
/** Un K.O. se queda tirado este rato y después lo sacan. */
export const TICKS_TIRADO = TICKS * 3;

/* ---------- Apuntar ---------- */

/** Hasta dónde se da vuelta solo para pegarle a alguien (m). */
export const ALCANCE_DE_APUNTAR = 3;
/** Hasta dónde se persigue al elegido a mano. */
export const ALCANCE_FIJO = 7;
/** Con esto de ventaja se cambia de blanco: si no, bailaría entre dos que están a la par. */
export const APEGO = 0.5;
/** El paso que da al pegar para llegar al que está un poco lejos: hasta dónde (m) y qué tan rápido. */
export const PASO_DESDE = 0.9;
export const PASO_MAXIMO = 0.2;

/* ---------- Agarres ---------- */

/** A qué distancia agarra (m, entre centros). */
export const ALCANCE_DE_AGARRE = 1.45;
/** Cuánto lo separa del cuerpo al que tiene agarrado. */
export const BRAZO = 0.84;
/** Lo que aguanta teniéndolo, y cuánto le descuenta cada botón que aprieta el otro. */
export const TICKS_DE_AGARRE = 150;
export const FORCEJEO = 7;
/** Apretando agarrar en este rato, zafa de una. */
export const TICKS_DE_ZAFAR = 14;
export const RODILLAZO = 4;
export const TICKS_ENTRE_RODILLAZOS = 15;
export const MAX_RODILLAZOS = 4;
export const ESTAMPADA = 13;
/** Con furia, la estampada es de las que se cuentan. */
export const ESTAMPADA_CON_FURIA = 24;
/** Arrastrándolo se camina a esta parte de la velocidad. */
export const ARRASTRE = 0.55;

/* ---------- Lanzamientos ---------- */

export const LANZAMIENTO = 6;
/** Velocidad (m/tick), ticks que la mantiene y desde qué altura sale. */
export const VUELO = 0.19;
export const VUELO_CON_FURIA = 0.25;
export const TICKS_DE_VUELO = 17;
export const ALTO_DE_VUELO = 0.75;
/** Contra una pared o un mueble. Este sí puede dejar K.O. */
export const PORRAZO = 12;
export const PORRAZO_CON_FURIA = 17;
/** Al que se come el cuerpo que viene volando, y al que vuela. */
export const ATROPELLO = 6;
export const GOLPE_DEL_QUE_ATROPELLA = 3;
export const ANCHO_DE_ATROPELLO = 0.8;

/* ---------- La gente ---------- */

/** Cuánto lo atontan y con qué fuerza lo devuelven al medio. */
export const TICKS_DE_GENTE = 34;
export const EMPUJON_DE_GENTE = 0.3;

/* ---------- Que nadie quede encerrado ---------- */

/** Golpes seguidos, sean de uno o de varios, antes de caer al piso. */
export const MAX_COMBO = 6;
/** Al levantarse no le pueden pegar por este rato (lo pierde si ataca). */
export const TICKS_DE_RESPIRO = 26;

/* ---------- Furia ("¡SE PUDRIÓ!") ---------- */

export const TICKS_DE_FURIA = TICKS * 8;
/** Puntos de más de fuerza y de defensa mientras dura. */
export const FUERZA_DE_FURIA = 3;
export const DEFENSA_DE_FURIA = 5;
/** El grito empuja a los que estén así de cerca (m). */
export const GRITO = 1.9;
export const FUERZA_DEL_GRITO = 0.3;
export const TICKS_DEL_GRITO = 22;
/** Bajar a alguien carga esta parte de la barra. */
export const BARRA_POR_BAJAR = 0.3;

/** Los que barren: le pegan a todos los que agarran, no solo al primero. */
export const BARREN: ReadonlySet<AttackSlot> = new Set(['kick_heavy', 'crouch_kick', 'special']);
