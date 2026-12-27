/** Tipos del motor de carreras. TypeScript puro: sin React ni Three. */

/** Lo que pide un piloto en un tick. El motor compara con el tick anterior para saber qué se apretó. */
export interface Volante {
  acelera: boolean;
  frena: boolean;
  /** De -1 (derecha) a 1 (izquierda). */
  giro: number;
  /** Salta y, si cae girando, derrapa mientras se mantiene. */
  derrapa: boolean;
  turbo: boolean;
  poder: boolean;
}

export const VOLANTE_SUELTO: Volante = Object.freeze({
  acelera: false,
  frena: false,
  giro: 0,
  derrapa: false,
  turbo: false,
  poder: false,
});

export type Poder = 'hotfix' | 'bug' | 'barril' | 'charco' | 'firewall' | 'lag';
export type Dificultad = 'facil' | 'normal' | 'dificil';

/** Números de la ficha del personaje, de 1 a 10. */
export interface Stats {
  velocidad: number;
  fuerza: number;
  aguante: number;
}

export interface Corredor {
  id: string;
  stats: Stats;
  humano: boolean;
}

/** Un punto de la pista ya muestreada; van separados siempre por la misma distancia. */
export interface Muestra {
  x: number;
  y: number;
  z: number;
  /** Hacia dónde va la pista (unitario). */
  tx: number;
  tz: number;
  /** Medio ancho del asfalto. */
  mitad: number;
  /** Banquina de cada lado, desde el borde del asfalto hasta la pared. */
  izq: number;
  der: number;
  /** Curvatura (1 / radio): positiva dobla a la izquierda. */
  curva: number;
  /** Por dónde conviene pasar: metros desde el medio, positivo a la izquierda. */
  linea: number;
}

export type TipoRampa = 'rampa' | 'lomo';
export interface Rampa {
  tipo: TipoRampa;
  /** Dónde empieza, en metros desde la largada. */
  s: number;
  largo: number;
  alto: number;
  /** Entre qué costados está: metros desde el medio, positivo a la izquierda. */
  desde: number;
  hasta: number;
}

/** Algo para juntar que está siempre en el mismo lugar. */
export interface Juntable {
  s: number;
  d: number;
  x: number;
  y: number;
  z: number;
  /** Tick en el que vuelve a aparecer. */
  vuelve: number;
}

export interface Pista {
  id: string;
  /** Metros de una vuelta. */
  largo: number;
  /** Metros entre dos muestras. */
  paso: number;
  muestras: readonly Muestra[];
  rampas: readonly Rampa[];
  cajas: readonly Omit<Juntable, 'vuelve'>[];
  empanadas: readonly Omit<Juntable, 'vuelve'>[];
}

export interface Kart {
  id: string;
  /** Lugar en `Carrera.karts`. */
  n: number;
  humano: boolean;
  x: number;
  y: number;
  z: number;
  /** Dirección en la que avanza (radianes; 0 es +z y crece hacia la izquierda). */
  rumbo: number;
  /** Metros por segundo hacia adelante; negativa, marcha atrás. */
  vel: number;
  vy: number;
  enPiso: boolean;
  /** Empujón de un choque, que se va gastando. */
  ex: number;
  ez: number;
  /** Cuánto se cruza el kart respecto de para dónde va (solo se ve). */
  desvio: number;
  /** Metros desde la largada, sin cortar por vuelta: así se sabe quién va ganando. */
  avance: number;
  /** Lo más lejos que llegó: las vueltas se cuentan con esto. */
  record: number;
  /** El mismo, en el tick anterior: al pasar por la meta sube de vuelta. */
  previoRecord: number;
  /** Lugar en la pista: metros en la vuelta y desde el medio. */
  s: number;
  d: number;
  /** Muestra más cercana. */
  i: number;
  /** Tiene las ruedas afuera del asfalto. */
  afuera: boolean;
  giro: number;

  /** 0 si no derrapa; si no, para qué lado. */
  derrape: -1 | 0 | 1;
  /** Barra del turbo del derrape, de 0 a 1. */
  carga: number;
  /** Turbos encadenados en este derrape. */
  cadena: number;
  /** Se pasó de la zona roja: hasta el próximo derrape no carga. */
  ahogado: boolean;
  /** Ticks de turbo que quedan. */
  turbo: number;
  /** Ticks en el aire. */
  aire: number;
  /** Ticks girando en trompo por un golpe. */
  trompo: number;
  /** Ticks en los que no le pueden pegar. */
  intocable: number;
  /** Ticks de firewall. */
  escudo: number;
  /** Ticks con lag. */
  lag: number;
  /** Ticks sin poder arrancar, por acelerar de más en la largada. */
  calado: number;
  /** Ticks seguidos acelerando antes del verde. */
  previa: number;

  poder: Poder | null;
  /** Ticks que le faltan a la ruleta para dar un poder. */
  ruleta: number;
  empanadas: number;

  puesto: number;
  /** Tick en el que cruzó la meta. */
  llegada: number | null;
  /** Tick en el que empezó la vuelta actual y la mejor hasta ahora, en ticks. */
  desdeVuelta: number;
  mejorVuelta: number | null;
  /** Ticks seguidos yendo al revés. */
  contramano: number;

  /** Multiplicadores que salen de la ficha. */
  tope: number;
  arranque: number;
  masa: number;
  /** Cuánto le dura un golpe. */
  flojera: number;

  antes: Volante;
  /** Memoria del piloto automático. */
  cpu: MemoriaCpu;
  /** Dónde estaba en el tick anterior, para dibujar entre medio. */
  previo: { x: number; y: number; z: number; rumbo: number; desvio: number };
}

export interface MemoriaCpu {
  /** Cuánto se corre de la línea ideal. */
  carril: number;
  /** Ticks hasta elegir otro carril. */
  cambio: number;
  /** Ticks desde que tiene un poder. */
  conPoder: number;
  /** A qué altura de la barra tira el turbo en este derrape. */
  punto: number;
  trabado: number;
  reversa: number;
}

/** Un poder que anda por la pista. */
export interface Tiro {
  id: number;
  tipo: 'bug' | 'barril';
  duenio: number;
  /** A quién persigue el bug. */
  blanco: number | null;
  x: number;
  y: number;
  z: number;
  rumbo: number;
  vel: number;
  s: number;
  d: number;
  i: number;
  /** Metros recorridos. */
  hecho: number;
  vida: number;
}

export interface Charco {
  id: number;
  duenio: number;
  x: number;
  y: number;
  z: number;
  s: number;
  d: number;
  vida: number;
  /** Ticks en los que todavía no moja al que lo tiró. */
  seguro: number;
}

/** Cosas que pasaron en un tick, para el sonido, los carteles y las chispas. */
export type Suceso =
  | { tipo: 'semaforo'; luz: 1 | 2 | 3 }
  | { tipo: 'verde' }
  | { tipo: 'salto'; kart: number }
  | { tipo: 'aterriza'; kart: number; aire: number }
  | { tipo: 'turbo'; kart: number; de: 'derrape' | 'salto' | 'poder' | 'largada'; cadena: number }
  | { tipo: 'ahogado'; kart: number }
  | { tipo: 'pared'; kart: number; fuerza: number }
  | { tipo: 'choque'; kart: number; otro: number }
  | { tipo: 'caja'; kart: number; x: number; y: number; z: number }
  | { tipo: 'empanada'; kart: number }
  | { tipo: 'poder'; kart: number; poder: Poder }
  | { tipo: 'usa'; kart: number; poder: Poder }
  | { tipo: 'golpe'; kart: number; autor: number | null; con: Tiro['tipo'] | 'charco' }
  | { tipo: 'escudo'; kart: number }
  | { tipo: 'vuelta'; kart: number; vuelta: number; ticks: number; mejor: boolean }
  | { tipo: 'llegada'; kart: number; puesto: number };

export interface Carrera {
  tick: number;
  /** En `largada` nadie se mueve. */
  fase: 'largada' | 'carrera';
  pista: Pista;
  vueltas: number;
  dificultad: Dificultad;
  karts: Kart[];
  /** Índices de `karts`, del primero al último. */
  orden: number[];
  cajas: Juntable[];
  empanadas: Juntable[];
  tiros: Tiro[];
  charcos: Charco[];
  sucesos: Suceso[];
  /** Estado del azar: con la misma semilla y los mismos volantes sale la misma carrera. */
  azar: number;
  /** Para numerar tiros y charcos. */
  correlativo: number;
}
