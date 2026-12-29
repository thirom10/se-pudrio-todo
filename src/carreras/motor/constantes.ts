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
/** Cuánto sube el tope con turbo, según el nivel. Un turbo arriba de otro sube uno. */
export const EMPUJE_TURBO = [1, 1.28, 1.37, 1.46] as const;
export const NIVEL_MAXIMO = 3;
/** Contra la pared con más de esto se pierde el turbo. */
export const PARED_FUERTE = 0.45;

/** Rebufo: entre qué distancias atrás de otro (m), qué tan alineado y a partir de qué velocidad. */
export const REBUFO_DESDE = 2;
export const REBUFO_HASTA = 13;
export const REBUFO_ANCHO = 1.5;
export const REBUFO_VEL = 15;
/** Ticks pegado atrás hasta el empujón, y cuánto dura. */
export const TICKS_REBUFO = 80;
export const TURBO_REBUFO = 60;

/** Las flechas del piso: medio ancho, largo, turbo que dan y ticks hasta que sirve otra. */
export const FLECHA_ANCHO = 1.9;
export const FLECHA_LARGO = 7;
export const TURBO_FLECHA = 55;
export const ENTRE_FLECHAS = 45;

/** Trucos: desde qué altura se pueden hacer, cuánto tardan y qué dan al caer. */
export const ALTO_DE_TRUCO = 0.6;
export const TICKS_DE_TRUCO = 22;
export const TURBO_TRUCO = 85;
/** Ticks en el aire para que la caída dé turbo; sin truco, apenas. */
export const VUELO_LARGO = 30;
export const TURBO_CAIDA = 22;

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
