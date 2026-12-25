/**
 * Ficha de personaje: el contrato entre "una carpeta en `src/characters/`" y el motor.
 *
 * Agregar un personaje es copiar una carpeta y completar `ficha.ts`; nunca hay que tocar
 * `src/engine/`. Las unidades son las del motor (`src/engine/types.ts`): metros, ticks de
 * 60 Hz, daño sobre 100 puntos de vida, cajas medidas desde los pies mirando hacia la derecha.
 */
import type {
  AttackData,
  AttackLevel,
  AttackSlot,
  Box,
  FighterDefinition,
  FrameBox,
  MotionDirection,
  SpecialInput,
  SpecialProjectile,
  XrayScript,
} from '../engine/types';

/** Direcciones y botones válidos de `especial.entrada`. */
const DIRECCIONES: readonly MotionDirection[] = [
  'down',
  'forward',
  'back',
  'up',
  'down-forward',
  'down-back',
];
const BOTONES = ['punchLight', 'punchHeavy', 'kickLight', 'kickHeavy', 'punch', 'kick'] as const;

/** Las ocho ranuras de ataque del motor, en el orden en que se leen en la ficha. */
export const RANURAS = [
  'punch_light',
  'punch_heavy',
  'kick_light',
  'kick_heavy',
  'crouch_punch',
  'crouch_kick',
  'grab',
  'special',
] as const satisfies readonly AttackSlot[];

/** Nombre de carpeta: minúscula, sin tildes, sin espacios, sin guiones bajos. */
const ID = /^[a-z][a-z0-9]*(-[a-z0-9]+)*$/;
/** Color hexadecimal de 3 o 6 dígitos, para el modelo de bloques provisorio. */
const HEX = /^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/;

export interface FichaStats {
  /** 1 a 10; va a `speed` del motor. */
  velocidad: number;
  /** 1 a 10; va a `strength` del motor. */
  fuerza: number;
  /** 1 a 10; va a `stamina` del motor. */
  aguante: number;
}

/** Movimiento especial, el que no cabe en un puño o una patada. */
export interface FichaEspecial {
  nombre: string;
  descripcion: string;
  /** Ranura del motor que lo ejecuta; normalmente `special`. */
  ranura: AttackSlot;
  /** Frame data propio; si falta se usa el de `ataques[ranura]`. */
  datos?: AttackData;
  /** Secuencia de entrada, por ejemplo `{ motion: ['down', 'forward'], button: 'punch' }` (↓ → + puño). */
  entrada?: SpecialInput;
  /**
   * Cómo se ve en pelea (solo la escena, el motor no lo usa): `embestida` (carga con el hombro),
   * `barrida` (barrida baja al ras del piso), `palma` (empujón de sumo con la mano abierta),
   * `panzazo` (se tira con la panza), `patada` (patada alta), `lanzar` (tira algo por arriba del
   * hombro) o `revolear` (lo larga desde abajo, en arco). Si falta, `patada`.
   */
  pose?: PoseEspecial;
  /** Si el especial es tirar algo: el objeto pega por él y no hace falta hitbox. */
  proyectil?: FichaProyectil;
}

/**
 * Objeto que sale volando de la mano en el primer tick activo y pega con el daño del ataque (la cuarta
 * parte si lo bloquean). Si no le pega a nadie queda en el piso y cualquiera lo puede levantar con H.
 */
export interface FichaProyectil {
  /** Qué es (`src/scenes/objetos.ts`): `botella`, `llave`, `casco`... */
  tipo: string;
  /** Se rompe contra el piso y deja una mancha, en vez de quedar tirado. */
  mancha?: 'cerveza';
  /** Velocidad de salida en m/tick; default 0.16. */
  velocidad?: number;
  /** Cuánto sale para arriba, en m/tick; default 0.04. Más arco pasa por encima de un agachado. */
  arco?: number;
}

/**
 * Especial adicional, con su propia secuencia y frame data (issue: botella de Thiago).
 * El motor lo corre en la ranura `special`; `FighterSnapshot.specialId` vale su `id` mientras dura.
 */
export interface FichaEspecialExtra {
  /** Id corto en minúscula (por ejemplo `botella`); no puede ser `special` ni repetirse. */
  id: string;
  nombre: string;
  descripcion: string;
  /** Secuencia relativa a hacia dónde mira, por ejemplo ↓ ← + puño. Obligatoria. */
  entrada: SpecialInput;
  /** Frame data propio. Con `proyectil` puede no tener hitboxes (pega el objeto, no el cuerpo). */
  datos: AttackData;
  /** Cómo se ve en pelea (solo la escena), como en `FichaEspecial.pose`. Si falta, `patada`. */
  pose?: PoseEspecial;
  /** Lo que tira, como en `FichaEspecial.proyectil`. */
  proyectil?: FichaProyectil;
}

/** Animaciones disponibles para un especial (`FichaEspecial.pose`). */
export const POSES_ESPECIAL = [
  'embestida',
  'barrida',
  'patada',
  'palma',
  'panzazo',
  'lanzar',
  'revolear',
] as const;
export type PoseEspecial = (typeof POSES_ESPECIAL)[number];

/** La cinemática que se dispara con la barra llena. */
export interface FichaXray {
  nombre: string;
  descripcion: string;
  /** Animaciones `xray_*` del `.glb`, en el orden en que se reproducen (docs/ARTE.md). */
  animaciones: readonly string[];
  /**
   * **Ignorado** desde el issue #6: el X-ray hace siempre el 30% de la vida máxima del rival,
   * igual para todos (`XRAY_DAMAGE_RATIO` del motor). Queda opcional por compatibilidad.
   */
  daño?: number;
  /** Cinemática completa del X-ray (issue #30); la escribe el guion de la escena. */
  guion?: Guion;
}

/** Frases grabadas en `voces/`; las strings son la referencia de lo que dice. */
export interface FichaFrases {
  intro: readonly string[];
  victoria: readonly string[];
  derrota: readonly string[];
  golpe: readonly string[];
  /** Chiste que suelta al cargar el especial; opcional. */
  especial?: readonly string[];
}

/** Final del personaje: la escena de victoria actuada y su descripción en texto. */
export interface FichaFinal {
  /** Qué pasa en el final, en una o dos oraciones; respaldo si no hay `guion`. */
  texto: string;
  /** Ids de otros personajes que aparecen (por ejemplo `esmeralda` en el final de Juan). */
  personajes?: readonly string[];
  /** La escena de victoria actuada (issue #31); ver docs/PERSONAJE.md. */
  guion?: Guion;
}

// ---------------------------------------------------------------------------------------------
// Guiones de cinemática (victorias y X-ray). Sólo datos: los interpreta `src/scenes/guion/`.
//
// Sistema de coordenadas del guion, en metros: el origen es donde está `yo` al empezar, +x es
// "adelante" (hacia donde está el rival), -x "atrás", z hacia la cámara, y hacia arriba. La
// escena lo espeja sola si el dueño de la ficha peleaba del otro lado. Tiempos en ticks (60/s).
// ---------------------------------------------------------------------------------------------

/**
 * Quién actúa: `'yo'` (el dueño de la ficha), `'rival'`, o el id de un personaje declarado en
 * `Guion.invitados` (por ejemplo `'esmeralda'`).
 */
export type ActorGuion = string;

/** Un punto del guion, en metros. */
export interface PuntoGuion {
  /** Adelante (+) / atrás (-). */
  x?: number;
  /** Altura; sólo la usa la utilería (los actores siempre pisan el piso). Default 0. */
  y?: number;
  /** Hacia la cámara (+) / hacia el fondo (-). Default 0. */
  z?: number;
  /**
   * A la derecha (+) / izquierda (-) de `yo`, se suma a `z`. A diferencia de `z` no se espeja:
   * sirve cuando importa con qué mano pega (un gancho de derecha tira al otro a la izquierda).
   */
  lat?: number;
  /** Si está, el punto es relativo a la posición de ese actor en el tick del paso. */
  desde?: ActorGuion;
}

/** Para dónde mira: adelante (+x), atrás (-x), a cámara, o hacia otro actor. */
export type MirarGuion = 'adelante' | 'atras' | 'camara' | { a: ActorGuion };

/**
 * Encuadres con nombre (todos siguen a los actores mientras se mueven):
 * - `general`: todos los actores visibles.
 * - `plano`: plano medio de `de`, desde adelante y al costado.
 * - `primer_plano`: la cara de `de`.
 * - `seguir`: plano abierto que acompaña a `de` cuando camina.
 * - `dos`: los dos actores `de` y `con`.
 */
export type EncuadreGuion = 'general' | 'plano' | 'primer_plano' | 'seguir' | 'dos';

/** Vuelta de cámara alrededor del punto medio entre `de` y `con`, durante la `duracion` del paso. */
export interface OrbitaGuion {
  /** Ángulo en grados: 0 es la cámara de siempre (de costado), 90 detrás de `con`. */
  desde: number;
  hasta: number;
  radio: number;
  radioHasta?: number;
  altura: number;
  alturaHasta?: number;
  /** Altura a la que mira. Default 1,3. */
  mira?: number;
}

/** Cómo avanza un movimiento: parejo, fuerte y después frena, de menos a más, o suave en las puntas. */
export type RitmoGuion = 'parejo' | 'frena' | 'acelera' | 'suave';
export const RITMOS_GUION: readonly RitmoGuion[] = ['parejo', 'frena', 'acelera', 'suave'];

export interface CamaraGuion {
  encuadre?: EncuadreGuion;
  /** Actor del encuadre; default el `actor` del paso, o `yo`. */
  de?: ActorGuion;
  /** Segundo actor del encuadre `dos`; default `rival`. */
  con?: ActorGuion;
  /** Posición explícita de la cámara [x, y, z] en metros, relativa a `de` si está, si no al origen. */
  pos?: readonly [number, number, number];
  /** Punto al que mira [x, y, z], con la misma referencia que `pos`. */
  mira?: readonly [number, number, number];
  /** Actor de referencia de `mira`, si no es el mismo que el de `pos`. */
  miraDe?: ActorGuion;
  /** La tercera coordenada de `pos` y `mira` es "a la derecha de `yo`" (ver `PuntoGuion.lat`). */
  lateral?: boolean;
  /** `pos` y `mira` son relativas a este objeto de utilería: la cámara lo acompaña. */
  objeto?: string;
  /** A dónde viaja la cámara durante la `duracion` del paso. */
  hasta?: {
    pos?: readonly [number, number, number];
    mira?: readonly [number, number, number];
    fov?: number;
  };
  orbita?: OrbitaGuion;
  /** Campo visual en grados (más chico = más zoom). Default el de la pelea. */
  fov?: number;
  /** Inclinación de la cámara en grados. */
  inclina?: number;
  /** Corte: aparece directo en el encuadre, sin barrido. */
  corte?: boolean;
  /**
   * Rapidez con la que la cámara llega al encuadre (1 lento, 5 rápido). Default 2,5; con `corte`,
   * `hasta`, `orbita` u `objeto` va exacta.
   */
  rapidez?: number;
}

/** Una frase dicha: sale como subtítulo abajo con el nombre de quien habla. */
export interface DichoGuion {
  texto: string;
  /** Quién habla; default el `actor` del paso, o `yo`. */
  quien?: ActorGuion;
  /** Nombre del audio en `voces/` de quien habla (sin extensión); si no existe, sólo subtítulo. */
  voz?: string;
}

/**
 * Qué le pasa a un objeto de utilería:
 * - `aparecer`: aparece en `en`, o en la mano de `de` si no hay `en`.
 * - `mover`: va hasta `en` durante la `duracion` del paso.
 * - `mano`: pasa a la mano derecha de `de` (default el `actor` del paso).
 * - `ajustar`: cambia `giro` (en la `duracion` del paso) sin moverse de donde está.
 * - `romper`: se rompe donde está, o en `en` (la escena dibuja los pedazos).
 * - `desaparecer`: se va.
 */
export type AccionUtileria = 'aparecer' | 'mover' | 'mano' | 'ajustar' | 'romper' | 'desaparecer';

export type AgarreGuion = 'derecha' | 'ambas' | 'boca' | 'cabeza' | 'montura';

export interface UtileriaGuion {
  /** Identifica el objeto a lo largo del guion (por ejemplo `'lata'`). */
  id: string;
  /** Tipo de objeto: `'cerveza'`, `'barril'`, `'bolsa_papas'`...; obligatorio al `aparecer`. */
  tipo?: string;
  accion: AccionUtileria;
  en?: PuntoGuion;
  /** Actor en cuya mano aparece o queda. */
  de?: ActorGuion;
  /**
   * Dónde lo lleva: en la mano derecha (default), entre las dos, en la `boca`, arriba de la `cabeza`, o
   * como `montura`: va
   * pegado a su cuerpo desde los pies y se mueve, gira y se vuelca con él (una moto, las llamas).
   */
  agarre?: AgarreGuion;
  /** En la mano, cuelga derecho (como una bolsa) en vez de girar con el brazo. */
  cuelga?: boolean;
  /** Giro en grados hacia adelante (como una rueda que avanza), al final del movimiento. */
  giro?: number;
  /** Suelto en el piso, para dónde apunta: 0 adelante, y crece para el mismo lado que `girar`. */
  rumbo?: number;
  /** `mover`: de dónde sale; default, de donde está. */
  salida?: PuntoGuion;
  /** `mover`: altura extra a mitad de camino (tiro en arco), en metros. */
  arco?: number;
}

/** Hueso que se rompe; con `ninguno` se ve el esqueleto y está todo sano. */
export type HuesoGuion = 'craneo' | 'costillas' | 'pelvis' | 'ninguno';
export const HUESOS_GUION: readonly HuesoGuion[] = ['craneo', 'costillas', 'pelvis', 'ninguno'];

/** Golpe de X-ray: el motor reparte el daño total entre los golpes según su `peso`. */
export interface GolpeGuion {
  /** Ticks que se ve en rayos X. Default 42 (~0,7 s). */
  rayos?: number;
  /** Peso relativo del golpe (por ejemplo 8 + 8 + 14). */
  peso: number;
  /** Hueso que se pone rojo en el efecto de rayos X. */
  hueso: HuesoGuion;
  /** A quién le pega; default `rival`. */
  a?: ActorGuion;
}

/** Destello en el punto de contacto: chispas de un golpe, polvo de una caída o tierra. */
export type TipoImpacto = 'chispas' | 'polvo' | 'tierra';
export const TIPOS_IMPACTO: readonly TipoImpacto[] = ['chispas', 'polvo', 'tierra'];
export interface ImpactoGuion {
  en: PuntoGuion;
  tipo?: TipoImpacto;
  /** Tamaño, 1 es un golpe fuerte. Default 1. */
  fuerza?: number;
  /**
   * Onda expansiva: barre el piso, levanta polvo y papeles y hace temblar toda la oficina. 1 es un
   * gancho de los buenos; sin esto no hay onda.
   */
  onda?: number;
}

/**
 * `flash` de pantalla, `camara_lenta` (el guion avanza al 40%), `temblor` de cámara y `fundido`
 * a negro (para tapar un salto al terminar).
 */
export type EfectoGuion = 'flash' | 'camara_lenta' | 'temblor' | 'fundido';
export const EFECTOS_GUION: readonly EfectoGuion[] = [
  'flash',
  'camara_lenta',
  'temblor',
  'fundido',
];

/** Un paso de la línea de tiempo. Todo es opcional salvo `desde`; se combinan libremente. */
export interface PasoGuion {
  /** Tick en que empieza (0 = arranque del guion). */
  desde: number;
  /**
   * Ticks que dura: lo que tarda en caminar o moverse, cuánto se ve la frase (default según el
   * largo del texto), o cuánto duran el golpe y los efectos. Sin duración, mover es instantáneo.
   */
  duracion?: number;
  /** A quién afectan `pose`, `visible`, `mover` y `mirar`; default `yo`. */
  actor?: ActorGuion;
  /**
   * Pose o animación: las del modelo de bloques (`stand`, `point`, `win`, `drink`, `cheers`,
   * `wave`, `hug`, `ko`...) y, cuando estén, los nombres de animación del `.glb` (docs/ARTE.md).
   */
  pose?: string;
  /** Mostrar u ocultar al actor (los invitados arrancan ocultos). */
  visible?: boolean;
  /**
   * Ir hasta un punto en `duracion` ticks; `caminando` pone la animación de caminar. Con `y` queda a
   * esa altura (un salto, arriba de una cama) hasta el próximo `mover`; sin `y` vuelve al piso.
   */
  mover?: { a: PuntoGuion; caminando?: boolean };
  /** Cómo avanzan `mover`, `girar`, la utilería y la cámara de este paso. Default `parejo`. */
  ritmo?: RitmoGuion;
  mirar?: MirarGuion;
  /** Gira el cuerpo sobre sí mismo estos grados (respecto de para dónde mira) en `duracion` ticks. */
  girar?: number;
  /** Lo vuelca entero hacia adelante (+) o atrás (-) estos grados, en `duracion` ticks: -360, una voltereta. */
  volcar?: number;
  /** Qué tan chamuscado queda, de 0 a 1, en `duracion` ticks. */
  tizne?: number;
  camara?: CamaraGuion;
  linea?: DichoGuion;
  utileria?: UtileriaGuion;
  golpe?: GolpeGuion;
  efectos?: readonly EfectoGuion[];
  impacto?: ImpactoGuion;
  /** Puerta del frente: 0 cerrada, 1 abierta de par en par; se mueve en `duracion` ticks. */
  puerta?: number;
  /** Efecto de sonido sintetizado (`glu`, `puf`, `campanita`, `golpe`...); los desconocidos no suenan. */
  sonido?: string;
}

export interface Guion {
  /** Duración total en ticks (60 = 1 s). */
  duracion: number;
  /** Otros personajes que actúan, por id de carpeta; arrancan ocultos. */
  invitados?: readonly string[];
  /** Desde este tick se calla la radio hasta que termina la escena (si el guion trae su música). */
  callaMusicaDesde?: number;
  pasos: readonly PasoGuion[];
}

/** Dónde termina la entrada de `yo` y dónde está el otro (x, en metros desde el medio). */
export const ENTRADA_X = -2;

/** Colores del modelo de bloques provisorio, hasta que estén los modelos de Pollo. */
export interface FichaColores {
  /** Campera / remera. */
  primario: string;
  /** Pantalón. */
  secundario: string;
  piel: string;
  pelo?: string;
  /** Color del nombre en el HUD. */
  acento?: string;
}

export interface Ficha {
  /** Nombre de la carpeta: minúscula y sin tildes. */
  id: string;
  /** Nombre como se muestra en pantalla. */
  nombre: string;
  /** Qué hace en el grupo, en una línea. */
  rol: string;
  stats: FichaStats;
  /** Frame data de las ocho ranuras; `frames` y `damage` los define el motor. */
  ataques: Record<AttackSlot, AttackData>;
  especial: FichaEspecial;
  /** Especiales adicionales (opcional), cada uno con su secuencia. */
  especiales?: readonly FichaEspecialExtra[];
  xray: FichaXray;
  frases: FichaFrases;
  final: FichaFinal;
  /**
   * Cinemática de entrada, antes de la pelea. El origen es el medio del escenario y el personaje
   * termina en `ENTRADA_X`, mirando adelante; para el jugador 2 se espeja sola. Sin esto entra
   * caminando y dice su primera frase de `intro`.
   */
  entrada?: Guion;
  colores: FichaColores;
  /**
   * Cadenas de combo propias (issue #5): a qué ranuras cancela cada ataque al conectar.
   * Cada ranura que pongas reemplaza la de la tabla default del motor (`DEFAULT_CHAINS`).
   */
  cadenas?: Partial<Record<AttackSlot, readonly AttackSlot[]>>;
  /** `false` para los que sólo aparecen en cinemáticas. */
  jugable?: boolean;
  /** Ruta del `.glb` dentro de la carpeta; por convención `modelo.glb`. */
  modelo?: string;
  /** Carpeta de los audios grabados; por convención `voces`. */
  voces?: string;
}

export interface OpcionesValidacion {
  /** Nombre real de la carpeta, para comparar con `id`. */
  carpeta?: string;
}

export interface OpcionesAtaque {
  startup: number;
  active: number;
  recovery: number;
  damage: number;
  pushback: number;
  hitstun: number;
  blockstun: number;
  level?: AttackLevel;
  heavy?: boolean;
  knockdown?: boolean;
  /** Una sola caja durante toda la fase activa. */
  hitbox?: Box;
  /** Varias cajas con su ventana; si está, reemplaza a `hitbox`. */
  hitboxes?: readonly FrameBox[];
  hurtboxes?: readonly FrameBox[];
  /** Avance hacia adelante en m/tick durante startup y activo (embestidas, barridas). */
  advance?: number;
}

/**
 * Atajo para escribir un ataque sin repetir la estructura de `AttackData`.
 * Sin `hitboxes` explícitas, la caja cubre exactamente la fase activa.
 */
export function ataque(o: OpcionesAtaque): AttackData {
  const frames = { startup: o.startup, active: o.active, recovery: o.recovery };
  const hitboxes: readonly FrameBox[] =
    o.hitboxes ??
    (o.hitbox ? [{ from: o.startup, to: o.startup + o.active - 1, box: o.hitbox }] : []);
  const datos: AttackData = {
    frames,
    damage: o.damage,
    pushback: o.pushback,
    hitstun: o.hitstun,
    blockstun: o.blockstun,
    level: o.level ?? 'mid',
    heavy: o.heavy ?? false,
    hitboxes,
  };
  return o.knockdown || o.hurtboxes || o.advance
    ? {
        ...datos,
        ...(o.knockdown ? { knockdown: true } : {}),
        ...(o.hurtboxes ? { hurtboxes: o.hurtboxes } : {}),
        ...(o.advance ? { advance: o.advance } : {}),
      }
    : datos;
}

/**
 * El ataque que usa el especial: los `datos` de la ficha si los trae, si no el de la ranura.
 * Así una ficha puede tener un frame data rápido para la botonera y uno distinto para el especial.
 */
export function ataqueDelEspecial(ficha: Ficha): AttackData {
  return ficha.especial.datos ?? ficha.ataques[ficha.especial.ranura];
}

const proyectilDe = (p: FichaProyectil, datos: AttackData): SpecialProjectile => ({
  kind: p.tipo,
  damage: datos.damage,
  ...(p.mancha ? { hazard: p.mancha } : {}),
  ...(p.velocidad !== undefined ? { speed: p.velocidad } : {}),
  ...(p.arco !== undefined ? { lift: p.arco } : {}),
});

/** Lo que el motor necesita del personaje; el resto de la ficha es para la UI y las cinemáticas. */
export function fichaAFighter(ficha: Ficha): FighterDefinition {
  return {
    id: ficha.id,
    stats: {
      speed: ficha.stats.velocidad,
      strength: ficha.stats.fuerza,
      stamina: ficha.stats.aguante,
    },
    attacks: ficha.ataques,
    ...(ficha.cadenas ? { chains: ficha.cadenas } : {}),
    ...(ficha.especial?.entrada ? { specialInput: ficha.especial.entrada } : {}),
    ...(ficha.especial?.proyectil
      ? { specialProjectile: proyectilDe(ficha.especial.proyectil, ataqueDelEspecial(ficha)) }
      : {}),
    ...(ficha.especiales && ficha.especiales.length > 0
      ? {
          extraSpecials: ficha.especiales.map((e) => ({
            id: e.id,
            input: e.entrada,
            attack: e.datos,
            ...(e.proyectil ? { projectile: proyectilDe(e.proyectil, e.datos) } : {}),
          })),
        }
      : {}),
    ...(ficha.xray?.guion ? { xray: guionAXray(ficha.xray.guion) } : {}),
  };
}

/**
 * Lo que el motor necesita del guion de X-ray: la duración y, por cada paso con `golpe`, el tick
 * en que pega y su peso. El motor reparte el 30% de la vida máxima según esos pesos.
 */
export function guionAXray(guion: Guion): XrayScript {
  return {
    length: guion.duracion,
    hits: [...guion.pasos]
      .filter((p) => p.golpe)
      .sort((a, b) => a.desde - b.desde)
      .map((p) => ({ tick: p.desde, weight: p.golpe!.peso })),
  };
}

function esEntero(valor: unknown): valor is number {
  return typeof valor === 'number' && Number.isInteger(valor);
}

function validarNumero(
  donde: string,
  etiqueta: string,
  valor: number,
  minimo: number,
  errores: string[],
): void {
  if (!Number.isFinite(valor)) errores.push(`${donde}: ${etiqueta} no es un número`);
  else if (valor < minimo)
    errores.push(`${donde}: ${etiqueta} no puede ser menor que ${minimo} (${valor})`);
}

function validarStat(campo: keyof FichaStats, valor: number, errores: string[]): void {
  if (!Number.isFinite(valor) || !esEntero(valor)) {
    errores.push(`el stat ${campo} tiene que ser un entero de 1 a 10 (${valor})`);
  } else if (valor < 1 || valor > 10) {
    errores.push(`el stat ${campo} está fuera de la escala 1-10 (${valor})`);
  }
}

function validarCaja(donde: string, caja: Box, errores: string[]): void {
  if (!Number.isFinite(caja.w) || caja.w <= 0)
    errores.push(`${donde}: el ancho de la caja tiene que ser positivo`);
  if (!Number.isFinite(caja.h) || caja.h <= 0)
    errores.push(`${donde}: el alto de la caja tiene que ser positivo`);
}

function validarFrames(donde: string, lista: readonly FrameBox[], errores: string[]): void {
  for (const hb of lista) {
    if (!esEntero(hb.from) || !esEntero(hb.to)) {
      errores.push(
        `${donde}: los frames de la hitbox tienen que ser enteros (${hb.from}..${hb.to})`,
      );
    }
    validarCaja(donde, hb.box, errores);
  }
}

/**
 * Devuelve una lista de problemas legibles; vacía si la ficha está bien.
 * Se usa en `definirFicha` y en el registro, para que el error diga qué carpeta rompieron.
 */
export function validarFicha(ficha: Ficha, opciones: OpcionesValidacion = {}): string[] {
  const errores: string[] = [];

  const id = typeof ficha.id === 'string' ? ficha.id : String(ficha.id ?? '');
  if (!ID.test(id)) {
    errores.push(
      `el id «${id}» no sirve de nombre de carpeta: minúscula, sin tildes, sin espacios y sin guiones bajos`,
    );
  }
  if (opciones.carpeta && id !== opciones.carpeta) {
    errores.push(`el id «${id}» no coincide con la carpeta «${opciones.carpeta}»`);
  }
  if (!ficha.nombre?.trim()) errores.push('falta el nombre del personaje');
  if (!ficha.rol?.trim()) errores.push('falta el rol (una línea de quién es)');

  const stats = ficha.stats ?? { velocidad: NaN, fuerza: NaN, aguante: NaN };
  validarStat('velocidad', stats.velocidad, errores);
  validarStat('fuerza', stats.fuerza, errores);
  validarStat('aguante', stats.aguante, errores);

  const colores = ficha.colores ?? ({} as FichaColores);
  for (const [campo, valor] of Object.entries(colores)) {
    if (typeof valor === 'string' && !HEX.test(valor)) {
      errores.push(`el color ${campo} «${valor}» no es un hexadecimal tipo #1a2b3c`);
    }
  }

  validarXray(ficha, errores);
  validarFrases(ficha, errores);
  validarEspecial(ficha, errores);
  validarEspeciales(ficha, errores);

  if (!ficha.final?.texto?.trim()) errores.push('falta el texto del final');
  if (ficha.final?.guion) validarGuion('final.guion', ficha.final.guion, errores);
  if (ficha.xray?.guion) validarGuion('xray.guion', ficha.xray.guion, errores);
  if (ficha.entrada) validarGuion('entrada', ficha.entrada, errores);
  if (ficha.final?.personajes?.some((p) => !ID.test(p))) {
    errores.push('los personajes del final usan ids que no son nombre de carpeta');
  }

  const ataques = ficha.ataques ?? ({} as Record<AttackSlot, AttackData>);
  for (const ranura of RANURAS) {
    const dato = ataques[ranura] as AttackData | undefined;
    if (!dato) {
      errores.push(`falta el ataque de la ranura ${ranura}`);
      continue;
    }
    // Un especial de tirar algo no pega con el cuerpo.
    const tira = ranura === 'special' && ranura === ficha.especial?.ranura;
    validarAtaque(ranura, dato, errores, !(tira && ficha.especial.proyectil));
  }
  validarPesados(ataques, errores);
  validarCadenas(ficha.cadenas, errores);

  return opciones.carpeta ? errores.map((e) => `${opciones.carpeta}/ficha.ts: ${e}`) : errores;
}
function validarAtaque(
  ranura: string,
  dato: AttackData,
  errores: string[],
  exigirHitbox = true,
): void {
  const { startup, active, recovery } = dato.frames ?? { startup: 0, active: 0, recovery: 0 };
  for (const [campo, valor] of [
    ['startup', startup],
    ['active', active],
    ['recovery', recovery],
  ] as const) {
    if (!esEntero(valor))
      errores.push(`${ranura}: frames.${campo} tiene que ser un entero de ticks (${valor})`);
  }
  if (esEntero(active) && active <= 0)
    errores.push(`${ranura}: la fase activa tiene que durar al menos un tick`);

  validarNumero(ranura, 'el daño', dato.damage, 1, errores);
  validarNumero(ranura, 'el empuje', dato.pushback, 0, errores);
  validarNumero(ranura, 'el hitstun', dato.hitstun, 0, errores);
  validarNumero(ranura, 'el blockstun', dato.blockstun, 0, errores);

  if (!dato.hitboxes || dato.hitboxes.length === 0) {
    if (exigirHitbox) errores.push(`${ranura}: necesita al menos una hitbox`);
    return;
  }
  validarFrames(ranura, dato.hitboxes, errores);
  if (dato.hurtboxes) validarFrames(`${ranura} hurtbox`, dato.hurtboxes, errores);

  const inicio = startup;
  const fin = startup + active - 1;
  for (const hb of dato.hitboxes) {
    if (hb.from > hb.to) {
      errores.push(`${ranura}: la hitbox termina antes de empezar (from ${hb.from} > to ${hb.to})`);
    } else if (
      esEntero(startup) &&
      esEntero(active) &&
      active > 0 &&
      (hb.from < inicio || hb.to > fin)
    ) {
      errores.push(
        `${ranura}: la hitbox ${hb.from}..${hb.to} está afuera de la fase activa ${inicio}..${fin}`,
      );
    }
  }
}

/** Regla de diseño de docs/PLAN.md: el golpe fuerte es más lento, pega más y castiga más. */
function validarPesados(ataques: Record<AttackSlot, AttackData>, errores: string[]): void {
  const pares = [
    ['punch_heavy', 'punch_light'],
    ['kick_heavy', 'kick_light'],
  ] as const;
  for (const [pesado, liviano] of pares) {
    const a = ataques[pesado] as AttackData | undefined;
    const b = ataques[liviano] as AttackData | undefined;
    if (!a || !b) continue;
    const comparaciones = [
      ['más lento (frames.startup)', a.frames.startup > b.frames.startup],
      ['más daño', a.damage > b.damage],
      ['más empuje', a.pushback > b.pushback],
      ['más blockstun', a.blockstun > b.blockstun],
      ['más recovery', a.frames.recovery > b.frames.recovery],
    ] as const;
    const flojos = comparaciones.filter(([, ok]) => !ok).map(([etiqueta]) => etiqueta);
    if (flojos.length > 0) {
      errores.push(`${pesado} debería ser ${flojos.join(', ')} que ${liviano}`);
    }
  }
}

function validarXray(ficha: Ficha, errores: string[]): void {
  const x = ficha.xray;
  if (!x) {
    errores.push('falta la ficha del xray');
    return;
  }
  if (!x.nombre?.trim()) errores.push('el xray necesita un nombre');
  if (!x.animaciones || x.animaciones.length === 0) {
    errores.push('el xray necesita al menos una animación xray_*');
    return;
  }
  for (const animacion of x.animaciones) {
    if (!animacion.startsWith('xray_')) {
      errores.push(`la animación «${animacion}» del xray no empieza con xray_`);
    }
  }
}

/** Valida un guion de cinemática: tiempos dentro de la duración, actores conocidos y textos. */
export function validarGuion(donde: string, guion: Guion, errores: string[]): void {
  if (!esEntero(guion.duracion) || guion.duracion <= 0) {
    errores.push(`${donde}: la duración tiene que ser un entero de ticks mayor a 0`);
  }
  const invitados = guion.invitados ?? [];
  for (const id of invitados) {
    if (!ID.test(id)) errores.push(`${donde}: el invitado «${id}» no es un id de carpeta`);
  }
  const actores = new Set<string>(['yo', 'rival', ...invitados]);
  if (!guion.pasos || guion.pasos.length === 0) errores.push(`${donde}: no tiene pasos`);
  (guion.pasos ?? []).forEach((p, i) => {
    const aqui = `${donde} paso ${i + 1}`;
    const actor = (quien: string | undefined) => {
      if (quien !== undefined && !actores.has(quien))
        errores.push(`${aqui}: actor desconocido «${quien}» (yo, rival o un invitado)`);
    };
    if (!esEntero(p.desde) || p.desde < 0) {
      errores.push(`${aqui}: desde tiene que ser un tick entero >= 0`);
    }
    if (p.duracion !== undefined && (!esEntero(p.duracion) || p.duracion < 0)) {
      errores.push(`${aqui}: la duración tiene que ser un entero de ticks >= 0`);
    }
    if (p.desde + (p.duracion ?? 0) > guion.duracion) {
      errores.push(`${aqui}: se pasa de la duración del guion (${guion.duracion})`);
    }
    actor(p.actor);
    actor(p.mover?.a.desde);
    if (p.mirar && typeof p.mirar === 'object') actor(p.mirar.a);
    actor(p.camara?.de);
    actor(p.camara?.con);
    actor(p.camara?.miraDe);
    actor(p.utileria?.de);
    actor(p.utileria?.en?.desde);
    actor(p.utileria?.salida?.desde);
    actor(p.impacto?.en.desde);
    if (p.ritmo && !RITMOS_GUION.includes(p.ritmo))
      errores.push(`${aqui}: ritmo desconocido «${p.ritmo}» (${RITMOS_GUION.join(', ')})`);
    if (p.impacto?.tipo && !TIPOS_IMPACTO.includes(p.impacto.tipo))
      errores.push(`${aqui}: impacto desconocido «${p.impacto.tipo}»`);
    const objeto = p.camara?.objeto;
    if (objeto && !guion.pasos.some((q) => q.utileria?.id === objeto))
      errores.push(`${aqui}: la cámara sigue a «${objeto}», que no aparece en el guion`);
    actor(p.golpe?.a);
    if (p.pose !== undefined && !p.pose.trim()) errores.push(`${aqui}: pose vacía`);
    if (p.linea) {
      actor(p.linea.quien);
      if (!p.linea.texto?.trim()) errores.push(`${aqui}: la frase tiene texto vacío`);
    }
    const u = p.utileria;
    if (u) {
      if (!u.id?.trim()) errores.push(`${aqui}: la utilería necesita un id`);
      if (u.accion === 'aparecer' && !u.tipo?.trim())
        errores.push(`${aqui}: la utilería que aparece necesita un tipo`);
      if (u.accion === 'mover' && !u.en)
        errores.push(`${aqui}: la utilería que se mueve necesita en`);
    }
    if (p.golpe) {
      if (!Number.isFinite(p.golpe.peso) || p.golpe.peso <= 0)
        errores.push(`${aqui}: el golpe necesita un peso mayor a 0`);
      if (!HUESOS_GUION.includes(p.golpe.hueso))
        errores.push(`${aqui}: hueso desconocido «${p.golpe.hueso}» (${HUESOS_GUION.join(', ')})`);
    }
    for (const e of p.efectos ?? []) {
      if (!EFECTOS_GUION.includes(e)) errores.push(`${aqui}: efecto desconocido «${e}»`);
    }
  });
}

function validarCadenas(cadenas: Ficha['cadenas'], errores: string[]): void {
  if (!cadenas) return;
  const validas = RANURAS as readonly string[];
  for (const [desde, hacia] of Object.entries(cadenas)) {
    for (const ranura of [desde, ...(hacia ?? [])]) {
      if (!validas.includes(ranura)) errores.push(`cadenas: ranura desconocida «${ranura}»`);
    }
  }
}

function validarFrases(ficha: Ficha, errores: string[]): void {
  const frases = ficha.frases ?? ({} as Ficha['frases']);
  for (const campo of ['intro', 'victoria', 'derrota', 'golpe'] as const) {
    const lista = frases[campo];
    if (!lista || lista.length === 0) errores.push(`faltan las frases de ${campo}`);
    else if (lista.some((f) => !f?.trim())) errores.push(`hay una frase vacía en ${campo}`);
  }
  if (frases.especial && frases.especial.some((f) => !f?.trim())) {
    errores.push('hay una frase vacía en especial');
  }
}

function validarEspecial(ficha: Ficha, errores: string[]): void {
  const e = ficha.especial;
  if (!e) {
    errores.push('falta la ficha del especial');
    return;
  }
  if (!e.nombre?.trim()) errores.push('el especial necesita un nombre');
  if (!e.descripcion?.trim()) errores.push('el especial necesita una descripción');
  if (!(RANURAS as readonly AttackSlot[]).includes(e.ranura)) {
    errores.push(`el especial usa una ranura desconocida: ${e.ranura}`);
  }
  if (e.datos) validarAtaque('especial', e.datos, errores, !e.proyectil);
  if (e.proyectil && !e.proyectil.tipo?.trim())
    errores.push('especial.proyectil: necesita un tipo (por ejemplo llave)');
  if (e.entrada) validarEntrada(e.entrada, errores);
  if (e.pose !== undefined && !POSES_ESPECIAL.includes(e.pose)) {
    errores.push(`especial.pose desconocida «${e.pose}» (${POSES_ESPECIAL.join(', ')})`);
  }
}

function validarEntrada(
  entrada: SpecialInput,
  errores: string[],
  donde = 'especial.entrada',
): void {
  const pasos = Array.isArray(entrada.motion) ? entrada.motion : [];
  if (pasos.length === 0) errores.push(`${donde}: la secuencia necesita al menos una dirección`);
  for (const paso of pasos) {
    if (!DIRECCIONES.includes(paso))
      errores.push(`${donde}: dirección desconocida «${paso}» (${DIRECCIONES.join(', ')})`);
  }
  if (!(BOTONES as readonly string[]).includes(entrada.button))
    errores.push(`${donde}: botón desconocido «${entrada.button}» (${BOTONES.join(', ')})`);
}

const clave = (entrada: SpecialInput): string => `${entrada.motion.join(',')}+${entrada.button}`;

function validarEspeciales(ficha: Ficha, errores: string[]): void {
  const lista = ficha.especiales ?? [];
  const ids = new Set<string>();
  const entradas = new Set<string>(ficha.especial?.entrada ? [clave(ficha.especial.entrada)] : []);
  for (const e of lista) {
    const donde = `especiales.${e.id ?? '?'}`;
    if (!e.id || !ID.test(e.id) || e.id === 'special')
      errores.push(`${donde}: el id tiene que ser minúscula, sin espacios y distinto de special`);
    else if (ids.has(e.id)) errores.push(`${donde}: id repetido`);
    ids.add(e.id);
    if (!e.nombre?.trim()) errores.push(`${donde}: necesita un nombre`);
    if (!e.descripcion?.trim()) errores.push(`${donde}: necesita una descripción`);
    if (!e.entrada) errores.push(`${donde}: necesita una entrada (secuencia)`);
    else {
      validarEntrada(e.entrada, errores, `${donde}.entrada`);
      if (Array.isArray(e.entrada.motion)) {
        if (entradas.has(clave(e.entrada)))
          errores.push(`${donde}: la entrada choca con la de otro especial`);
        entradas.add(clave(e.entrada));
      }
    }
    if (!e.datos) errores.push(`${donde}: faltan los datos (frame data)`);
    else validarAtaque(donde, e.datos, errores, !e.proyectil);
    if (e.pose !== undefined && !POSES_ESPECIAL.includes(e.pose))
      errores.push(`${donde}.pose desconocida «${e.pose}» (${POSES_ESPECIAL.join(', ')})`);
    if (e.proyectil && !e.proyectil.tipo?.trim())
      errores.push(`${donde}.proyectil: necesita un tipo (por ejemplo botella)`);
  }
}

/**
 * Identidad con tipos y validación: se usa en cada `ficha.ts` para que un error de datos
 * aparezca al cargar el módulo, no a mitad de una pelea.
 */
export function definirFicha(ficha: Ficha, opciones: OpcionesValidacion = {}): Ficha {
  const errores = validarFicha(ficha, opciones);
  if (errores.length > 0) {
    throw new Error(`La ficha de «${ficha.id}» tiene problemas:\n- ${errores.join('\n- ')}`);
  }
  return ficha;
}
