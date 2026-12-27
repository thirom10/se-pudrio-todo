/** Números del motor de carreras: metros, segundos y ticks de 1/60. */
export const TICKS = 60;
export const DT = 1 / TICKS;

export const GRAVEDAD = 26;
/** Velocidad máxima de un kart promedio, en m/s. */
export const VEL_MAX = 25;
export const ACELERACION = 17;
export const FRENO = 34;
export const REVERSA = 8;
/** Lo que se frena solo al soltar el acelerador. */
export const ROCE = 6;
/** Radianes por segundo con el volante a fondo. */
export const GIRO = 1.45;
/** En el derrape: lo que dobla solo, y lo que suma o resta el volante. */
export const GIRO_DERRAPE = 1.15;
export const AJUSTE_DERRAPE = 0.95;
/** Hace falta ir a esta velocidad para derrapar. */
export const VEL_DERRAPE = 10;
export const SALTITO = 3.6;

/** Ticks que tarda en llenarse la barra del derrape. */
export const TICKS_CARGA = 54;
/** Desde acá la barra está en rojo y da turbo. */
export const ZONA_ROJA = 0.55;
export const MAX_CADENA = 3;
export const MAX_TURBO = 210;
/** Cuánto sube el tope con turbo. */
export const EMPUJE_TURBO = 1.32;

export const AFUERA = 0.56;
export const CON_LAG = 0.62;

/** Medio ancho de un kart contra la pared y contra otro. */
export const RADIO_PARED = 0.75;
export const RADIO_KART = 0.92;

export const MAX_EMPANADAS = 10;
export const EMPANADAS_POR_GOLPE = 3;
/** m/s que suma cada empanada. */
export const VEL_POR_EMPANADA = 0.13;

export const TICKS_LARGADA = 240;
/** Acelerando entre estos ticks antes del verde se sale con turbo; con más, se ahoga. */
export const LARGADA_JUSTA = [12, 48] as const;
export const LARGADA_PASADA = 90;

export const TICKS_RULETA = 75;
export const VUELVE_CAJA = 150;
export const VUELVE_EMPANADA = 600;
