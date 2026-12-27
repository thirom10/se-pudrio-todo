/**
 * Contrato compartido del motor de pelea.
 *
 * TypeScript puro: sin React ni Three. Lo usan el motor (`src/engine/`) y las fichas de
 * personaje (`src/characters/`). Cambios aditivos están bien; renombrar o quitar campos rompe
 * a las fichas.
 *
 * Unidades: distancias en metros, tiempo en ticks de simulación (60 por segundo).
 * Las cajas se miden desde el origen del luchador (los pies), mirando hacia la derecha:
 * `x` crece hacia adelante y `y` hacia arriba. El motor las espeja cuando el luchador mira a la izquierda.
 */

/** Paso fijo de simulación. */
export const TICKS_PER_SECOND = 60;

export type FighterState =
  'idle' | 'walk' | 'crouch' | 'jump' | 'block' | 'attack' | 'hit' | 'knockdown' | 'getup' | 'ko';

/** Rectángulo relativo al luchador. `x`,`y` es la esquina inferior trasera. */
export interface Box {
  readonly x: number;
  readonly y: number;
  readonly w: number;
  readonly h: number;
}

/** Duración en ticks de cada fase de un ataque. */
export interface AttackFrames {
  readonly startup: number;
  readonly active: number;
  readonly recovery: number;
}

/** Caja activa entre dos ticks del ataque (contados desde 0 al empezar el ataque, `to` inclusive). */
export interface FrameBox {
  readonly from: number;
  readonly to: number;
  readonly box: Box;
}

/** Ranuras de ataque; coinciden con los nombres de animación de docs/ARTE.md. */
export type AttackSlot =
  | 'punch_light'
  | 'punch_heavy'
  | 'kick_light'
  | 'kick_heavy'
  | 'crouch_punch'
  | 'crouch_kick'
  | 'grab'
  | 'special';

/**
 * Altura del golpe: `low` se bloquea agachado, `high` se esquiva agachado, `mid` se bloquea de las
 * dos formas y `overhead` (los golpes en salto, bajando) le pega al agachado y solo de pie se tapa.
 */
export type AttackLevel = 'high' | 'mid' | 'low' | 'overhead';

export interface AttackData {
  readonly frames: AttackFrames;
  /** Daño base en puntos de vida (la vida base de un luchador es 100). */
  readonly damage: number;
  /** Empuje en metros aplicado al rival al conectar. */
  readonly pushback: number;
  /** Ticks que el rival queda aturdido si lo recibe. */
  readonly hitstun: number;
  /** Ticks que el rival queda bloqueando si lo bloquea. */
  readonly blockstun: number;
  readonly level: AttackLevel;
  /** Golpe fuerte: más lento, más daño, más empuje y más castigable si lo bloquean. */
  readonly heavy: boolean;
  /** Si conecta, tira al rival al piso. */
  readonly knockdown?: boolean;
  /** Hitboxes por frame; deben caer dentro de la fase activa. */
  readonly hitboxes: readonly FrameBox[];
  /** Hurtboxes propias durante el ataque; si faltan se usan las del estado. */
  readonly hurtboxes?: readonly FrameBox[];
  /** Avance hacia adelante en m/tick durante startup y activo (embestidas, barridas). */
  readonly advance?: number;
}

/** Stats en escala 1 a 10 (5 = promedio). */
export interface FighterStats {
  /** Velocidad de caminata y salto. */
  readonly speed: number;
  /** Multiplicador de daño. */
  readonly strength: number;
  /** Vida máxima y resistencia de la guardia. */
  readonly stamina: number;
  /** Daño que inflige; si falta se usa `strength`. */
  readonly power?: number;
  /** Reducción de daño recibido y de desgaste de guardia. */
  readonly defense?: number;
  /** Velocidad de caminata, salto y recuperación. */
  readonly agility?: number;
}

/** Dirección de una secuencia de entrada, relativa a hacia dónde mira el luchador. */
export type MotionDirection = 'down' | 'forward' | 'back' | 'up' | 'down-forward' | 'down-back';

/** Botón que cierra una secuencia; `punch`/`kick` aceptan el normal o el fuerte. */
export type ButtonName = 'punchLight' | 'punchHeavy' | 'kickLight' | 'kickHeavy' | 'punch' | 'kick';

/** Secuencia tipo ↓ → + botón que dispara el especial. */
export interface SpecialInput {
  readonly motion: readonly MotionDirection[];
  readonly button: ButtonName;
}

/**
 * Proyectil de un especial extra: un objeto que sale volando de la mano en el tick `releaseTick`
 * del ataque (por defecto, el primero de la fase activa) y usa la misma física y el mismo golpe que
 * los objetos tirados del escenario. Con `hazard`, si toca el piso sin pegarle a nadie deja una mancha;
 * sin él queda tirado y cualquiera lo puede levantar (uno solo por jugador: el nuevo saca al viejo).
 */
export interface SpecialProjectile {
  /** Qué objeto es (`PropSnapshot.kind`), por ejemplo `botella`. */
  readonly kind: string;
  readonly releaseTick?: number;
  readonly hazard?: 'cerveza';
  /** Daño del objeto; si falta, el de cualquier objeto tirado (`PROP_DAMAGE`). */
  readonly damage?: number;
  /** Con qué velocidad sale, en m/tick (`PROP_THROW_SPEED`), y cuánto para arriba (`PROP_THROW_LIFT`). */
  readonly speed?: number;
  readonly lift?: number;
}

/** Especial adicional (además de la ranura `special`), con su propia secuencia. */
export interface ExtraSpecial {
  /** Id del especial; es el `FighterSnapshot.specialId` mientras corre. No puede ser `special`. */
  readonly id: string;
  readonly input: SpecialInput;
  readonly attack: AttackData;
  readonly projectile?: SpecialProjectile;
}

/** Un golpe de la cinemática de X-ray: en qué tick pega y cuánto pesa dentro del total. */
export interface XrayHit {
  /** Tick de la cinemática (desde 0) en que se aplica el daño. */
  readonly tick: number;
  /** Peso relativo; el motor reparte el 30% de la vida máxima del rival según estos pesos. */
  readonly weight: number;
}

/** Guion del X-ray que el motor necesita: cuánto dura y cuándo pega. */
export interface XrayScript {
  /** Duración de la cinemática en ticks. */
  readonly length: number;
  readonly hits: readonly XrayHit[];
}

/** Cómo se levanta un luchador después de caer. */
export type GetupKind = 'normal' | 'roll' | 'attack';

/** Lo que el motor necesita de un personaje. Las fichas lo producen. */
export interface FighterDefinition {
  readonly id: string;
  readonly stats: FighterStats;
  readonly attacks: Readonly<Record<AttackSlot, AttackData>>;
  /** Guion del X-ray (duración y golpes); si falta, el motor usa uno genérico de un golpe. */
  readonly xray?: XrayScript;
  /** Secuencia que dispara el ataque de la ranura `special`; si falta, no hay especial por secuencia. */
  readonly specialInput?: SpecialInput;
  /** Lo que tira el especial de la ranura `special`, si es de tirar algo. */
  readonly specialProjectile?: SpecialProjectile;
  /**
   * Especiales extra con su propia secuencia (corren en la ranura `special`, con su propio ataque).
   * Si varias secuencias coinciden en el mismo tick gana la más larga; a igual largo, la que
   * terminó más reciente; a igualdad, el especial de la ranura y después el orden de la lista.
   */
  readonly extraSpecials?: readonly ExtraSpecial[];
  /** Media caja de empuje en metros (por defecto 0.4). */
  readonly pushboxHalfWidth?: number;
  /** Altura de la caja de empuje (por defecto 1.6). */
  readonly pushboxHeight?: number;
  /** Hurtboxes por estado; si faltan se usan las default del motor. */
  readonly hurtboxes?: Readonly<Partial<Record<FighterState, readonly Box[]>>>;
  /** Desplazamiento en metros por tick; por defecto se deriva de `stats.speed`. */
  readonly walkSpeed?: number;
  /** Impulso vertical inicial en m/tick; por defecto se deriva de `stats.speed`. */
  readonly jumpSpeed?: number;
  /** Gravedad en m/tick²; por defecto 0.02. */
  readonly gravity?: number;
  /**
   * Cadenas de combo propias: a qué ranuras se puede cancelar cada ataque al conectar.
   * Reemplaza la entrada de `DEFAULT_CHAINS` para cada ranura que define; el resto queda igual.
   */
  readonly chains?: Readonly<Partial<Record<AttackSlot, readonly AttackSlot[]>>>;
}

/**
 * Entrada abstracta de un tick. Teclado, joystick, IA o red producen exactamente esto.
 * Direcciones absolutas (izquierda/derecha de pantalla), no relativas al luchador.
 */
export interface InputFrame {
  readonly left: boolean;
  readonly right: boolean;
  readonly up: boolean;
  readonly down: boolean;
  readonly block: boolean;
  readonly punchLight: boolean;
  readonly punchHeavy: boolean;
  readonly kickLight: boolean;
  readonly kickHeavy: boolean;
  readonly grab: boolean;
  /** Pasarle la pelea al compañero; solo cuenta en las peleas por equipos. */
  readonly tag?: boolean;
  /** Moverse de costado, hacia el fondo o hacia la cámara; solo cuentan en la pelea 3D. */
  readonly sideIn?: boolean;
  readonly sideOut?: boolean;
}

export const NEUTRAL_INPUT: InputFrame = Object.freeze({
  left: false,
  right: false,
  up: false,
  down: false,
  block: false,
  punchLight: false,
  punchHeavy: false,
  kickLight: false,
  kickHeavy: false,
  grab: false,
});

/* ------------------------------------------------------------------ *
 * Contrato público del motor (aditivo). Nada de arriba cambia.
 * ------------------------------------------------------------------ */

/** Caja de empuje del luchador; es simétrica, `halfWidth` es la semiancho en metros. */
export interface PushBox {
  readonly halfWidth: number;
  /** Altura total en metros desde los pies. */
  readonly height: number;
}

/** Hacia dónde mira el luchador respecto del rival. */
export type FighterDirection = 'toward' | 'away';

/**
 * Vida de la guardia; arranca en `100 + stamina*5` y se llena de nuevo tras `GUARD_RESET_TICKS`
 * sin bloquear (o al terminar la guardia rota).
 * `breakThreshold` es el desgaste que la rompe; `breakTicks` cuántos ticks sigue aguantando
 * golpes tras romperse (allí el luchador entra en guardia rota y recibe golpes llenos).
 */
export interface GuardMeter {
  readonly value: number;
  readonly max: number;
  readonly broken: boolean;
  readonly breakTicks: number;
  readonly breakThreshold: number;
  /** Guardia agachada (bloquea bajos), true si el luchador está en cuclillas. */
  readonly crouching?: boolean;
}

/** Tipos de evento emitidos por `step`; el mismo tick puede emitir varios. */
export type EventType =
  | 'hit'
  | 'block'
  | 'guard_break'
  | 'ko'
  | 'round_end'
  | 'match_end'
  /** Arrancó el X-ray (K + I con la barra llena). */
  | 'xray_start'
  /** El golpe de apertura del X-ray conectó: empieza la cinemática. */
  | 'xray_hit'
  /** El golpe de apertura no conectó: la barra se gastó igual. */
  | 'xray_whiff'
  /** Terminó la cinemática y se aplicó el daño. */
  | 'xray_end'
  /** Salió el movimiento especial (secuencia de entrada reconocida). */
  | 'special'
  /** Conectó una llave (agarre de cerca). */
  | 'throw'
  /** El agarrado se escapó apretando H a tiempo. */
  | 'throw_tech'
  /** Un luchador levantó un objeto del escenario. */
  | 'prop_pickup'
  /** Un luchador tiró el objeto que tenía. */
  | 'prop_throw'
  /** Un objeto tirado le pegó a un luchador (o fue bloqueado: ver `quality`). */
  | 'prop_hit'
  /** Un luchador empezó a levantarse; `getup` dice cómo. */
  | 'getup'
  /** K + I con la barra llena pero el rival está lejos o en el piso: no sale ("¡Acercate!"). */
  | 'xray_denied'
  /** Un golpe dentro de la cinemática de X-ray; `damage` es lo que sacó y `strike` cuál fue. */
  | 'xray_strike'
  /** Una botella tirada tocó el piso sin pegarle a nadie y dejó una mancha (`prop` = id de la mancha). */
  | 'hazard_spawn'
  /** Un luchador pisó una mancha y se cayó (`target` = el que se cae). */
  | 'slip'
  /** Equipos: entró un compañero (`member`). `quality`: `tag` si lo llamaron, `ko` si cayó el anterior. */
  | 'tag'
  /** Pelea 3D: un golpe lo mandó contra un objeto o el borde (`target`). `quality` dice contra qué. */
  | 'crash'
  /** Pelea 3D: un objeto recibió un golpe y sigue en pie. `prop` = su id, `quality` = su nombre. */
  | 'object_hit'
  /** Pelea 3D: se rompió un objeto y ya no frena a nadie. Mismos datos que `object_hit`. */
  | 'object_break';

export interface EventBase {
  /** Orden dentro del tick (0 primero). */
  readonly index: number;
  /** 1 = jugador 1, 2 = jugador 2. */
  readonly player: 1 | 2;
  readonly tick: number;
  readonly round: number;
}

export interface EngineEvent extends EventBase {
  readonly type: EventType;
  /** Jugador que lo recibe; solo en `hit`, `block` y `ko`. */
  readonly target?: 1 | 2;
  /** Daño aplicado (0 si fue absorbido por completo). */
  readonly damage?: number;
  /** Daño que habría hecho el golpe (chip en `block`). */
  readonly rawDamage?: number;
  /** Vida del receptor después del golpe. */
  readonly health?: number;
  readonly slot?: AttackSlot;
  /** `hit` | `combo` | `counter` | `whiff` | `blocked` | `guard_break` */
  readonly quality?: string;
  readonly winner?: 1 | 2 | 0;
  readonly reason?: 'ko' | 'time' | 'draw';
  readonly rounds?: [number, number];
  /** `ko` | `time` | `draw` */
  readonly method?: MatchResult;
  /** Solo en `getup`: cómo se levanta (también va en `quality`). */
  readonly getup?: GetupKind;
  /** Solo en eventos de objetos: id del objeto. */
  readonly prop?: string;
  /** Solo en `xray_strike`: orden del golpe dentro del X-ray (desde 0). */
  readonly strike?: number;
  /** Solo en `tag`: qué lugar del equipo entra. */
  readonly member?: number;
}

/** Lo que el motor emite en `MatchState.events` (cambiante en cada `step`). */
export type EngineEvents = readonly EngineEvent[];

/** Motivo en que terminó el match. */
export type MatchResult = 'ko' | 'time' | 'draw';

/** Motivo en que terminó el round. */
export type RoundOutcome = 'ko' | 'time' | 'draw';

/** Los dos inputs del tick. */
export interface FighterInputs {
  readonly p1: InputFrame;
  readonly p2: InputFrame;
}

/** Punto o dirección en el piso: `x` a lo largo del escenario y `z` hacia la cámara de siempre. */
export interface FloorVector {
  readonly x: number;
  readonly z: number;
}

/** Algo del escenario que no se atraviesa: redondo (`radius`) o una caja derecha (`halfX`, `halfZ`). */
export interface Obstacle extends FloorVector {
  readonly id: string;
  /** Contra qué se choca, con artículo («el escritorio»). Sin nombre frena, pero el choque no duele. */
  readonly name?: string;
  readonly radius?: number;
  readonly halfX?: number;
  readonly halfZ?: number;
  /** Hasta dónde llega: lo que se tira le pasa por arriba. A los luchadores los frena a cualquier altura. */
  readonly height: number;
  /** Cuántos golpes livianos aguanta antes de romperse. Sin esto no se rompe con nada. */
  readonly toughness?: number;
  /** Cuánto de eso ya recibió. Va en el estado: al romperse, el obstáculo sale de la lista. */
  readonly wear?: number;
}

/** El piso de la pelea 3D: hasta dónde se puede ir y con qué se choca. */
export interface DepthArena {
  readonly xMin: number;
  readonly xMax: number;
  readonly zMin: number;
  readonly zMax: number;
  /** Cómo se llama el borde, para el cartel del choque. */
  readonly edge: string;
  readonly obstacles: readonly Obstacle[];
}

/** Opciones de `createMatch`. */
export interface MatchOptions {
  /** Rounds para ganar; por defecto 2 (mejor de 3), y 1 por equipos. */
  readonly roundsToWin?: number;
  /** Duración del round en segundos, o `null` sin reloj; por defecto 99, y más por equipos. */
  readonly roundSeconds?: number | null;
  readonly stageHalfWidth?: number;
  readonly pushboxHalfWidth?: number;
  /** Distancia inicial entre centros; negativa pone a p1 a la derecha. Por defecto 2. */
  readonly startDistance?: number;
  /** Multiplica el desgaste de guardia; 0 la vuelve inagotable. Por defecto 1. */
  readonly guardPressure?: number;
  /** Barra de X-ray inicial de los dos (0 a 1); por defecto 0. Útil para práctica y tests. */
  readonly initialMeter?: number;
  /** Objetos tirables del escenario (los `prop_*`). */
  readonly props?: readonly PropSpawn[];
  /** Modo práctica: sin reloj, sin KO y la vida se recupera sola. */
  readonly practice?: boolean;
  /** Pelea 3D: se mueven por todo el piso y chocan con los objetos. Sin esto, la línea de siempre. */
  readonly depth?: DepthArena;
  /**
   * Pelea por equipos: los compañeros que esperan afuera, en el orden en que entran. `defs.p1` y
   * `defs.p2` son los que empiezan. Con alguno, la pelea es a un solo round y termina cuando un equipo
   * se queda sin nadie; con las dos listas vacías es uno contra uno, pero `retireMember` anda igual.
   */
  readonly bench?: {
    readonly p1: readonly FighterDefinition[];
    readonly p2: readonly FighterDefinition[];
  };
}

/** Lo que se le suma a la posición en la pelea 3D. */
export interface DepthPlace {
  readonly z: number;
  /** Hacia dónde mira, de largo 1. */
  readonly look: FloorVector;
  /** Velocidad de costado en m/tick: + hacia el fondo, - hacia la cámara. */
  readonly side: number;
  /** Tiene algo contra la espalda: no retrocede ni resbala, y solo sale si se mueve él. */
  readonly cornered: boolean;
}

/** Uno del equipo, esté peleando o esperando. */
export interface TeamMemberSnapshot {
  readonly id: string;
  readonly health: number;
  readonly maxHealth: number;
  readonly meter: number;
  /** Se fue de la pelea (se desconectó): ya no puede entrar. */
  readonly retired: boolean;
}

/** Un equipo. El que está peleando es `members[active]`, y su estado completo, `p1` o `p2`. */
export interface TeamSnapshot {
  readonly active: number;
  readonly members: readonly TeamMemberSnapshot[];
  /** Ticks que faltan para poder pedir otro relevo. */
  readonly cooldown: number;
  /** El último que salió por un relevo, para dibujar cómo se va: desde dónde y hace cuántos ticks. */
  readonly leaving: {
    readonly member: number;
    readonly ticks: number;
    readonly x: number;
    readonly facing: -1 | 1;
    readonly depth?: DepthPlace;
  } | null;
}

/** Dónde aparece un objeto tirable al empezar cada round. */
export interface PropSpawn {
  readonly id: string;
  readonly x: number;
  readonly y?: number;
  /** Solo en la pelea 3D. */
  readonly z?: number;
}

/** Estado de un objeto tirable. */
export interface PropSnapshot {
  readonly id: string;
  readonly x: number;
  readonly y: number;
  readonly vx: number;
  readonly vy: number;
  readonly state: 'ground' | 'held' | 'flying' | 'gone';
  /** Quién lo tiene en la mano o quién lo tiró; `null` si está en el piso. */
  readonly holder: 1 | 2 | null;
  /** Qué objeto es (por ejemplo `botella` para la que lanza Thiago); si falta, el `id` lo dice. */
  readonly kind?: string;
  /** Solo en la pelea 3D. */
  readonly z?: number;
  readonly vz?: number;
}

/** Peligro en el piso: una mancha de cerveza que hace caer al que la pisa. */
export interface HazardSnapshot {
  readonly id: string;
  readonly kind: 'cerveza';
  /** Centro de la mancha en metros. */
  readonly x: number;
  /** Solo en la pelea 3D. */
  readonly z?: number;
  /** Mitad del ancho de la mancha en metros. */
  readonly halfWidth: number;
  /** Ticks que le quedan antes de desaparecer. */
  readonly ticksLeft: number;
}

/** Copia barata del luchador para HUD, replay o debug. */
export interface FighterSnapshot {
  readonly x: number;
  readonly y: number;
  readonly vx: number;
  readonly vy: number;
  readonly facing: -1 | 1;
  readonly state: FighterState;
  readonly stateTicks: number;
  readonly health: number;
  readonly maxHealth: number;
  readonly hitstun: number;
  readonly blockstun: number;
  readonly guard: GuardMeter;
  readonly guardBreakTicks: number;
  /** Ticks de ventaja que le quedan al atacante antes de poder ser castigado. */
  readonly recovery: number;
  readonly airborne: boolean;
  readonly attackSlot: AttackSlot | null;
  readonly attackTick: number;
  readonly activeAttackId: string | null;
  readonly comboCount: number;
  /** Tramos de ataque que ya pegaron; se vacía al fallar o al reconectar. */
  readonly consumedSegments: readonly number[];
  readonly hitConfirmTicks: number;
  readonly pushBox: PushBox;
  readonly walkSpeed: number;
  readonly jumpSpeed: number;
  readonly gravity: number;
  /** Ticks desde que empezó el ataque; solo tiene sentido en el slot `grab`. */
  readonly grabTick?: number;
  /** Barra de X-ray, de 0 (vacía) a 1 (llena). Si falta, se toma como 0. */
  readonly meter?: number;
  /** Cómo se está levantando (solo en `getup`). */
  readonly getupKind?: GetupKind | null;
  /** Id del objeto que tiene en la mano, si tiene uno. */
  readonly heldProp?: string | null;
  /** Lo están agarrando (llave en curso): puede escaparse con H. */
  readonly grabbed?: boolean;
  /** Está agachado y cubriéndose (bloquear o atrás). Agacharse solo no bloquea. */
  readonly crouchGuard?: boolean;
  /** El ataque en curso es un golpe en salto (sigue en `true` mientras se recupera al caer). */
  readonly airAttack?: boolean;
  /**
   * Doble toque en curso: corriendo hacia adelante o esquivando para atrás (con `state: 'walk'`). `side`
   * es el paso al costado de la pelea 3D.
   */
  readonly dash?: 'run' | 'back' | 'side' | null;
  /** Ticks que lleva corriendo o esquivando. */
  readonly dashTicks?: number;
  /** Altura del ataque en curso; `null` si no ataca. */
  readonly attackLevel?: AttackLevel | null;
  /** Id del especial en curso (`special` o uno extra de la ficha); `null` si no hace un especial. */
  readonly specialId?: string | null;
  /**
   * Ticks desde que arrancó el X-ray (0 = el tick de `xray_start` o `xray_whiff`); `null` si no
   * está haciendo un X-ray. Durante la cinemática queda congelado; tras un fallo cuenta la recuperación.
   */
  readonly xrayTick?: number | null;
  /** Solo en la pelea 3D: ahí `x` es del mundo y `facing`, para qué lado de la pantalla mira. */
  readonly depth?: DepthPlace;
}

/** Cinemática en curso: mientras dura, la simulación de la pelea queda congelada. */
export interface Cinematic {
  readonly kind: 'xray';
  /** Quién hace el X-ray. */
  readonly attacker: 1 | 2;
  /** Ticks transcurridos de la cinemática. */
  readonly tick: number;
  /** Duración total en ticks. */
  readonly length: number;
}

/** Estado completo del match; `step` devuelve uno nuevo. */
export interface MatchState {
  readonly tick: number;
  readonly round: number;
  readonly roundTicks: number;
  readonly roundTicksLimit: number;
  readonly roundWins: [number, number];
  readonly roundsToWin: number;
  /**
   * `pending` mientras dura la pose de KO, tras el `round_end`. `tag` (equipos): cayó uno y está por
   * entrar un compañero.
   */
  readonly phase: 'fighting' | 'round_over' | 'match_over' | 'tag';
  readonly winner: 1 | 2 | 0 | null;
  readonly method: MatchResult | null;
  readonly stageHalfWidth: number;
  readonly gravity: number;
  readonly guardPressure: number;
  readonly p1: FighterSnapshot;
  readonly p2: FighterSnapshot;
  /** Inputs del último tick aplicado. */
  readonly inputs: FighterInputs;
  readonly events: EngineEvents;
  /** Cinemática en curso (X-ray); `null` o ausente si no hay. */
  readonly cinematic?: Cinematic | null;
  /** Objetos tirables del escenario. */
  readonly props?: readonly PropSnapshot[];
  /** Manchas en el piso (cerveza). */
  readonly hazards?: readonly HazardSnapshot[];
  /** `true` si el match es de práctica. */
  readonly practice?: boolean;
  /** Los dos equipos; falta en las peleas de uno contra uno. */
  readonly teams?: readonly [TeamSnapshot, TeamSnapshot];
  /** Solo en la pelea 3D: el piso, y hacia dónde queda la derecha de la pantalla (de largo 1). */
  readonly depth?: { readonly arena: DepthArena; readonly axis: FloorVector };
}

/**
 * Fuente de entrada de un jugador: teclado, joystick, IA o red.
 * Recibe el estado actual y devuelve la entrada del próximo tick.
 */
export type InputSource = (state: MatchState, player: 1 | 2) => InputFrame;
